#!/usr/bin/env python3
# THE MAIN MODE of ask.py. By default, ask.py searches only the lines that library.py kept.
# Claude writes funny answers to a question or any other statement.
# The search then finds the lines of the show that are nearest to each answer.
# Try it: .venv/bin/python answers.py "Should I quit my job?"
# The candidate lines are the lines that questions.py kept as good answers. For an episode
# that questions.py did not do yet, they are all the playable lines.
# It uses the vectors of search.py, so it has no index of its own. The score of a line is the
# best match of the answer to the full line or to one of its passages.
# rerank() is an optional step. It sorts the nearest lines again with the score of continuation.py.

import json
import sys

import numpy as np

import claude_cli
import continuation
import library
import questions
import search as line_search

ANSWERS = 6  # if you change this, also change the count in SYSTEM
RERANK = 300  # nearest lines that the language model scores
BLEND = 0.5  # part of the rerank score from the language model. The other part is the similarity.
TIMEOUT = 60  # seconds

SYSTEM = """\
You write answers for a "Seinfeld oracle". A person types something, and the site plays \
one short line from the show as the answer. The person can type anything: a question, a \
confession, a complaint, a boast, an opinion, a plan, a greeting, an insult to the oracle, or \
only one word. You do not choose the line. You write 6 funny answers, and a search by meaning \
finds the real lines nearest to each one. So write answers that a character in the show could \
plausibly have said.

The answers:
- Each one is a direct reply to what the person typed, and is funny as a reply: a verdict given \
with total confidence, a brutal dismissal, an overreaction, a petty objection, a confession, or \
strangely specific advice.
- If it is a question, answer it. If it is not, react to it the way a friend with no tact does: \
doubt it, judge it, take it personally, make it worse, or care about the wrong part of it.
- Make the 6 answers different jokes, not one joke in different words. Change the attitude, \
the meaning and the subject. Do not make all of them negative.
- Write spoken dialogue: one sentence, or two very short ones, 3 to 15 words in total.
- Use plain, common words. An answer that depends on a rare object, a modern product, or a \
detail that only this person has will match no line.
- If an iconic Seinfeld line makes sense as a direct reply to what the person typed, you must \
include it as one of the 6, word for word. It can break the length and word rules above. It makes \
sense only if a person who has never seen the show would understand it as a reply. The same \
subject is not enough. If no iconic line fits, do not include one.
- In the other answers, do not use the names of the show's characters.
- Do not repeat what the person typed."""

SCHEMA = {
    "type": "object",
    "properties": {"answers": {"type": "array", "items": {"type": "string"}}},
    "required": ["answers"],
    "additionalProperties": False,
}


def write(question):
    reply = claude_cli.ask(SYSTEM, f"<typed>\n{question}\n</typed>", SCHEMA,
                           effort="low", timeout=TIMEOUT)
    found = [a.strip() for a in (reply or {}).get("answers", []) if a.strip()]
    if not found:
        sys.exit("claude wrote no answers. Try again.")
    return found[:ANSWERS]


def load(only_library=False):
    # Return all lines, then the line indexes, passages and vectors to compare.
    # The candidate lines are first. Their passage is None. Then come the passages of these lines.
    # only_library: the candidates are only the lines and passages that library.py kept.
    lines, vectors = line_search.load()
    parts, part_vectors = line_search.load_passages()
    if only_library:
        funny = {(h["episode"], h["line"], h["text"]) for h in library.load()}
        key = lambda e, text: (e["episode"], e["line"], text)
        ids = [i for i, e in enumerate(lines) if key(e, e["text"]) in funny]
        keep = [n for n, p in enumerate(parts) if key(lines[p["entry"]], p["text"]) in funny]
        return (lines, ids + [parts[n]["entry"] for n in keep],
                [None] * len(ids) + [parts[n] for n in keep],
                np.concatenate([vectors[ids], part_vectors[keep]]))
    kept = {p.stem: {json.loads(x)["line"] for x in p.read_text().splitlines()}
            for p in questions.QUESTIONS.glob("*.jsonl")}
    ids = [i for i, e in enumerate(lines) if e["playable"]
           and (e["episode"] not in kept or e["line"] in kept[e["episode"]])]
    allowed = set(ids)
    keep = [n for n, p in enumerate(parts) if p["entry"] in allowed]
    return (lines, ids + [parts[n]["entry"] for n in keep],
            [None] * len(ids) + [parts[n] for n in keep],
            np.concatenate([vectors[ids], part_vectors[keep]]))


def search(answers, index, k=10):
    # Take the best line of each answer, then the second best of each, and so on.
    # Thus each joke gets an equal part of the k candidates.
    lines, ids, parts, vectors = index
    sim = (line_search.embed(answers) @ vectors.T).round(3)
    # When two scores are equal, a full line is before a passage, because its clip has cleaner ends.
    ranked = [iter(np.argsort(-s, kind="stable")) for s in sim]
    out, seen = [], set()
    while len(out) < k:
        before = len(out)
        for a, answer in enumerate(answers):
            for n in ranked[a]:
                # Use each line one time, and the same words in two lines one time.
                line = lines[ids[n]]
                part = parts[n] or line
                keys = {ids[n], line_search.words(part["text"]), line_search.words(line["text"])}
                if keys & seen:
                    continue
                seen |= keys
                # For a passage, the text and the clip are only the matched part of the line.
                out.append({**line_search.hit(lines, ids[n], score=round(float(sim[a, n]), 3),
                                              matched=answer, passage=parts[n] is not None),
                            **{f: part[f] for f in ("text", "clip_start", "clip_end")}})
                break
            if len(out) == k:
                break
        if len(out) == before:
            break  # no more lines
    return out


def rerank(question, hits, k=10, blend=BLEND):
    # Sort the hits by two scores together and return the best k. The similarity keeps the
    # lines near the written jokes. The fit keeps the lines that are a reply to the question.
    scale = lambda x: (x - x.mean()) / x.std()
    fit = scale(continuation.fit(question, [h["text"] for h in hits]))
    both = blend * fit + (1 - blend) * scale(np.array([h["score"] for h in hits]))
    return [{**hits[i], "fit": round(float(fit[i]), 2)} for i in np.argsort(-both)[:k]]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('Usage: answers.py "question"')
    for h in search(write(sys.argv[1]), load(), k=30):
        print(f"{h['score']:.3f} {h['speaker']}: {h['text']}\n      <- {h['matched']}")
