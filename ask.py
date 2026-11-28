#!/usr/bin/env python3
# Ask a question and get a clip from the show as the answer.
# Usage: .venv/bin/python ask.py [--generated | --lm] [--candidates N] [--no-pick] "Should I quit my job?"
# Default:     search the units and their setups by meaning. A unit is one line,
#              or the lines of one thought (units.py).
#              The answer clip plays all lines of the unit.
# --generated: search the questions written by questions.py (experiment).
# --lm:        a local language model ranks the lines as continuations (experiment).
#              Tune it with --bold, --temp, --min-words and --frame
#              (default frame: FRAME in continuation.py).
# --no-pick:   skip the Claude step and use the first search hits.
# The pick step uses the local Claude Code CLI. No API key is necessary.

import argparse
import subprocess
import sys
import time

import cut_clips
import pick
import search

CANDIDATES = 30  # search hits given to the pick step (--lm: 40, from continuation.py)
START = time.time()
_index = {}  # loaded indexes, kept for the next answer() in the same process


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


def load(key, loader):
    if key not in _index:
        _index[key] = loader()
    return _index[key]


def answer(question, mode="line", candidates=None, bold=None, temp=None, min_words=None,
           frame=None, pick_step=True):
    # Search and pick. Return (hits, answers). mode is "line", "generated" or "lm".
    # The server also uses this function, so it shows the same log.
    global START
    START = time.time()
    k = candidates or CANDIDATES
    if mode == "lm":
        import continuation
        if frame:
            continuation.set_frame(frame)
        log("mode: local language model. Loading the model and the candidate lines")
        index = load(("lm", continuation.FRAME), continuation.load)
        continuation.lm()
        short = f", without the lines of fewer than {min_words} words" if min_words else ""
        log(f"scoring {len(index[1])} lines as replies to the question{short}")
        tuning = {n: v for n, v in (("bold", bold), ("temp", temp), ("min_words", min_words),
                                    ("k", candidates)) if v is not None}
        hits = continuation.search(question, index, **tuning)
    elif mode == "generated":
        import questions
        log("mode: written questions. Loading the index")
        index = load("generated", questions.load)
        log(f"comparing the question with {len(index[0])} written questions")
        hits = questions.search(question, index, k=k)
    else:
        log("mode: line search. Loading the index")
        index = load("line", search.load)
        log(f"comparing the question with {len(index[0])} units")
        hits = search.search(question, index, k=k)

    log(f"{len(hits)} candidates:")
    for n, h in enumerate(hits, 1):
        print(f"         {n:2d}. {search.script(h['lines'])[:70]}  ({note(h)})", file=sys.stderr)

    if pick_step:
        log("Claude is choosing the best candidate")
        answers = pick.pick(question, hits)
    else:
        log("no pick step: using the first search hits")
        answers = hits[:pick.PICKS]
    log("picked candidates " + ", ".join(str(hits.index(a) + 1) for a in answers))
    return hits, answers


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ask a question, get a Seinfeld clip.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--generated", action="store_true", help="search the written questions")
    mode.add_argument("--lm", action="store_true", help="rank lines with the local language model")
    parser.add_argument("--bold", type=float, help="--lm only: 0 = safe replies, 1 = specific replies")
    parser.add_argument("--temp", type=float, help="--lm only: 0 = same candidates each time")
    parser.add_argument("--min-words", type=int, help="--lm only: ignore the lines with fewer words")
    parser.add_argument("--frame", help="--lm only: scene text before the question (rescores all lines)")
    parser.add_argument("--candidates", type=int, help=f"search hits for the pick step (default {CANDIDATES})")
    parser.add_argument("--no-pick", action="store_true", help="skip Claude, use the first search hits")
    parser.add_argument("question")
    args = parser.parse_args()
    if (args.bold, args.temp, args.min_words, args.frame) != (None,) * 4 and not args.lm:
        parser.error("--bold, --temp, --min-words and --frame work only with --lm")
    _, answers = answer(args.question, "lm" if args.lm else "generated" if args.generated else "line",
                        args.candidates, args.bold, args.temp, args.min_words, args.frame,
                        not args.no_pick)

    for n, a in enumerate(answers, 1):
        print(f"{n}. {search.script(a['lines'])}  ({a['episode']} line {a['line']})")
    log(f"cutting the clip {answers[0]['clip_start']}-{answers[0]['clip_end']}s of {answers[0]['episode']}")
    out = cut_clips.cut_line(answers[0])
    log(f"opening {out.relative_to(cut_clips.ROOT)}")
    # Play the clip in the default video player (macOS).
    subprocess.run(["open", str(out)], check=True)
