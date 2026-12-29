#!/usr/bin/env python3
# Search index of dialogue lines.
# DEPRECATED as an ask.py mode (--line). The main mode is answers.py.
# Do not delete this file: library.py, answers.py and the /search page use this index.
# Build:  .venv/bin/python search.py --build
# Search: .venv/bin/python search.py "Should I quit my job?"
# A line is a good answer if it or the line before it (its setup) matches the question.

import json
import os
import re
import sys
from itertools import groupby
from pathlib import Path

import numpy as np

import pipeline

ROOT = Path(__file__).parent
LINES = ROOT / "data" / "lines"
INDEX = ROOT / "data" / "index"
MODEL = "sentence-transformers/all-mpnet-base-v2"
MIN_COVERAGE = 0.5
MAX_CLIP = 20.0  # seconds. Longer lines are monologues.
MAX_GAP = 10.0  # seconds. A longer silence before a line is a new scene.
# A speaker name for two or more persons, and a speaker label in the text of a line.
JOINT = re.compile(r"(?i)\b(and|both|all)\b|&")
LABEL = re.compile(r"\b[A-Z]{2,}:")
MIN_PASSAGE = 4  # words. Shorter parts of a line ("Oh, yeah.") match too many texts.
# The space between two sentences. A title ("Mr. Kruger") is not the end of a sentence.
SENTENCE_END = re.compile(r"(?:(?<=[.!?])|(?<=[.!?][\"'*]))(?<!\bMr\.)(?<!\bMrs\.)(?<!\bMs\.)"
                          r"(?<!\bDr\.)(?<!\bSt\.)\s+")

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


def playable(r):
    # True if only one character speaks in the line and it has a good clip.
    return (not JOINT.search(r["speaker"]) and not LABEL.search(r["text"])
            and r["start"] is not None and r["coverage"] >= MIN_COVERAGE
            and r["clip_end"] - r["clip_start"] <= MAX_CLIP)


def entries():
    # All script lines in order. "prev" is the index of the setup line, or -1.
    # Lines that are not playable are used only as setups.
    out = []
    for path in sorted(LINES.glob("*.jsonl")):
        last_end = None  # end time of the last timed line
        first = len(out)
        for r in map(json.loads, path.read_text().splitlines()):
            timed = r["start"] is not None
            same_scene = timed and last_end is not None and r["start"] - last_end <= MAX_GAP
            out.append({
                "episode": r["episode"], "line": r["line"], "speaker": r["speaker"],
                "text": r["text"], "clip_start": r["clip_start"], "clip_end": r["clip_end"],
                "prev": len(out) - 1 if same_scene and len(out) > first else -1,
                "playable": playable(r),
            })
            if timed:
                last_end = r["end"]
    return out


def passages(items):
    # The parts of each playable line: each sentence and each two adjacent sentences, but not
    # the full line. One vector for a long line hides a famous sentence in it.
    # Each passage has its own clip times. A passage with a weak audio match is not used.
    found = {}
    for ep, group in groupby(range(len(items)), key=lambda i: items[i]["episode"]):
        group = list(group)
        asr = json.loads((pipeline.DATA / "asr" / f"{ep}.json").read_text())
        rms = np.load(pipeline.DATA / "loudness" / f"{ep}.npy")
        # Pairs that start at sentence 0, 2, 4 and pairs that start at 1, 3, 5 overlap.
        # Thus they need two alignments.
        for size, first in ((1, 0), (2, 0), (2, 1)):
            cuts = []  # (entry, text, number of sentences, True if it ends the line)
            for i in group:
                parts = SENTENCE_END.split(items[i]["text"].strip())
                edges = sorted({0, *range(first, len(parts), size), len(parts)})
                cuts += [(i, " ".join(parts[a:b]), b - a, b == len(parts))
                         for a, b in zip(edges, edges[1:])]
            cuts = [c for c in cuts if pipeline.tokens(c[1])]
            timed, _ = pipeline.align([{"speaker": "", "text": c[1]} for c in cuts], asr, rms)
            for (i, text, count, last), r in zip(cuts, timed):
                e = items[i]
                if (e["playable"] and count == size and text != e["text"].strip()
                        and len(text.split()) >= MIN_PASSAGE
                        and r["start"] is not None and r["coverage"] >= MIN_COVERAGE):
                    found.setdefault((i, text), {
                        "entry": i, "text": text, "clip_start": r["clip_start"],
                        "clip_end": e["clip_end"] if last else r["clip_end"]})
    return list(found.values())


def build():
    items = entries()
    if not items:
        sys.exit("No lines found. Run pipeline.py first.")
    INDEX.mkdir(parents=True, exist_ok=True)
    np.save(INDEX / "vectors.npy", embed([e["text"] for e in items]))
    with (INDEX / "entries.jsonl").open("w") as f:
        for e in items:
            f.write(json.dumps(e) + "\n")
    parts = passages(items)
    np.save(INDEX / "passage_vectors.npy", embed([p["text"] for p in parts]))
    with (INDEX / "passages.jsonl").open("w") as f:
        for p in parts:
            f.write(json.dumps(p) + "\n")
    print(f"Indexed {len(items)} lines, {sum(e['playable'] for e in items)} playable, "
          f"and {len(parts)} passages "
          f"from {len(list(LINES.glob('*.jsonl')))} episodes -> {INDEX.relative_to(ROOT)}")


def load():
    items = [json.loads(x) for x in (INDEX / "entries.jsonl").read_text().splitlines()]
    return items, np.load(INDEX / "vectors.npy")


def load_passages():
    # Return the passages with their clip times, and their vectors.
    # "entry" is the index of the line in load().
    if not (INDEX / "passages.jsonl").exists():
        sys.exit("No passages found. Run search.py --build first.")
    parts = [json.loads(x) for x in (INDEX / "passages.jsonl").read_text().splitlines()]
    return parts, np.load(INDEX / "passage_vectors.npy")


def search(question, index, k=10):
    # Score of a line: the better match of the question to the line or to its setup.
    items, vectors = index
    prev = np.array([e["prev"] for e in items])
    can_play = np.array([e["playable"] for e in items])
    sim = vectors @ embed([question])[0]
    setup_sim = np.where(prev >= 0, sim[prev], -1.0)
    score = np.where(can_play, np.maximum(sim, setup_sim), -1.0)
    return [hit(items, i, score=round(float(score[i]), 3), line_score=round(float(sim[i]), 3),
                setup_score=round(float(setup_sim[i]), 3))
            for i in np.argsort(-score)[:k]]


def nearest(text, index, k):
    # The k lines nearest in meaning to the text. Setups have no effect on the score.
    items, vectors = index
    sim = vectors @ embed([text])[0]
    return [hit(items, i, score=round(float(sim[i]), 3), playable=items[i]["playable"])
            for i in np.argsort(-sim)[:k]]


def words(text):
    # Lowercase words with one space around each, so " cat " does not match "catch".
    # Apostrophes are removed, so "dont" matches "don't".
    return " " + " ".join(re.findall(r"\w+", re.sub("['\u2018\u2019]", "", text.lower()))) + " "


def keyword(text, index, k):
    # Lines that contain all the words. Return (first k hits, number of matches).
    # The lines with the words together and in order are first, then the shorter lines.
    items, _ = index
    phrase = words(text)
    keys = [f" {w} " for w in phrase.split()]
    if not keys:
        return [], 0
    found = []
    for i, e in enumerate(items):
        line = words(e["text"])
        if all(w in line for w in keys):
            found.append((phrase not in line, len(line), i))
    found.sort()
    return [hit(items, i, playable=items[i]["playable"]) for _, _, i in found[:k]], len(found)


def hit(items, i, **extra):
    # One search result: line i of entries() with its setup line and extra fields.
    e = items[i]
    setup = items[e["prev"]] if e["prev"] >= 0 else None
    return {
        "episode": e["episode"], "line": e["line"], "speaker": e["speaker"], "text": e["text"],
        "clip_start": e["clip_start"], "clip_end": e["clip_end"],
        "setup_speaker": setup and setup["speaker"], "setup": setup and setup["text"],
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
                print(f"      {h['setup_speaker']}: {h['setup']}")
            print(f"   -> {h['speaker']}: {h['text']}")
