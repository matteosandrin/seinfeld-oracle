#!/usr/bin/env python3
# The mode ask.py --library: Claude reads the library and returns the lines that are the
# funniest replies. No embeddings are used. The library is small enough for one prompt.
# The library is the part of the show that is funny alone, as a reply to a stranger. Claude
# grades all playable lines and passages one time. This takes about 10 minutes.
# Build:  ./run.sh library.py --build   (after search.py --build)
# Try it: ./run.sh library.py "Should I quit my job?"
# A stopped build continues from the replies in data/library/replies.

import difflib
import functools
import hashlib
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import llm
import pipeline
import search as line_search

LIBRARY = Path(__file__).parent / "data" / "library"
SHORTLIST = 12  # lines for the pick step
TIMEOUT = 90  # seconds, for one question
# The grades that the prompt contains. With the "good" lines too, the answers were worse.
GRADES = ("great", "iconic")

BATCH = 160  # texts in one grading request
PARALLEL = 8  # claude requests at the same time
MIN_WORDS, MAX_WORDS = 2, 70  # words in one text
MIN_HEARD = 0.7  # part of the words that must be the same in the text and in the clip
MIN_SAME = 0.85  # how near a famous line must be to a line of the show

SYSTEM = """\
You are the "Seinfeld oracle". A person types something, and you answer with one short clip of one \
line from the show. It can be a question or any other statement: a confession, a complaint, a \
boast, an opinion, a greeting, an insult to you, or only one word. The person hears only that \
clip, with no other part of the scene, and has possibly never seen the show.

Below is your library: all the lines that you can play. Read what the person typed, then find the \
line in the library that gets the biggest laugh as the reply.

How to find it:
- The line must land at once as a direct reply to what the person typed. A question gets an \
answer. Any other statement gets a reaction.
- The best line is usually not about the same subject in the same words. It is a surprise that \
fits perfectly: a line from a different situation that becomes a verdict on this one, a petty \
or brutal reaction, a confession that is much worse, or advice that is much too specific.
- Look at the full library, not only at the lines that share a word with the typed text.
- A line that repeats what the person typed, that needs the scene, or that the person must think \
about to connect is bad. A famous line that does not fit is bad.

Return the numbers of the {count} funniest lines, the best one first.

<library>
{library}
</library>"""

SCHEMA = {
    "type": "object",
    "properties": {"picks": {"type": "array", "items": {"type": "integer"}}},
    "required": ["picks"],
    "additionalProperties": False,
}

GRADE_SYSTEM = """\
You select the clips for a "Seinfeld oracle". A person types something about their own life: a \
question, a confession, a complaint, a boast, an opinion, a greeting, an insult to the oracle, or \
one word. The site plays one short clip of one line from the show as the answer. The person hears \
only that line, with no other part of the scene, and has possibly never seen the show.

You get a numbered list of lines, in random order. Most lines of a sitcom are ordinary talk that \
moves the plot. Find the few that can get a laugh as the reply to a stranger.

"great": the line is funny alone. It has a strong comic voice: a verdict with total confidence, a \
brutal dismissal, an overreaction, a shameless confession, a crazy theory, strangely specific \
advice, petty outrage, or a perfect absurd detail. You can easily think of three different things \
that a person could type to which this line is a hilarious direct reply. About 1 line in 20.
"good": the line is a reply with a clear attitude, and it is funny when it meets the right \
question. About 1 line in 12.

Leave out all other lines:
- Fragments, plot logistics, polite talk, plain agreement, plain questions for information.
- Lines that need a name, an object, or an event from the scene to make sense. A pronoun such as \
"he" or "it" is fine when the typed text can supply its meaning. A name is fine when a stranger \
gets the joke without knowing who that is.
- Lines that are only famous. A famous line is good when it also works as a reply.
- Lines that are funny only because of what happened just before them.

Rows with the same number and a letter (12a, 12b, 12c) are different cuts of one speech. Select \
the cut that is funniest alone, usually only one. Include the build-up if the joke needs it, and \
leave out words before or after the joke that make it weaker. Select two cuts only if they are \
two different jokes.

Return the labels of the great lines and of the good lines. Do not put a label in both lists."""

GRADE_SCHEMA = {
    "type": "object",
    "properties": {"great": {"type": "array", "items": {"type": "string"}},
                   "good": {"type": "array", "items": {"type": "string"}}},
    "required": ["great", "good"],
    "additionalProperties": False,
}

ICONIC_SYSTEM = """\
List the 150 most famous lines of dialogue from "Seinfeld": the lines that fans quote to each \
other. Write each one word for word as the character says it, with no speaker name. Give only the \
quoted words, 2 to 25 words. Include short catchphrases and greetings. Do not repeat a line."""

ICONIC_SCHEMA = {
    "type": "object",
    "properties": {"lines": {"type": "array", "items": {"type": "string"}}},
    "required": ["lines"],
    "additionalProperties": False,
}


# ---------- Answer a question ----------

def load():
    # The library as search hits, with the line before each one.
    path = LIBRARY / "lines.jsonl"
    if not path.exists():
        sys.exit("No library found. Run library.py --build first.")
    lines, _ = line_search.load()
    return [{**line_search.hit(lines, c["entry"]), **{f: c[f] for f in (
        "text", "clip_start", "clip_end", "passage", "grade")}}
            for c in map(json.loads, path.read_text().splitlines()) if c["grade"] in GRADES]


def search(question, hits, k=SHORTLIST):
    # The full library is always the same system prompt, so Claude keeps it in its cache.
    rows = "\n".join(f"{n}. {h['speaker']}: {h['text']}" for n, h in enumerate(hits, 1))
    reply = llm.ask(SYSTEM.format(count=k, library=rows), f"<typed>\n{question}\n</typed>",
                    SCHEMA, effort="low", timeout=TIMEOUT)
    # dict.fromkeys removes the numbers that Claude gave two times.
    found = [hits[n - 1] for n in dict.fromkeys((reply or {}).get("picks", [])) if 1 <= n <= len(hits)]
    if not found:
        sys.exit(f"{llm.name()} found no lines. Try again.")
    return found[:k]


# ---------- Build the library ----------

@functools.cache
def spoken(ep):
    return json.loads((pipeline.DATA / "asr" / f"{ep}.json").read_text())


def heard(c):
    # Compare the text with the words that the speech recognition found in the clip.
    # A low value means that the clip loses words of the line or has other words in it.
    said = [t for w in spoken(c["episode"])
            if c["clip_start"] <= (w["start"] + w["end"]) / 2 <= c["clip_end"]
            for t in pipeline.tokens(w["word"])]
    text = pipeline.tokens(c["text"])
    blocks = difflib.SequenceMatcher(None, text, said, autojunk=False).get_matching_blocks()
    return sum(b.size for b in blocks) / max(len(text), len(said), 1)


def groups():
    # One group for each playable line: the full line first, then its passages.
    lines, _ = line_search.load()
    cuts = {}
    for p in line_search.load_passages()[0]:
        cuts.setdefault(p["entry"], []).append(p)
    out, seen = [], set()
    for i, e in enumerate(lines):
        if not e["playable"]:
            continue
        group = []
        for c in [e, *cuts.get(i, [])]:
            words = line_search.words(c["text"])
            if words in seen or not MIN_WORDS <= len(words.split()) <= MAX_WORDS:
                continue
            seen.add(words)
            group.append({"episode": e["episode"], "line": e["line"], "entry": i,
                          "speaker": e["speaker"], "text": c["text"],
                          "clip_start": c["clip_start"], "clip_end": c["clip_end"],
                          "passage": c is not e})
        if group:
            out.append(group)
    random.Random(0).shuffle(out)  # so that a line is not next to its scene
    return out


def batches(found):
    # Dicts of {label: clip}. The cuts of one line have the same number: 12a, 12b, 12c.
    out, now = [], {}
    for n, group in enumerate(found):
        for k, c in enumerate(group):
            tag = str(n) if len(group) == 1 else f"{n}{chr(97 + k) if k < 26 else f'z{k}'}"
            now[tag] = c
        if len(now) >= BATCH:
            out.append(now)
            now = {}
    return out + ([now] if now else [])


def kept_reply(system, prompt, schema, effort, provider=None):
    # Ask one time and keep the reply on disk. The name is a hash of the full request text.
    # The Claude names have no provider in the hash, so the old replies stay valid.
    provider = provider or llm.provider()
    other = "" if provider == "anthropic" else f"{provider}\n"
    name = hashlib.sha256(f"{other}{system}\n{prompt}".encode()).hexdigest()[:20]
    path = LIBRARY / "replies" / f"{name}.json"
    if path.exists():
        return json.loads(path.read_text())
    label, ask = llm.PROVIDERS[provider]
    for _ in range(4):
        reply = ask(system, prompt, schema, effort=effort, timeout=300)
        if reply is not None:
            path.write_text(json.dumps(reply))
            return reply
    sys.exit(f"{label} gave no usable reply. Run library.py --build again to continue.")


def grade(batch):
    rows = "\n".join(f"{tag}. {c['speaker']}: {c['text']}" for tag, c in batch.items())
    reply = kept_reply(GRADE_SYSTEM, f"<lines>\n{rows}\n</lines>", GRADE_SCHEMA, "low")
    grades = {tag: g for g in ("good", "great") for tag in reply[g] if tag in batch}
    return [{**batch[tag], "grade": g} for tag, g in grades.items()]


def iconic(clips):
    # Claude lists the famous lines. Return the nearest clip of each one.
    # Always use Claude here. The OpenAI model refuses to write a list of real lines.
    reply = kept_reply(ICONIC_SYSTEM, "Write the list.", ICONIC_SCHEMA, "medium", "anthropic")
    clips = [(pipeline.tokens(c["text"]), c) for c in clips]
    out = []
    for quote in reply["lines"]:
        q = pipeline.tokens(quote)
        near = [(difflib.SequenceMatcher(None, q, t, autojunk=False).ratio(), n)
                for n, (t, _) in enumerate(clips)
                if set(q) & set(t) and len(q) * 0.6 <= len(t) <= len(q) * 1.6]
        same, best = max(near, default=(0, 0))
        if same >= MIN_SAME:
            out.append({**clips[best][1], "grade": "iconic"})
    return out


def build():
    found = groups()
    jobs = batches(found)
    (LIBRARY / "replies").mkdir(parents=True, exist_ok=True)
    print(f"{sum(map(len, jobs))} texts in {len(jobs)} batches", flush=True)
    kept = {}
    with ThreadPoolExecutor(PARALLEL) as pool:
        for n, graded in enumerate(pool.map(grade, jobs), 1):
            kept |= {(c["entry"], c["text"]): c for c in graded}
            if n % 50 == 0:
                print(f"{n}/{len(jobs)} batches, {len(kept)} lines kept", flush=True)
    # A famous line is in the library even if it is not funny to a stranger.
    for c in iconic([c for group in found for c in group]):
        if kept.get((c["entry"], c["text"]), c)["grade"] != "great":
            kept[c["entry"], c["text"]] = c
    clips = sorted((c for c in kept.values() if heard(c) >= MIN_HEARD),
                   key=lambda c: (c["entry"], c["clip_start"]))
    with (LIBRARY / "lines.jsonl").open("w") as f:
        for c in clips:
            f.write(json.dumps(c) + "\n")
    count = {g: sum(c["grade"] == g for c in clips) for g in (*GRADES, "good")}
    print(f"{count} -> {(LIBRARY / 'lines.jsonl').relative_to(LIBRARY.parent.parent)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit('Usage: library.py --build | library.py "question"')
    if sys.argv[1] == "--build":
        build()
    else:
        for h in search(sys.argv[1], load()):
            print(f"{h['speaker']}: {h['text']}  ({h['grade']}, {h['episode']} line {h['line']})")
