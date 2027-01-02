# Time each caption from the words in the cut, including cuts inside a line.
import difflib
import json
import re
from functools import lru_cache

import library
import pipeline
from search import SENTENCE_END

COLUMNS = 30
PAUSE = 0.55


@lru_cache(maxsize=8)
def script(ep):
    path = pipeline.DATA / "lines" / f"{ep}.jsonl"
    return {row["line"]: row for row in map(json.loads, path.read_text().splitlines())}


def align(words, line):
    # Keep the spoken words and their times. Use the script to fix close spelling matches.
    def key(text):
        return "".join(pipeline.tokens(text))

    written = line["text"].split()
    heard = [key(w["word"]) for w in words]
    expected = [key(w) for w in written]
    matcher = difflib.SequenceMatcher(None, heard, expected, autojunk=False)
    for op, a, b, i, j in matcher.get_opcodes():
        if op == "equal":
            for w, token in zip(words[a:b], written[i:j]):
                if SENTENCE_END.search(token + " ") and not SENTENCE_END.search(w["word"] + " "):
                    yield {**w, "word": token}
                else:
                    yield w
        elif (op == "replace" and j - i == 1 and b - a <= 2
              and difflib.SequenceMatcher(None, "".join(heard[a:b]), expected[i]).ratio() >= 0.9):
            yield {"word": written[i], "start": words[a]["start"], "end": words[b - 1]["end"]}
        else:
            yield from words[a:b]


def rows(words):
    text = " ".join(w["word"] for w in words)
    if len(text) <= COLUMNS:
        return [text]
    # Balance the rows. Prefer a break after punctuation.
    options = []
    for i, ch in enumerate(text):
        if ch == " " and max(i, len(text) - i - 1) <= COLUMNS:
            cost = abs(2 * i + 1 - len(text)) - 10 * (text[i - 1] in ",:;")
            options.append((cost, i))
    if options:
        _, i = min(options)
        return [text[:i], text[i + 1:]]


def phrases(words):
    # Split long sentences near the middle, at a clause or a pause if possible.
    if len(words) == 1:
        yield words, [words[0]["word"]]
        return
    lines = rows(words)
    pauses = [i for i in range(3, len(words) - 2)
              if words[i - 1]["word"].endswith((",", ";", ":"))
              and words[i]["start"] - words[i - 1]["end"] >= 0.16]
    if lines and not pauses and words[-1]["end"] - words[0]["start"] <= 4:
        yield words, lines
        return

    def cost(i):
        left, right = words[i - 1], words[i]
        pause = right["start"] - left["end"]
        clause = left["word"].endswith((",", ";", ":")) or right["word"].lower() in (
            "and", "but", "or", "because", "that", "when", "if", "so")
        return abs(i / len(words) - 0.5) - pause - 0.24 * clause

    split = min(pauses or range(1, len(words)), key=cost)
    yield from phrases(words[:split])
    yield from phrases(words[split:])


def beats(words):
    start = 0
    for i, (left, right) in enumerate(zip(words, words[1:]), 1):
        if (right["start"] - left["end"] >= PAUSE
                or SENTENCE_END.search(left["word"] + " ")):
            yield from phrases(words[start:i])
            start = i
    if start < len(words):
        yield from phrases(words[start:])


def for_clip(clip):
    ep = clip["episode"]
    if not re.fullmatch(r"S[0-9]{2}E[0-9]{2}", ep):
        return []
    try:
        transcript = library.spoken(ep)
    except (OSError, ValueError):
        return []
    start, end = clip["clip_start"], clip["clip_end"]
    try:
        line = script(ep).get(clip.get("line"))
    except (OSError, ValueError):
        line = None
    words = [w for w in transcript if start < (w["start"] + w["end"]) / 2 < end]
    if line:
        if line.get("coverage") == 1:
            words = [w for w in words if w["end"] > line["start"] and w["start"] < line["end"]]
        words = list(align(words, line))
    cues = []
    for group, lines in beats(words):
        onset = max(start, group[0]["start"])
        # A cut can include the first fraction of a word from the next line.
        if cues and end - onset < 0.32 and not SENTENCE_END.search(group[-1]["word"] + " "):
            break
        # Hold short replies through a little of the laughter. Never cover the next beat.
        stop = min(end, max(onset + 0.85, group[-1]["end"] + 0.38))
        at = round(onset - start, 2)
        if cues and at - cues[-1]["end"] < 0.2:
            cues[-1]["end"] = at
        cues.append({"start": at, "end": round(stop - start, 2), "lines": lines})
    return [cue for cue in cues if cue["end"] > cue["start"]]
