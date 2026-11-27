#!/usr/bin/env python3
# Experiment: Claude writes questions that each line is a funny answer to.
# The search then compares the user question with these questions.
# Generate: .venv/bin/python questions.py [episode ...]
# With no arguments, it does all episodes that have no questions yet.
# Uses the local Claude Code CLI (claude -p), not the API.

import json
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

import claude_cli
import search as line_search

ROOT = Path(__file__).parent
QUESTIONS = ROOT / "data" / "questions"
INDEX = ROOT / "data" / "index_questions"
PARALLEL = 4  # claude requests at the same time

SYSTEM = """\
You are helping build a Seinfeld "magic 8 ball". A person types a question about their \
own life, and the site answers by playing one short clip of a single line from the show. \
The person hears only that line. It is funny when the line lands as an answer to their \
question: a verdict given with total confidence, a brutal dismissal, an overreaction, \
strangely specific advice, or a non sequitur that somehow fits.

To make this work, each usable line gets a set of questions that it is a funny answer to. \
Later, a real question is matched against these questions by meaning. So the questions you \
write decide when the line is played.

You get one full episode, one numbered line in each row. For each line that can be played \
alone as a funny answer, write 6 to 8 questions.

The questions:
- Write what real people ask a magic 8 ball: their job, money, love life, friends, family, \
food, health, looks, plans for tonight, if they should do something, if something will work \
out. These people know nothing about the episode. Never write a question about its plot, \
its characters, or its objects.
- Keep them short and natural, in the first person, the way a person types them.
- Spread them across different subjects and phrasings, so that the line can be found from \
many directions. Do not write six variants of one question.
- Read each pair back: the question, then the line. Keep the question only if the line is \
funny as the reply for a person who has never seen the scene.
- The fit can be literal or sideways. A line about soup can answer a question about a \
relationship if the attitude lands.

The lines:
- Skip lines that cannot stand alone: fragments, greetings, plain yes or no, plot \
logistics, and lines that make sense only with the line before them.
- Rows marked [context] cannot be played. Use them to understand the scene. Never return them.
- Be generous with lines that have attitude, also when they are short."""

SCHEMA = {
    "type": "object",
    "properties": {"lines": {"type": "array", "items": {
        "type": "object",
        "properties": {"line": {"type": "integer"},
                       "questions": {"type": "array", "items": {"type": "string"}}},
        "required": ["line", "questions"],
        "additionalProperties": False}}},
    "required": ["lines"],
    "additionalProperties": False,
}


def generate(ep):
    lines = [e for e in line_search.entries() if e["episode"] == ep]
    if not lines:
        sys.exit(f"No lines found for {ep}. Run pipeline.py first.")
    rows = [f"{e['line']} {'' if e['playable'] else '[context] '}{e['speaker']}: {e['text']}"
            for e in lines]
    reply = claude_cli.ask(SYSTEM, "<episode>\n" + "\n".join(rows) + "\n</episode>", SCHEMA,
                           effort="high")
    if reply is None:
        sys.exit(f"{ep}: claude gave no usable reply")

    playable = {e["line"] for e in lines if e["playable"]}
    out = QUESTIONS / f"{ep}.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    kept = 0
    with out.open("w") as f:
        for item in reply["lines"]:
            if item["line"] in playable and item["questions"]:
                f.write(json.dumps({"episode": ep, **item}) + "\n")
                kept += 1
    print(f"{ep}: questions for {kept} of {len(playable)} playable lines -> {out.relative_to(ROOT)}")


def build():
    # One vector for each question. Each entry points back to its line.
    items = [{"episode": r["episode"], "line": r["line"], "question": q}
             for path in sorted(QUESTIONS.glob("*.jsonl"))
             for r in map(json.loads, path.read_text().splitlines())
             for q in r["questions"]]
    INDEX.mkdir(parents=True, exist_ok=True)
    np.save(INDEX / "vectors.npy", line_search.embed([e["question"] for e in items]))
    with (INDEX / "entries.jsonl").open("w") as f:
        for e in items:
            f.write(json.dumps(e) + "\n")
    print(f"Indexed {len(items)} questions -> {INDEX.relative_to(ROOT)}")


def load():
    items = [json.loads(x) for x in (INDEX / "entries.jsonl").read_text().splitlines()]
    lines = line_search.entries()
    return items, np.load(INDEX / "vectors.npy"), lines


def search(question, index, k=10):
    # Score of a line: its best match of a written question to the user question.
    # The result has the same fields as search.search, plus the matched question.
    items, vectors, lines = index
    where = {(e["episode"], e["line"]): n for n, e in enumerate(lines)}
    sim = vectors @ line_search.embed([question])[0]
    out, seen = [], set()
    for i in np.argsort(-sim):
        key = (items[i]["episode"], items[i]["line"])
        if key in seen:
            continue
        seen.add(key)
        e = lines[where[key]]
        setup = lines[e["prev"]] if e["prev"] >= 0 else None
        out.append({
            "episode": e["episode"], "line": e["line"], "speaker": e["speaker"], "text": e["text"],
            "clip_start": e["clip_start"], "clip_end": e["clip_end"],
            "setup_speaker": setup and setup["speaker"], "setup": setup and setup["text"],
            "score": round(float(sim[i]), 3), "matched": items[i]["question"],
        })
        if len(out) == k:
            break
    return out


if __name__ == "__main__":
    # With no arguments: all episodes that have lines but no questions.
    todo = sys.argv[1:] or sorted(
        p.stem for p in line_search.LINES.glob("*.jsonl")
        if not (QUESTIONS / p.name).exists())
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
    build()
    if failed:
        sys.exit(f"{len(failed)} episodes failed: {' '.join(sorted(failed))}")
