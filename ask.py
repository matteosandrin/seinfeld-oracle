#!/usr/bin/env python3
# Ask a question and get a clip from the show as the answer.
# Usage: .venv/bin/python ask.py "Should I quit my job?"
#        .venv/bin/python ask.py --generated "Should I quit my job?"
# --generated searches the questions written by questions.py (experiment).
# The pick step uses the local Claude Code CLI. No API key is necessary.

import subprocess
import sys

import cut_clips
import pick
import questions
import search

CANDIDATES = 30  # search hits given to the pick step

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--generated"]
    generated = len(args) != len(sys.argv) - 1
    if len(args) != 1:
        sys.exit('Usage: ask.py [--generated] "question"')
    question = args[0]
    if generated:
        hits = questions.search(question, questions.load(), k=CANDIDATES)
    else:
        hits = search.search(question, search.load(), k=CANDIDATES)
    answers = pick.pick(question, hits)
    for n, a in enumerate(answers, 1):
        print(f"{n}. {a['speaker']}: {a['text']}  ({a['episode']} line {a['line']})")
        if generated:
            print(f"   matched question: {a['matched']} ({a['score']})")
    out = cut_clips.cut_line(answers[0])
    print(f"clip: {out.relative_to(cut_clips.ROOT)}")
    # Play the clip in the default video player (macOS).
    subprocess.run(["open", str(out)], check=True)
