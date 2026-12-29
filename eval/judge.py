#!/usr/bin/env python3
# Score the picked clips of two or more systems for how funny they are.
# Usage: ./run.sh eval/judge.py [--split dev] [--shuffles 2] answers library ...
# For each question, a judge sees the clips of all the systems in one list, in random order,
# with no system names. Thus the systems are compared on the same scale.

import argparse
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
import claude_cli

ROOT = Path(__file__).parent.parent
OUT = ROOT / "data" / "eval" / "humor"
QUESTIONS = json.loads((Path(__file__).parent / "questions.json").read_text())
JUDGES = ("sonnet", "opus")  # sonnet does not write or pick, so it is the independent judge
GREAT = 7  # a clip with this score or more is a real laugh
PARALLEL = 8

SYSTEM = """\
You are a comedy judge. A site is a "Seinfeld oracle": a person types something, and the site \
plays one short clip of one line from the show as the answer. The person hears only that clip, \
with no other part of the scene. The site is good only if the person laughs.

You get what the person typed and a list of possible clips. Imagine that you typed it, and then \
you hear the clip. Give each clip a score from 1 to 10 for how funny it is as the answer:

9-10: You laugh out loud and send it to a friend. The line lands as if it was written for this.
7-8: A real laugh. It is a clear reply, and it has a strong attitude, a twist, or a perfect detail.
5-6: A smile. It works as a reply, but the joke is mild or expected.
3-4: Flat. It is a plausible reply with no joke, or the connection is weak.
1-2: A miss. It is confusing, not a reply, a fragment, or it needs the scene to make sense.

Rules:
- Judge the words as a reply to this exact text. Do not give points because a line is famous, \
long, or well written. A famous line that does not fit is a miss.
- A reply that a normal person could give with no humor is 4 or less.
- If you must work to find the connection, it is 3 or less.
- Do not explain a joke to yourself until it becomes funny. Go with the first reaction.
- Use the full scale. Different clips usually have different scores."""

SCHEMA = {
    "type": "object",
    "properties": {"scores": {"type": "array", "items": {
        "type": "object",
        "properties": {"clip": {"type": "integer"}, "score": {"type": "integer"}},
        "required": ["clip", "score"], "additionalProperties": False}}},
    "required": ["scores"],
    "additionalProperties": False,
}


def runs(system, split):
    # {question: [picked hit of each repeat]}
    return json.loads((OUT / split / f"{system}.json").read_text())


def key(hit):
    return f"{hit['speaker']}: {hit['text']}"


def ask(job):
    judge, question, clips, seed = job
    order = clips[:]
    random.Random(f"{seed} {question}").shuffle(order)
    rows = "\n".join(f"{n}. {c}" for n, c in enumerate(order, 1))
    prompt = f"<typed>\n{question}\n</typed>\n\n<clips>\n{rows}\n</clips>"
    for _ in range(3):
        reply = claude_cli.ask(SYSTEM, prompt, SCHEMA, effort="low", timeout=120, model=judge)
        got = {s["clip"]: s["score"] for s in (reply or {}).get("scores", [])}
        if set(got) == set(range(1, len(order) + 1)):
            return judge, question, {order[n - 1]: s for n, s in got.items()}
    sys.exit(f"{judge} gave no usable scores for: {question}")


def score(systems, split, shuffles, judges=JUDGES):
    # Return {judge: {system: [mean score of each question]}} and the rows for reading.
    picked = {s: runs(s, split) for s in systems}
    questions = [q for q in QUESTIONS[split] if all(q in picked[s] for s in systems)]
    jobs = [(j, q, sorted({key(h["pick"]) for s in systems for h in picked[s][q]}), n)
            for j in judges for q in questions for n in range(shuffles)]
    raw = {}
    with ThreadPoolExecutor(PARALLEL) as pool:
        for judge, q, got in pool.map(ask, jobs):
            for clip, value in got.items():
                raw.setdefault((judge, q, clip), []).append(value)
    clip_score = {k: float(np.mean(v)) for k, v in raw.items()}
    table = {j: {s: np.array([np.mean([clip_score[j, q, key(h["pick"])] for h in picked[s][q]])
                              for q in questions]) for s in systems} for j in judges}
    great = {j: {s: np.mean([clip_score[j, q, key(h["pick"])] >= GREAT
                             for q in questions for h in picked[s][q]]) for s in systems}
             for j in judges}
    return questions, picked, clip_score, table, great


PAIR_SYSTEM = """\
A person types something into a toy website. The site replies with one line from an old sitcom, as \
if the line was said to them. You see what they typed and two possible replies, A and B. Which reply \
is funnier for this person? Go with your first reaction."""
PAIR_SCHEMA = {
    "type": "object",
    "properties": {"funnier": {"type": "string", "enum": ["A", "B"]}},
    "required": ["funnier"],
    "additionalProperties": False,
}


def pairs(first, second, split, judges=JUDGES):
    # A blind A/B test with a different prompt. Each pair is asked in the two orders.
    # Return {judge: part of the votes for the second system in each question}.
    a, b = runs(first, split), runs(second, split)
    jobs = [(j, q, x["pick"], y["pick"], swap) for j in judges for q in QUESTIONS[split]
            for x, y in zip(a[q], b[q]) if key(x["pick"]) != key(y["pick"]) for swap in (0, 1)]

    def vote(job):
        judge, q, x, y, swap = job
        two = (y, x) if swap else (x, y)
        prompt = f"<typed>\n{q}\n</typed>\n\nA. {two[0]['text']}\nB. {two[1]['text']}"
        for _ in range(3):
            reply = claude_cli.ask(PAIR_SYSTEM, prompt, PAIR_SCHEMA, effort="low", timeout=60, model=judge)
            if reply:
                return judge, q, float((reply["funnier"] == "B") != bool(swap))
        sys.exit(f"{judge} gave no vote for: {q}")
    votes = {j: {} for j in judges}
    with ThreadPoolExecutor(PARALLEL) as pool:
        for judge, q, won in pool.map(vote, jobs):
            votes[judge].setdefault(q, []).append(won)
    return {j: np.array([np.mean(v) for v in votes[j].values()]) for j in judges}


def interval(diff):
    # 95% bootstrap interval of the mean difference between two systems.
    rng = np.random.default_rng(0)
    means = rng.choice(diff, (4000, len(diff))).mean(axis=1)
    return np.percentile(means, [2.5, 97.5])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Compare systems. The first one is the baseline.")
    parser.add_argument("--split", default="dev", choices=list(QUESTIONS))
    parser.add_argument("--shuffles", type=int, default=2, help="lists for each question and judge")
    parser.add_argument("--rows", action="store_true", help="print the clips of each question")
    parser.add_argument("--pairs", action="store_true",
                        help="blind A/B votes for each system against the first one")
    parser.add_argument("systems", nargs="+")
    a = parser.parse_args()
    if a.pairs:
        for s in a.systems[1:]:
            for j, won in pairs(a.systems[0], s, a.split).items():
                lo, hi = interval(won)
                print(f"{a.split}, judge {j}: {s} is funnier than {a.systems[0]} in {won.mean():.0%} "
                      f"of the votes [{lo:.0%} {hi:.0%}], {len(won)} questions with different clips")
        sys.exit()
    questions, picked, clip_score, table, great = score(a.systems, a.split, a.shuffles)

    if a.rows:
        for q in questions:
            print(f"\n{q}")
            for s in a.systems:
                for h in picked[s][q]:
                    marks = " ".join(f"{clip_score[j, q, key(h['pick'])]:4.1f}" for j in JUDGES)
                    print(f"  {marks}  {s:<12.12s} {key(h['pick'])[:170]}")
    print(f"\n{a.split}: {len(questions)} questions. great = part of the clips with {GREAT} or more.")
    print("different = part of the picks that are different lines. win = questions better/worse than "
          f"{a.systems[0]}.")
    for j in JUDGES:
        print(f"\njudge {j}")
        base = table[j][a.systems[0]]
        for s in a.systems:
            t = table[j][s]
            d = t - base
            lo, hi = interval(d)
            hits = [h for q in questions for h in picked[s][q]]
            distinct = len({key(h["pick"]) for h in hits}) / len(hits)
            print(f"  {s:<16s} mean {t.mean():.2f}  great {great[j][s]:4.0%}  "
                  f"diff {d.mean():+.2f} [{lo:+.2f} {hi:+.2f}]  win {(d > 0).sum()}/{(d < 0).sum()}  "
                  f"different {distinct:.0%}  {np.mean([h['seconds'] for h in hits]):.1f}s")
    record = {"split": a.split, "systems": a.systems,
              "scores": {j: {s: table[j][s].tolist() for s in a.systems} for j in JUDGES},
              "clips": [[*k, v] for k, v in clip_score.items()]}
    (OUT / "judged").mkdir(parents=True, exist_ok=True)
    (OUT / "judged" / f"{a.split}-{'-'.join(a.systems)}.json"[:200]).write_text(json.dumps(record))
