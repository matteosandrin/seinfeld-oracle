#!/usr/bin/env python3
# DEPRECATED as a search mode (ask.py --lm). The main mode is answers.py.
# Do not delete this file: answers.py uses it for rerank().
# A local language model ranks the lines by how well each one
# continues the question. No embeddings and no written questions are used.
# Build: .venv/bin/python continuation.py --build
# The candidate lines are the lines that questions.py kept as good answers.

import json
import os
import sys
from pathlib import Path

import numpy as np

import questions
import search as line_search

# Use the model from the local cache. For the first download, run with HF_DOWNLOAD=1.
if not os.environ.get("HF_DOWNLOAD"):
    os.environ.setdefault("HF_HUB_OFFLINE", "1")

ROOT = Path(__file__).parent
INDEX = ROOT / "data" / "index_lm"
MODEL = "mlx-community/Llama-3.2-1B-Instruct-4bit"
# FRAME tells the model what kind of scene this is. It has the largest effect
# on the style of the replies. A neutral frame ("Two friends are talking.")
# gives safe replies. After a change, the next run scores the lines again.
FRAME = ("A scene from a sitcom. A asks a question and B gives a ridiculous, "
         "overconfident answer that gets a big laugh.\n\n")
# The model reads this text, then each line as the words of B.
PROMPT = FRAME + "A: {question}\nB:"
NEUTRAL = FRAME + "B:"  # the same text with no question
BATCH = 128
BOLD = 1.0  # default for search(bold=)
TEMP = 0.5  # default for search(temp=)
MIN_WORDS = 1  # default for search(min_words=)

_lm = None


def set_frame(frame):
    # Replace FRAME for this process. The next load() scores the lines again.
    global FRAME, PROMPT, NEUTRAL
    FRAME = frame.strip() + "\n\n"
    PROMPT = FRAME + "A: {question}\nB:"
    NEUTRAL = FRAME + "B:"


def lm():
    global _lm
    if _lm is None:
        from mlx_lm import load
        _lm = load(MODEL)
    return _lm


def pool():
    # Indexes into search.entries() of the candidate lines.
    lines = line_search.entries()
    kept = {(r["episode"], r["line"]) for path in sorted(questions.QUESTIONS.glob("*.jsonl"))
            for r in map(json.loads, path.read_text().splitlines())}
    return lines, [i for i, e in enumerate(lines)
                   if e["playable"] and (e["episode"], e["line"]) in kept]


def log_prob(prefix, texts):
    # For each text: log probability that it follows the prefix, summed over its tokens.
    # Also return the token count of each text.
    import mlx.core as mx
    from mlx_lm.models.cache import make_prompt_cache
    model, tok = lm()
    ids = [tok.encode(" " + t, add_special_tokens=False) for t in texts]
    pre = tok.encode(prefix)
    # Run the prefix one time. All texts use a copy of its state.
    base = make_prompt_cache(model)
    model(mx.array([pre[:-1]]), cache=base)
    out = np.zeros(len(ids), np.float32)
    order = sorted(range(len(ids)), key=lambda i: len(ids[i]))  # less padding
    for s in range(0, len(order), BATCH):
        idx = order[s:s + BATCH]
        n = max(len(ids[i]) for i in idx)
        cache = make_prompt_cache(model)
        for c, b in zip(cache, base):
            k, v, used = b.state
            c.state = (mx.repeat(k[..., :used, :], len(idx), axis=0),
                       mx.repeat(v[..., :used, :], len(idx), axis=0), used)
        target = mx.array([ids[i] + [0] * (n - len(ids[i])) for i in idx])
        first = mx.full((len(idx), 1), pre[-1], dtype=target.dtype)
        logits = model(mx.concatenate([first, target[:, :-1]], axis=1), cache=cache)
        logits = logits.astype(mx.float32)
        got = np.array(mx.take_along_axis(logits, target[..., None], axis=-1)[..., 0]
                       - mx.logsumexp(logits, axis=-1))
        for row, i in enumerate(idx):
            out[i] = got[row, :len(ids[i])].sum()  # ignore the padding
    return out, np.array([len(x) for x in ids], np.float32)


def build(lines, ids):
    # How probable each line is with no question. Slow, so keep it on disk.
    if not ids:
        sys.exit("No candidate lines. Run questions.py first.")
    neutral, _ = log_prob(NEUTRAL, [lines[i]["text"] for i in ids])
    INDEX.mkdir(parents=True, exist_ok=True)
    np.save(INDEX / "neutral.npy", neutral)
    (INDEX / "pool.json").write_text(json.dumps({"ids": ids, "frame": FRAME, "model": MODEL}))
    print(f"Scored {len(ids)} candidate lines -> {INDEX.relative_to(ROOT)}", file=sys.stderr)


def load():
    # Score the lines again if the candidate lines, the frame or the model changed.
    lines, ids = pool()
    meta = INDEX / "pool.json"
    if not meta.exists() or json.loads(meta.read_text()) != {"ids": ids, "frame": FRAME, "model": MODEL}:
        build(lines, ids)
    return lines, ids, np.load(INDEX / "neutral.npy")


def fit(question, texts, neutral=None, bold=BOLD):
    # Score of each text as a reply to the question. A larger score is a better reply.
    # neutral: the log_prob of the texts with no question. It is calculated if not given.
    if neutral is None:
        neutral, _ = log_prob(NEUTRAL, texts)
    cond, length = log_prob(PROMPT.format(question=question), texts)
    # Long lines have more tokens. Divide so that they are not always last or first.
    return (cond - bold * neutral) / length ** (1 - min(bold, 1) / 2)


def search(question, index, k=40, bold=BOLD, temp=TEMP, min_words=MIN_WORDS):
    # bold: 0 gives the most natural replies, which are safe and general.
    #       1 gives the lines that this question makes more probable than usual.
    #       Above 1 does not help: the same rare lines win for all questions.
    # temp: 0 gives the same ranking each time. Larger values mix in lines from lower ranks.
    # min_words: ignore the lines with fewer words. This does not score the lines again.
    lines, ids, neutral = index
    if min_words > 1:
        keep = [n for n, i in enumerate(ids) if len(lines[i]["text"].split()) >= min_words]
        if not keep:
            sys.exit(f"No candidate lines with {min_words} or more words.")
        ids, neutral = [ids[n] for n in keep], neutral[keep]
    score = fit(question, [lines[i]["text"] for i in ids], neutral, bold)
    score = (score - score.mean()) / score.std()
    noisy = score + temp * np.random.gumbel(size=len(score)) if temp else score
    out, seen = [], set()
    for n in np.argsort(-noisy):
        text = lines[ids[n]]["text"].lower()
        if text not in seen:
            seen.add(text)  # the same words in two episodes count one time
            out.append(line_search.hit(lines, ids[n], kind="continuation",
                                       score=round(float(score[n]), 2)))
        if len(out) == k:
            break
    return out


if __name__ == "__main__":
    if sys.argv[1:] != ["--build"]:
        sys.exit("Usage: continuation.py --build")
    build(*pool())
