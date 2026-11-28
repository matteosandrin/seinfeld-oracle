#!/usr/bin/env python3
# Search index of dialogue lines.
# Build:  .venv/bin/python search.py --build
# Search: .venv/bin/python search.py "Should I quit my job?"
# The index has one entry for each unit: one line, or the lines of one thought (units.py).
# A unit is a good answer if it or the unit before it (its setup) matches the question.

import json
import os
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parent
LINES = ROOT / "data" / "lines"
UNITS = ROOT / "data" / "units"
INDEX = ROOT / "data" / "index"
MODEL = "sentence-transformers/all-mpnet-base-v2"
MIN_COVERAGE = 0.5
MAX_CLIP = 15.0  # seconds. Longer clips are monologues.
MAX_GAP = 10.0  # seconds. A longer silence before a line is a new scene.

_model = None


def embed(texts):
    # Return unit vectors, so a dot product is the cosine similarity.
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        # Use the model from the local cache. Do not call the Hugging Face Hub.
        # For the first download on a new machine, run with HF_DOWNLOAD=1.
        _model = SentenceTransformer(MODEL, local_files_only=not os.environ.get("HF_DOWNLOAD"))
    return _model.encode(texts, normalize_embeddings=True, batch_size=64).astype(np.float32)


def clip_ok(a, b):
    # A good clip can be cut from line a to line b.
    return (a["start"] is not None and b["start"] is not None
            and min(a["coverage"], b["coverage"]) >= MIN_COVERAGE
            and b["clip_end"] - a["clip_start"] <= MAX_CLIP)


def entries():
    # All units in script order. "line" is the number of the first line of the unit.
    # "prev" is the index of the setup unit, or -1.
    # "playable" units have a good clip. Other units are used only as setups.
    out = []
    for path in sorted(LINES.glob("*.jsonl")):
        rows = [json.loads(x) for x in path.read_text().splitlines()]
        groups = UNITS / f"{path.stem}.json"
        last = dict(json.loads(groups.read_text())) if groups.exists() else {}
        last_end = None  # end time of the last timed line
        first = len(out)
        a = 0
        while a < len(rows):
            # A group that does not make a good clip goes back to single lines.
            b = last.get(a, a)
            if not clip_ok(rows[a], rows[b]):
                b = a
            unit = rows[a:b + 1]
            start = unit[0]["start"]
            same_scene = start is not None and last_end is not None and start - last_end <= MAX_GAP
            out.append({
                "episode": unit[0]["episode"], "line": a,
                "lines": [{"speaker": r["speaker"], "text": r["text"]} for r in unit],
                # The words only, for the embedding and the language model.
                "text": " ".join(r["text"] for r in unit),
                "clip_start": unit[0]["clip_start"], "clip_end": unit[-1]["clip_end"],
                "prev": len(out) - 1 if same_scene and len(out) > first else -1,
                "playable": clip_ok(unit[0], unit[-1]),
            })
            if unit[-1]["end"] is not None:
                last_end = unit[-1]["end"]
            a = b + 1
    return out


def line_numbers(e):
    # The script line numbers of unit e.
    return range(e["line"], e["line"] + len(e["lines"]))


def script(lines, sep=" / "):
    # The lines of a unit as one text with the speaker names.
    return sep.join(f"{x['speaker']}: {x['text']}" for x in lines)


def build():
    items = entries()
    if not items:
        sys.exit("No lines found. Run pipeline.py first.")
    INDEX.mkdir(parents=True, exist_ok=True)
    np.save(INDEX / "vectors.npy", embed([e["text"] for e in items]))
    with (INDEX / "entries.jsonl").open("w") as f:
        for e in items:
            f.write(json.dumps(e) + "\n")
    print(f"Indexed {len(items)} units, {sum(len(e['lines']) > 1 for e in items)} with "
          f"2 or more lines, {sum(e['playable'] for e in items)} playable, "
          f"from {len(list(LINES.glob('*.jsonl')))} episodes -> {INDEX.relative_to(ROOT)}")


def load():
    items = [json.loads(x) for x in (INDEX / "entries.jsonl").read_text().splitlines()]
    return items, np.load(INDEX / "vectors.npy")


def search(question, index, k=10):
    # Score of a unit: the better match of the question to the unit or to its setup.
    items, vectors = index
    prev = np.array([e["prev"] for e in items])
    playable = np.array([e["playable"] for e in items])
    sim = vectors @ embed([question])[0]
    setup_sim = np.where(prev >= 0, sim[prev], -1.0)
    score = np.where(playable, np.maximum(sim, setup_sim), -1.0)
    return [hit(items, i, score=round(float(score[i]), 3), line_score=round(float(sim[i]), 3),
                setup_score=round(float(setup_sim[i]), 3))
            for i in np.argsort(-score)[:k]]


def hit(items, i, **extra):
    # One search result: unit i of entries() with the lines of its setup and extra fields.
    e = items[i]
    return {
        "episode": e["episode"], "line": e["line"], "lines": e["lines"], "text": e["text"],
        "clip_start": e["clip_start"], "clip_end": e["clip_end"],
        "setup": items[e["prev"]]["lines"] if e["prev"] >= 0 else None,
        **extra,
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('Usage: search.py --build | search.py "question"')
    if sys.argv[1] == "--build":
        build()
    else:
        for h in search(sys.argv[1], load()):
            via = "setup" if h["setup_score"] >= h["line_score"] else "line"
            print(f"{h['score']:.3f} {via:5s} {h['episode']} line {h['line']} "
                  f"[{h['clip_start']}-{h['clip_end']}]")
            if h["setup"]:
                print("      " + script(h["setup"], "\n      "))
            print("   -> " + script(h["lines"], "\n   -> "))
