#!/usr/bin/env python3
# DEPRECATED as a search mode (ask.py --generated). The main mode is answers.py.
# Do not delete this file: answers.py uses the lines that it kept.
# Claude writes questions that each line is a funny answer to.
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
MIN_QUESTIONS = 15  # for each line. If you change this, also change the count in SYSTEM.
CHUNK = 40  # playable lines in one request. A full episode is too much for one reply.

SYSTEM = """\
You are helping build a "Seinfeld oracle". A person types a question about their \
own life, and the site answers by playing one short clip of a single line from the show. \
The person hears only that line. It is funny when the line lands as an answer to their \
question: a verdict given with total confidence, a brutal dismissal, an overreaction, \
strangely specific advice, or a non sequitur that somehow fits.

To make this work, each usable line gets a set of questions that it is a funny answer to. \
Later, a real question is matched against these questions by meaning. So the questions you \
write decide when the line is played.

You get one full episode, one numbered line in each row, and the range of lines to work on. \
For each line in that range that can be played alone as a funny answer, write its readings, \
then 15 to 20 questions. 15 is the minimum.

First, the readings. Forget the scene. Write 3 to 5 short notes on different things the line \
could mean to a stranger who hears only these words. Do not stop at the literal meaning. Ask:
- What is it doing? Refusing, confessing, bragging, stalling, blaming, changing the subject?
- What could "it", "he", "she", "that" or "there" point to? A new referent is a new joke.
- What situation would make this the worst possible reply? The most smug? The most alarming?
- What if the oracle itself is the one speaking, about itself or about the person asking?

Then the questions. Work through the readings and mix three kinds, about a third of each:
- Direct: common questions that many people ask, in the most usual words. These make the \
line easy to find.
- Specific: a real situation with one precise, slightly embarrassing detail. "Should I tell my \
roommate I've been using his towel?" is better than "Should I be honest with my roommate?"
- Oblique: the question and the line share no subject and no words, and the listener makes \
the connection. For the line "I had to put it out of its misery": "What happened to my \
sourdough starter?" is oblique, "Should I put my dog down?" is not.

Rules for all questions:
- Write what a real person could type to an oracle about their own life: job, money, \
love, friends, family, food, health, looks, home, travel, pets, hobbies, habits, tonight's \
plans, the big questions about life. They know nothing about the episode. Never write a \
question about its plot, its characters, or its objects.
- The question is the setup and the line is the punchline. The person asking is sincere. Do \
not put a joke, a pun, or a wink in the question, and do not give the answer away.
- Keep them short and natural, the way a person types them. One sentence is usual.
- Each question must be a different situation. Changing the relative, the food, or the verb \
does not make a new question. Vary the openings too: not only "Should I" and "Will I", but \
also why, who, how, what, when, is it normal, do I have to.
- At most 3 questions for one line can share a pattern or a key phrase, such as "What should I \
bring to ...?". If a line can answer only one pattern of question, skip the line.
- Read each pair back: the question, then the line. Keep the question only if the line works \
as a reply and is funny to a person who has never seen the scene. Oblique does not mean \
random: if you must explain the connection, replace the question.
- If you run out before 15, find another reading. If there is none, skip the line. Do not fill \
the list with weak variants.

Which lines to skip. Decide this first, before you write any readings. Most lines in an episode \
are ordinary conversation, so expect to skip about half. Keep a line only if it passes all three:
- It is a reply. It sounds like an answer, a verdict, advice, a confession, or a reaction. Skip \
a line that only asks for information or moves the talk along: "What about Susan?", "Why? What \
do you mean?". Keep a question only if it is a reaction with attitude: "Who asked you?"
- It is clear alone. A stranger understands it with no name, object, or event from the scene. \
"It" or "she" is fine if the question can supply the meaning. Skip fragments, greetings, plain \
yes or no, and plot logistics.
- It has a voice, or it is a short reply that fits almost anything. A voice is attitude, \
certainty, or a strange detail. A short reply can be flat, because the question makes it funny: \
"Could be.", "I'm working on it.", "Oh, that's bad." all pass. Skip a longer line with no voice.
If you are not sure, keep a short reply and skip a longer line.
Rows marked [context] cannot be played. Use them to understand the scene. Never return them."""

SCHEMA = {
    "type": "object",
    "properties": {"lines": {"type": "array", "items": {
        "type": "object",
        "properties": {"line": {"type": "integer"},
                       "readings": {"type": "array", "items": {"type": "string"}},
                       "questions": {"type": "array", "items": {"type": "string"},
                                     "minItems": MIN_QUESTIONS}},
        "required": ["line", "readings", "questions"],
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
    script = "<episode>\n" + "\n".join(rows) + "\n</episode>"
    playable = [e["line"] for e in lines if e["playable"]]
    items = []
    for i in range(0, len(playable), CHUNK):
        part = playable[i:i + CHUNK]
        reply = claude_cli.ask(SYSTEM, f"{script}\n\nWork on lines {part[0]} to {part[-1]} only.",
                               SCHEMA, effort="high")
        if reply is None:
            sys.exit(f"{ep}: claude gave no usable reply for lines {part[0]} to {part[-1]}")
        items += [r for r in reply["lines"] if r["line"] in part]

    # Write only after all requests are good, so a failure keeps the old file.
    out = QUESTIONS / f"{ep}.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w") as f:
        for r in items:
            f.write(json.dumps({"episode": ep, **r}) + "\n")
    print(f"{ep}: questions for {len(items)} of {len(playable)} playable lines -> {out.relative_to(ROOT)}")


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
        n = where[items[i]["episode"], items[i]["line"]]
        if n in seen or not lines[n]["playable"]:
            continue
        seen.add(n)
        out.append(line_search.hit(lines, n, score=round(float(sim[i]), 3),
                                   matched=items[i]["question"]))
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
