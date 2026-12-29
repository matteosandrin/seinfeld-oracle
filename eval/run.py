#!/usr/bin/env python3
# Run one system on the test questions and keep its picks for judge.py.
# Usage: ./run.sh eval/run.py [--split dev] [--repeats 2] system ...
# The systems are the functions in variants.py. Each one takes a question and returns
# {"pick": hit, ...}. The other fields are only for reading.

import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from judge import OUT, PARALLEL, QUESTIONS, key

import variants


def one(job):
    system, question = job
    start = time.time()
    for _ in range(3):
        try:
            out = getattr(variants, system)(question)
            return {**out, "seconds": round(time.time() - start, 1)}
        except SystemExit as e:
            print(f"{system}: {question}: {e}", file=sys.stderr)
    sys.exit(f"{system} failed for: {question}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run systems on the test questions.")
    parser.add_argument("--split", default="dev", choices=list(QUESTIONS))
    parser.add_argument("--repeats", type=int, default=2)
    parser.add_argument("systems", nargs="+")
    a = parser.parse_args()
    (OUT / a.split).mkdir(parents=True, exist_ok=True)
    variants.prepare(a.systems)
    for system in a.systems:
        jobs = [(system, q) for q in QUESTIONS[a.split] for _ in range(a.repeats)]
        with ThreadPoolExecutor(PARALLEL) as pool:
            done = list(pool.map(one, jobs))
        found = {}
        for (_, q), out in zip(jobs, done):
            found.setdefault(q, []).append(out)
        (OUT / a.split / f"{system}.json").write_text(json.dumps(found, indent=1))
        print(f"{system}: {len(done)} picks")
        for q in list(found)[:6]:
            print(f"   {q}\n      -> {key(found[q][0]['pick'])[:150]}")
