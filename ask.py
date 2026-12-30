#!/usr/bin/env python3
# Ask a question and get a clip from the show as the answer.
# Usage: .venv/bin/python ask.py [--answers | --library | --line | --generated | --lm] [--candidates N] [--no-pick] "Should I quit my job?"
# Each mode has more options. See --help.
# --answers:   THE MAIN MODE, and the default. Claude writes funny answers, then search
#              the lines nearest to them. It searches only the lines in the library
#              (library.py). With --no-only-library, it searches all the lines.
#              With --rerank, a local language model then scores how well these lines
#              reply. The sort uses this score and the similarity together. Tune it with
#              --blend and --pool.
# --library:   Claude reads all the lines in the library and returns the funniest replies.
# --line:      DEPRECATED. Search the lines and their setups by meaning.
# --generated: DEPRECATED. Search the questions written by questions.py.
# --lm:        DEPRECATED. A local language model ranks the lines as continuations.
#              Tune it with --bold, --temp, --min-words and --frame
#              (default frame: FRAME in continuation.py).
# --no-pick:   skip the pick step and use the first search hits.
# --provider:  openai uses the local Codex CLI in place of the Claude Code CLI, in all the
#              steps above. SEINFELD_PROVIDER sets the default. No API key is necessary.

import argparse
import subprocess
import sys
import time

import cut_clips
import llm
import pick
import search

# Search hits given to the pick step.
# --library uses 12 (SHORTLIST in library.py) and --lm uses 40 (continuation.py).
CANDIDATES = 30
START = time.time()
_index = {}  # loaded indexes, kept for the next answer() in the same process


def log(message):
    # Progress goes to stderr with the seconds since the start.
    print(f"[{time.time() - START:5.1f}s] {message}", file=sys.stderr)


def note(hit):
    # The reason a candidate was found. It is different for each search mode.
    if "grade" in hit:
        return hit["grade"]
    if "matched" in hit:
        fit = f"fit {hit['fit']:+.2f}, " if "fit" in hit else ""
        return f"{fit}{hit['score']:.2f} matched \"{hit['matched']}\""
    if "kind" in hit:
        return f"{hit['score']:.2f} {hit['kind']}"
    return f"{hit['score']:.2f} via {'setup' if hit['setup_score'] >= hit['line_score'] else 'line'}"


def load(key, loader):
    if key not in _index:
        _index[key] = loader()
    return _index[key]


def answer(question, mode="answers", candidates=None, bold=None, temp=None, min_words=None,
           frame=None, pick_step=True, rerank=False, blend=None, pool=None,
           only_library=True, provider=None):
    # Search and pick. Return (hits, answers). "answers" is the main mode.
    # The modes "line", "generated" and "lm" are deprecated. Do not add features to them.
    # The server also uses this function, so it shows the same log.
    global START
    START = time.time()
    llm.use(provider)
    k = candidates or CANDIDATES
    if mode == "lm":  # deprecated mode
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
    elif mode == "generated":  # deprecated mode
        import questions
        log("mode: written questions. Loading the index")
        index = load("generated", questions.load)
        log(f"comparing the question with {len(index[0])} written questions")
        hits = questions.search(question, index, k=k)
    elif mode == "library":
        import library
        log("mode: library. Loading the lines")
        index = load("library", library.load)
        log(f"{llm.name()} is reading {len(index)} lines")
        hits = library.search(question, index, candidates or library.SHORTLIST)
    elif mode == "answers":  # main mode
        import answers as funny
        log("mode: funny answers. Loading the index")
        index = load(("answers", only_library), lambda: funny.load(only_library))
        log(f"{llm.name()} is writing funny answers")
        written = funny.write(question)
        for a in written:
            print(f"         - {a}", file=sys.stderr)
        log(f"comparing {len(written)} answers with {len(set(index[1]))} lines and their passages")
        hits = funny.search(written, index, k=max(k, pool or funny.RERANK) if rerank else k)
        if rerank:
            blend = funny.BLEND if blend is None else blend
            log(f"the local language model scores the {len(hits)} nearest lines as replies (blend {blend})")
            hits = funny.rerank(question, hits, k, blend)
    else:  # deprecated mode: "line"
        log("mode: line search. Loading the index")
        index = load("line", search.load)
        log(f"comparing the question with {len(index[0])} lines")
        hits = search.search(question, index, k=k)

    log(f"{len(hits)} candidates:")
    for n, h in enumerate(hits, 1):
        print(f"         {n:2d}. {h['speaker']}: {h['text'][:70]}  ({note(h)})", file=sys.stderr)

    if pick_step:
        log(f"{llm.name()} is choosing the best candidate")
        answers = pick.pick(question, hits)
    else:
        log("no pick step: using the first search hits")
        answers = hits[:pick.PICKS]
    log("picked candidates " + ", ".join(str(hits.index(a) + 1) for a in answers))
    return hits, answers


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ask a question, get a Seinfeld clip.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--library", action="store_true",
                      help="Claude reads all the funny lines of the show")
    mode.add_argument("--answers", action="store_true",
                      help="search the lines nearest to funny answers from Claude (default)")
    # The modes below are deprecated.
    mode.add_argument("--line", action="store_true", help="deprecated: search the lines by meaning")
    mode.add_argument("--generated", action="store_true", help="deprecated: search the written questions")
    mode.add_argument("--lm", action="store_true", help="deprecated: rank lines with the local language model")
    parser.add_argument("--bold", type=float, help="--lm only: 0 = safe replies, 1 = specific replies")
    parser.add_argument("--temp", type=float, help="--lm only: 0 = same candidates each time")
    parser.add_argument("--min-words", type=int, help="--lm only: ignore the lines with fewer words")
    parser.add_argument("--frame", help="--lm only: scene text before the question (rescores all lines)")
    parser.add_argument("--only-library", action=argparse.BooleanOptionalAction,
                        help="--answers only: search only the funny lines in the library (default: on)")
    parser.add_argument("--rerank", action="store_true",
                        help="--answers only: sort the nearest lines again with the language model")
    parser.add_argument("--blend", type=float,
                        help="--rerank only: 0 = sort by similarity, 1 = sort by the language model")
    parser.add_argument("--pool", type=int,
                        help="--rerank only: nearest lines that the language model scores")
    parser.add_argument("--provider", choices=list(llm.PROVIDERS),
                        help=f"anthropic = Claude Code CLI, openai = Codex CLI (default {llm.DEFAULT})")
    parser.add_argument("--candidates", type=int, help=f"search hits for the pick step (default {CANDIDATES}, --library 12)")
    parser.add_argument("--no-pick", action="store_true", help="skip the pick step, use the first search hits")
    parser.add_argument("question")
    args = parser.parse_args()
    if (args.bold, args.temp, args.min_words, args.frame) != (None,) * 4 and not args.lm:
        parser.error("--bold, --temp, --min-words and --frame work only with --lm")
    name = next((m for m in ("library", "line", "generated", "lm") if getattr(args, m)), "answers")
    if args.rerank and name != "answers":
        parser.error("--rerank works only with --answers")
    if args.only_library is not None and name != "answers":
        parser.error("--only-library works only with --answers")
    if (args.blend, args.pool) != (None, None) and not args.rerank:
        parser.error("--blend and --pool work only with --rerank")
    _, answers = answer(args.question, name, args.candidates, args.bold, args.temp, args.min_words,
                        args.frame, not args.no_pick, args.rerank, args.blend, args.pool,
                        args.only_library is not False, args.provider)

    for n, a in enumerate(answers, 1):
        print(f"{n}. {a['speaker']}: {a['text']}  ({a['episode']} line {a['line']})")
    log(f"cutting the clip {answers[0]['clip_start']}-{answers[0]['clip_end']}s of {answers[0]['episode']}")
    out = cut_clips.cut_line(answers[0])
    if sys.platform == "darwin":
        log(f"opening {out.relative_to(cut_clips.ROOT)}")
        # Play the clip in the default video player.
        subprocess.run(["open", str(out)], check=True)
    else:
        print(out)
