#!/usr/bin/env python3
# Find the lines that are one thought. search.py makes one unit from each group,
# so its lines are found, picked and played together.
# Generate: .venv/bin/python units.py [episode ...]
# With no arguments, it does all episodes that have no groups yet.
# Output: data/units/<episode>.json, a list of [first line, last line].
# Uses the local Claude Code CLI (claude -p), not the API.

import json
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed

import claude_cli
import search as line_search

PARALLEL = 4  # claude requests at the same time

SYSTEM = f"""\
You are helping build a Seinfeld "magic 8 ball". A person types a question about their \
own life, and the site answers by playing one short clip from the show. The person sees \
no other part of the scene.

The clips are cut from the script, which has one row for each line of dialogue. Many rows \
are a complete thought and make a good clip alone. But some rows are only a part of a \
thought. Played alone, such a row makes no sense or loses its joke. Your task is to find \
the runs of consecutive rows that are one thought, so that each run is played as one clip.

Put rows in one group when:
- A speaker continues one thought across a short reaction of another person.
- A row finishes, answers or tops the row before it, and has no clear meaning without \
that row. Example: "I've got a ballpark." then "There is no park and the team has relocated."
- A setup and its punchline are in different rows.
- A fast back-and-forth is one bit, and no row of it is funny alone.

Keep the groups small:
- A row that is clear and complete alone stays alone, also when it is part of a \
conversation. Do not make a group only because the rows are on the same subject.
- Use the smallest run that makes the thought complete. Two to four rows is usual. Do not \
include greetings or lead-in rows that the thought does not need.
- Each row shows its start and end time in seconds. A group must be less than \
{line_search.MAX_CLIP:.0f} seconds from the start of its first row to the end of its last \
row. A long gap in the times is a change of scene: a group must not go across it.
- A row with no time cannot be the first or last row of a group.
- Groups must not overlap.

Return only the groups, each as the numbers of its first and last row. Do not return the \
rows that stay alone."""

SCHEMA = {
    "type": "object",
    "properties": {"groups": {"type": "array", "items": {
        "type": "object",
        "properties": {"first": {"type": "integer"}, "last": {"type": "integer"}},
        "required": ["first", "last"],
        "additionalProperties": False}}},
    "required": ["groups"],
    "additionalProperties": False,
}


def generate(ep):
    path = line_search.LINES / f"{ep}.jsonl"
    if not path.exists():
        sys.exit(f"No lines found for {ep}. Run pipeline.py first.")
    lines = [json.loads(x) for x in path.read_text().splitlines()]
    rows = [f"{r['line']} " + ("[no time]" if r["start"] is None else
                               f"[{r['start']:.1f}-{r['end']:.1f}]") + f" {r['speaker']}: {r['text']}"
            for r in lines]
    reply = claude_cli.ask(SYSTEM, "<episode>\n" + "\n".join(rows) + "\n</episode>", SCHEMA,
                           effort="medium")
    if reply is None:
        sys.exit(f"{ep}: claude gave no usable reply")

    # Keep the groups that are in the script and do not overlap.
    groups, free = [], 0
    for g in sorted(reply["groups"], key=lambda g: g["first"]):
        if free <= g["first"] < g["last"] < len(lines):
            groups.append([g["first"], g["last"]])
            free = g["last"] + 1
    out = line_search.UNITS / f"{ep}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(groups))
    print(f"{ep}: {len(groups)} groups with {sum(b - a + 1 for a, b in groups)} "
          f"of {len(lines)} lines -> {out.relative_to(line_search.ROOT)}")


if __name__ == "__main__":
    # With no arguments: all episodes that have lines but no groups.
    todo = sys.argv[1:] or sorted(
        p.stem for p in line_search.LINES.glob("*.jsonl")
        if not (line_search.UNITS / f"{p.stem}.json").exists())
    failed = []
    with ThreadPoolExecutor(PARALLEL) as pool:
        jobs = {pool.submit(generate, ep): ep for ep in todo}
        for job in as_completed(jobs):
            try:
                job.result()
            except SystemExit as e:
                # One bad episode must not stop the others.
                print(f"FAILED {jobs[job]}: {e}")
                failed.append(jobs[job])
    # The units changed, so the search index must be made again.
    line_search.build()
    if failed:
        sys.exit(f"{len(failed)} episodes failed: {' '.join(sorted(failed))}")
