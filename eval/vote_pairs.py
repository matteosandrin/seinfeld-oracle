#!/usr/bin/env python3
# Prepare the pairs of clips for the vote page (/vote in server.py).
# For each question: the pick of the library mode against 2 random other lines of its shortlist.
# Usage: ./run.sh eval/vote_pairs.py [--limit 20]
# A stopped run continues. The finished questions are in data/vote_pairs.jsonl.

import argparse
import hashlib
import json
import random
import sys
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import cut_clips
import library
import llm
import pick
import votes

QUESTIONS = json.loads((Path(__file__).parent / "vote_questions.json").read_text())
OTHERS = 2  # pairs for each question
PARALLEL = 4  # questions at the same time
FIELDS = ("episode", "line", "speaker", "text", "clip_start", "clip_end", "passage")

_ask = llm.ask
_stop = threading.Event()


def ask_or_exit(*args, **kwargs):
    # pick.pick uses the first hit when there is no reply. That is not a pick of the model.
    reply = _ask(*args, **kwargs)
    if reply is None:
        sys.exit(f"no reply from {llm.name()}")
    return reply


def choose(question, lines):
    # Return the picked line and the other lines, each with its rank in the shortlist.
    hits = library.search(question, lines)
    best = pick.pick(question, hits)[0]
    ranked = [{**{f: h[f] for f in FIELDS}, "rank": n} for n, h in enumerate(hits, 1)]
    picked = ranked[hits.index(best)]
    # A different cut of the picked line is not a different line.
    where = lambda h: (h["episode"], h["line"])
    rest = {where(h): h for h in ranked if where(h) != where(picked)}
    if len(rest) < OTHERS:
        sys.exit("the shortlist is too short")
    return picked, random.sample(list(rest.values()), OTHERS)


def work(question, lines):
    for _ in range(3):
        if _stop.is_set():
            return None
        try:
            return choose(question, lines)
        except SystemExit as e:
            print(f"{question}: {e}", file=sys.stderr)
    _stop.set()  # probably a setup fault or the usage limit, so do not start more questions
    return None


def cut(hit, ready):
    # Do not write again a clip that a finished pair uses.
    clip = ready.get(votes.key(hit))
    if not clip or not (votes.ROOT / clip).exists():
        clip = ready[votes.key(hit)] = str(cut_clips.cut_line(hit).relative_to(votes.ROOT))
    hit["clip"] = clip


def pair(question, picked, other):
    name = json.dumps([question, votes.key(picked), votes.key(other)])
    return {"id": hashlib.sha256(name.encode()).hexdigest()[:16],
            "question": question, "pick": picked, "other": other}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Prepare the pairs of clips for the vote page.")
    parser.add_argument("--limit", type=int, help="prepare at most this number of new questions")
    a = parser.parse_args()
    llm.ask = ask_or_exit

    pairs = votes.read(votes.PAIRS)
    ready = {votes.key(p[side]): p[side]["clip"] for p in pairs for side in ("pick", "other")}
    # Cut again the clips that somebody deleted.
    for p in pairs:
        cut(p["pick"], ready)
        cut(p["other"], ready)
    done = {p["question"] for p in pairs}
    todo = [q for q in QUESTIONS if q not in done][:a.limit]
    print(f"{len(done)} questions are ready, {len(todo)} to prepare", flush=True)

    lines, count = library.load(), 0
    with ThreadPoolExecutor(PARALLEL) as pool:
        jobs = {pool.submit(work, q, lines): q for q in todo}
        try:
            for job in as_completed(jobs):
                if job.result() is None:
                    continue
                question, (picked, others) = jobs[job], job.result()
                # Save the pairs only when all their clips are complete.
                for h in (picked, *others):
                    cut(h, ready)
                rows = "".join(json.dumps(pair(question, picked, o)) + "\n" for o in others)
                with votes.PAIRS.open("a") as f:
                    f.write(rows)
                count += 1
                print(f"{count}/{len(todo)} {question} -> {picked['speaker']}: {picked['text']}", flush=True)
        finally:
            _stop.set()
    if count < len(todo):
        sys.exit(f"{len(todo) - count} questions are not ready. Run the script again to continue.")
