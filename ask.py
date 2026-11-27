#!/usr/bin/env python3
# Ask a question and get a clip from the show as the answer.
# Usage: .venv/bin/python ask.py [--generated | --lm] "Should I quit my job?"
# Default:     search the lines and their setups by meaning.
# --generated: search the questions written by questions.py (experiment).
# --lm:        a local language model ranks the lines as continuations (experiment).
#              Tune it with --bold and --temp, and with FRAME in continuation.py.
# The pick step uses the local Claude Code CLI. No API key is necessary.

import argparse
import subprocess
import sys
import time

import cut_clips
import pick

CANDIDATES = 30  # search hits given to the pick step
START = time.time()


def log(message):
    # Progress goes to stderr with the seconds since the start.
    print(f"[{time.time() - START:5.1f}s] {message}", file=sys.stderr)


def note(hit):
    # The reason a candidate was found. It is different for each search mode.
    if "matched" in hit:
        return f"{hit['score']:.2f} matched \"{hit['matched']}\""
    if "kind" in hit:
        return f"{hit['score']:.2f} {hit['kind']}"
    return f"{hit['score']:.2f} via {'setup' if hit['setup_score'] >= hit['line_score'] else 'line'}"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ask a question, get a Seinfeld clip.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--generated", action="store_true", help="search the written questions")
    mode.add_argument("--lm", action="store_true", help="rank lines with the local language model")
    parser.add_argument("--bold", type=float, help="--lm only: 0 = safe replies, 1 = specific replies")
    parser.add_argument("--temp", type=float, help="--lm only: 0 = same candidates each time")
    parser.add_argument("question")
    args = parser.parse_args()
    tuning = {k: v for k, v in (("bold", args.bold), ("temp", args.temp)) if v is not None}
    if tuning and not args.lm:
        parser.error("--bold and --temp work only with --lm")
    question = args.question
    if args.lm:
        import continuation
        log("mode: local language model. Loading the model and the candidate lines")
        index = continuation.load()
        continuation.lm()
        log(f"scoring {len(index[1])} lines as replies to the question")
        hits = continuation.search(question, index, **tuning)
    elif args.generated:
        import questions
        log("mode: written questions. Loading the index")
        index = questions.load()
        log(f"comparing the question with {len(index[0])} written questions")
        hits = questions.search(question, index, k=CANDIDATES)
    else:
        import search
        log("mode: line search. Loading the index")
        index = search.load()
        log(f"comparing the question with {len(index[0])} lines")
        hits = search.search(question, index, k=CANDIDATES)

    log(f"{len(hits)} candidates:")
    for n, h in enumerate(hits, 1):
        print(f"         {n:2d}. {h['speaker']}: {h['text'][:70]}  ({note(h)})", file=sys.stderr)

    log("Claude is choosing the best three")
    answers = pick.pick(question, hits)
    log("picked candidates " + ", ".join(str(hits.index(a) + 1) for a in answers))

    for n, a in enumerate(answers, 1):
        print(f"{n}. {a['speaker']}: {a['text']}  ({a['episode']} line {a['line']})")
    log(f"cutting the clip {answers[0]['clip_start']}-{answers[0]['clip_end']}s of {answers[0]['episode']}")
    out = cut_clips.cut_line(answers[0])
    log(f"opening {out.relative_to(cut_clips.ROOT)}")
    # Play the clip in the default video player (macOS).
    subprocess.run(["open", str(out)], check=True)
