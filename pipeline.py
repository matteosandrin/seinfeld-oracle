#!/usr/bin/env python3
# Make timed dialogue lines with speaker names for each episode video.
# Usage: .venv/bin/python pipeline.py [video ...]
# With no arguments, it uses all .mkv files in episodes/.
# Output: data/lines/<episode>.jsonl, one JSON object for each line.

import difflib
import html
import json
import os
import re
import subprocess
import sys
import urllib.request
from collections import Counter
from pathlib import Path

import numpy as np

SITE = "https://www.seinfeldscripts.com/"
MODEL = "mlx-community/whisper-large-v3-turbo"
DATA = Path(__file__).parent / "data"
VIDEOS = Path(__file__).parent / "episodes"
# All episodes, on the shared drive. Slow to read, so remote.py gets only the audio.
# Set SEINFELD_SHARE if the drive has a different path on this computer.
SHARE = Path(os.environ.get(
    "SEINFELD_SHARE",
    "/Volumes/Storage/Video/TV/Seinfeld (1989) Season 1-9 (1080p x265 10bit AAC 2.0)"))
MAX_PAUSE = 1.0  # seconds
# Clip room before and after a line, and the gap kept to adjacent speech.
LEAD, TAIL, GUARD = 0.25, 1.5, 0.05  # seconds
# Whisper word ends are early. When the next speech starts less than NEAR after the line,
# the clip ends at the quietest point from MIN_TAIL after the line to SNAP after it starts.
MIN_TAIL, SNAP, NEAR = 0.1, 0.3, 0.3  # seconds
MIN_LINES = 50  # a script with fewer lines has a different page layout
FRAME = 0.01  # seconds for each loudness value

# Labels that look like a speaker but are script header fields.
HEADER = re.compile(r"(?i)\b(by|date|pc|cast|stars|regulars|episode|scene|note)\b")
SPEAKER = re.compile(r"^([A-Z][\w .'#&-]{0,28}?)\s*(?:\([^)]*\)\s*)?:\s*(.*)$")
DIRECTION = re.compile(r"\([^)]*\)|\[[^\]]*\]")


# ---------- Episode and script ----------

def episode_info(video):
    # File name format: "Seinfeld - S04E10 - The Virgin (1080p ...).mkv"
    # Also "S03E17-E18 - The Boyfriend (1080p ...)" and "S04E01 - The Trip (1) (1080p ...)".
    m = re.search(r"S(\d+)E(\d+)(?:-E\d+)?\s*-\s*(.+?)\s*(?:\((\d)\)|\(|$)", video.stem)
    if not m:
        sys.exit(f"Cannot read episode id and title from: {video.name}")
    title = f"{m[3]} part {m[4]}" if m[4] else m[3]
    return f"S{int(m[1]):02d}E{int(m[2]):02d}", title


def find_video(ep):
    # The local video file, or the file on the shared drive.
    for path in [*VIDEOS.glob("*.mkv"), *SHARE.glob("Season */*.mkv")]:
        if episode_info(path)[0] == ep:
            return path
    sys.exit(f"No video file found for {ep}. Is the shared drive connected?")


def fetch(url, cache):
    if not cache.exists():
        cache.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (script-fetch)"})
        with urllib.request.urlopen(req, timeout=30) as r:
            cache.write_bytes(r.read())
    return cache.read_text(encoding="utf-8", errors="replace")


def key(title):
    return re.sub(r"[^a-z0-9]", "", title.lower())


def script_urls(title):
    # The site index has one link for each episode title. A double episode has two.
    index = fetch(SITE + "seinfeld-scripts.html", DATA / "scripts" / "index.html")
    links = {key(html.unescape(t)): href for t, href in
             re.findall(r'data-title="([^"]+)"><a href="([^"]+)"', index)}
    for names in ([title], [f"{title} part 1", f"{title} part 2"], title.split("&")):
        if all(key(n) in links for n in names):
            return [SITE + links[key(n)] for n in names]
    near = difflib.get_close_matches(key(title), links, n=3)
    sys.exit(f"No script found for title '{title}'. Nearest: {near}")


def continues(text, raw):
    # True if the paragraph "raw" is the remaining part of the speech "text".
    # The speech stops in the middle of a sentence, or raw starts in lower case.
    text = DIRECTION.sub(" ", text).rstrip()
    raw = DIRECTION.sub(" ", raw).lstrip()
    if not tokens(raw):
        return False
    # A single letter such as "k" is a speaker label with no colon.
    first = raw.split()[0]
    lower = first[0].islower() and (len(first) > 1 or first in "ai")
    return bool(re.search(r"[\w,;]'?$", text)) or lower


def add_colons(body):
    # Some pages have no colon after the speaker name. The name is alone in a paragraph, or
    # it is the first word of the speech. Return the text in the usual "Name: speech" format.
    paras = [" ".join(p.split()) for p in re.split(r"\n[ \t]*\n", body)]
    paras = [p for p in (DIRECTION.sub(" ", p).strip() for p in paras) if p]
    alone, first, before_capital = Counter(), Counter(), Counter()
    for p in paras:
        if re.fullmatch(r"[A-Z][\w.'#&-]*( [A-Z#&\d][\w.'#&-]*){0,2}", p) and p[-1] not in ".'":
            alone[p.upper()] += 1
        m = re.match(r"([A-Z][A-Za-z]+(?: #\d)?) +(\S)", p)
        if m:
            first[m[1]] += 1
            before_capital[m[1]] += not m[2].islower()
    alone = {n for n, c in alone.items() if c >= 2}
    first = {n for n, c in first.items() if c >= 3 and before_capital[n] >= 0.8 * c}
    split = sum(p.upper() in alone for p in paras) > len(paras) / 5  # names are alone

    out = []
    for p in paras:
        m = re.match(r"([A-Z][A-Za-z]+(?: #\d)?) +(.*)", p)
        if split and p.upper() in alone:
            out.append(f"{p}:")
        elif p.isupper() and len(p.split()) > 2:
            continue  # a stage direction
        elif not split and m and m[1] in first:
            out.append(f"{m[1]}: {m[2]}")
        elif split and out:
            out[-1] += " " + p
    return "\n\n".join(out)


def parse_script(page):
    # Return [{speaker, text}]. Text has no stage directions.
    m = re.search(r'InstanceBeginEditable name="main_content"\s*-->(.*?)<!--\s*InstanceEndEditable',
                  page, re.S)
    if not m:
        sys.exit("Script page layout not recognized")
    body = re.sub(r"(?is)<(script|style|table)\b.*?</\1>|<!--.*?-->", " ", m[1])
    # Source newlines are only wrapping, but not in <pre>. <br> and <p> are the real breaks.
    body = re.sub(r"(?is)<pre\b.*?</pre>", lambda m: re.sub(r"\r?\n", "<br>", m[0]), body)
    body = re.sub(r"\s+", " ", body)
    body = re.sub(r"(?i)<br\s*/?>", "\n", body)
    body = re.sub(r"(?i)</?p\b[^>]*>", "\n\n", body)
    body = html.unescape(re.sub(r"<[^>]+>", "", body)).replace("\xa0", " ")

    lines = parse_body(body)
    if len(lines) < MIN_LINES:
        lines = max(lines, parse_body(add_colons(body)), key=len)
    return lines


def drop_copies(lines):
    # Some pages have the full script two or more times. Keep the first copy.
    for n in range(MIN_LINES, len(lines) // 2 + 1):
        if lines[n:n + MIN_LINES] == lines[:MIN_LINES]:
            return lines[:n]
    return lines


def parse_body(body):
    lines = []
    prev = None  # The speech that the next paragraph can continue.
    for block in re.split(r"\n[ \t]*\n", body):
        raws = [r.strip() for r in block.split("\n") if r.strip()]
        current = None
        for n, raw in enumerate(raws):
            m = SPEAKER.match(raw)
            if m and len(m[1].split()) <= 3 and not HEADER.search(m[1]):
                name = m[1].strip()
                current = {"speaker": name.title() if name.isupper() else name, "text": m[2]}
                lines.append(current)
            elif current:
                # A wrapped line continues the same speech.
                current["text"] += " " + raw
            elif n == 0 and prev and continues(prev["text"], raw):
                # Some pages have a paragraph break in the middle of a speech.
                current = prev
                current["text"] += " " + raw
        if raws:
            prev = current
    for line in lines:
        line["text"] = re.sub(r"\s+", " ", DIRECTION.sub(" ", line["text"])).strip()
    return [line for line in lines if tokens(line["text"])]


# ---------- Speech recognition ----------

def transcribe(video, cache):
    # Return [{word, start, end}] for all spoken words. Slow, so cache it.
    if cache.exists():
        return json.loads(cache.read_text())
    import mlx_whisper
    result = mlx_whisper.transcribe(
        str(video), path_or_hf_repo=MODEL, language="en",
        word_timestamps=True, condition_on_previous_text=False)
    words = [{"word": w["word"].strip(), "start": round(float(w["start"]), 2),
              "end": round(float(w["end"]), 2)}
             for seg in result["segments"] for w in seg.get("words", [])]
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(words))
    return words


def loudness(video, cache):
    # Return the RMS level of the audio for each FRAME. Cache it.
    if cache.exists():
        return np.load(cache)
    rate = 16000
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(video), "-map", "0:a:0", "-ac", "1",
         "-ar", str(rate), "-f", "s16le", "-"], capture_output=True, check=True).stdout
    hop = int(rate * FRAME)
    a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    n = len(a) // hop
    rms = np.sqrt((a[:n * hop].reshape(n, hop) ** 2).mean(axis=1))
    cache.parent.mkdir(parents=True, exist_ok=True)
    np.save(cache, rms)
    return rms


def quietest(rms, lo, hi):
    # Time of the quietest frame from lo to hi. On a tie, the earliest frame.
    a, b = int(round(lo / FRAME)), int(round(hi / FRAME))
    if b <= a or a >= len(rms):
        return lo
    return (a + int(np.argmin(rms[a:b + 1]))) * FRAME


# ---------- Alignment ----------

def tokens(text):
    text = text.lower().replace("’", "'")
    text = re.sub(r"in'(?![a-z])", "ing", text)  # doin' -> doing
    return [w.replace("'", "") for w in re.findall(r"[a-z0-9']+", text) if w.strip("'")]


def align(lines, words, rms):
    # Flat token lists. owner/widx point back to the line and the ASR word.
    a, owner = [], []
    for i, line in enumerate(lines):
        t = tokens(line["text"])
        a += t
        owner += [i] * len(t)
    b, widx = [], []
    for j, w in enumerate(words):
        t = tokens(w["word"])
        b += t
        widx += [j] * len(t)

    # match: script token index -> ASR token index. Order is kept.
    match = {}
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            match[blk.a + k] = blk.b + k
    anchors = sorted(match)
    rank = {k: n for n, k in enumerate(anchors)}

    def reach(j, step, count, stop):
        # Move from ASR token j by a maximum of count tokens.
        # Stop before the token "stop" and at a long pause.
        while count and j + step != stop:
            w0, w1 = sorted((widx[j], widx[j + step]))
            if words[w1]["start"] - words[w0]["end"] > MAX_PAUSE:
                break
            j, count = j + step, count - 1
        return j

    out, floor, s = [], -1, 0
    for i, line in enumerate(lines):
        e = s + owner.count(i)
        hits = [k for k in range(s, e) if k in match]
        rec = {"line": i, "speaker": line["speaker"], "text": line["text"],
               "start": None, "end": None, "clip_start": None, "clip_end": None,
               "coverage": round(len(hits) / (e - s), 2)}
        if hits:
            first, last = hits[0], hits[-1]
            n = rank[last]
            nxt = match[anchors[n + 1]] if n + 1 < len(anchors) else len(b)
            # Unmatched edge words take the adjacent ASR words.
            # They must not go into the adjacent lines.
            j0 = reach(match[first], -1, first - s, floor)
            j1 = reach(match[last], +1, e - 1 - last, nxt)
            rec["start"] = words[widx[j0]]["start"]
            rec["end"] = words[widx[j1]]["end"]
            # The clip must not include the adjacent spoken words,
            # also when those words are not in the script.
            w0, w1 = widx[j0], widx[j1]
            before = words[w0 - 1]["end"] + GUARD if w0 else 0.0
            after = words[w1 + 1]["start"] - GUARD if w1 + 1 < len(words) else rec["end"] + TAIL
            rec["clip_start"] = round(min(rec["start"], max(rec["start"] - LEAD, before)), 2)
            if after - rec["end"] >= NEAR:
                rec["clip_end"] = round(min(rec["end"] + TAIL, after), 2)
            else:
                # The next speech is near. Its words can also overlap this line.
                nxt_w = words[w1 + 1]
                hi = min(nxt_w["start"] + SNAP, nxt_w["end"], rec["end"] + TAIL)
                # Do not go before the old end: a soft "s" can look like a pause.
                lo = max(rec["end"] + MIN_TAIL, after)
                rec["clip_end"] = round(quietest(rms, lo, max(lo, hi)), 2)
            floor = j1
        out.append(rec)
        s = e
    stats = {"script_words": len(a), "asr_words": len(b), "matched_words": len(match)}
    return out, stats


# ---------- Main ----------

def process(video):
    ep, title = episode_info(video)
    lines = []
    for n, url in enumerate(script_urls(title)):
        page = fetch(url, DATA / "scripts" / (f"{ep}_{n + 1}.html" if n else f"{ep}.html"))
        lines += parse_script(page)
    lines = drop_copies(lines)
    if not lines:
        sys.exit(f"No lines found in the script of {ep}")
    words = transcribe(video, DATA / "asr" / f"{ep}.json")
    rms = loudness(video, DATA / "loudness" / f"{ep}.npy")
    timed, stats = align(lines, words, rms)

    out = DATA / "lines" / f"{ep}.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w") as f:
        for rec in timed:
            f.write(json.dumps({"episode": ep, **rec}) + "\n")

    good = sum(1 for r in timed if r["start"] is not None and r["coverage"] >= 0.5)
    print(f"{ep} {title}: {len(timed)} lines, {good} timed with coverage >= 0.5 "
          f"({good / len(timed):.0%}), script words matched "
          f"{stats['matched_words'] / stats['script_words']:.0%} -> {out.relative_to(DATA.parent)}")


if __name__ == "__main__":
    videos = [Path(p) for p in sys.argv[1:]] or sorted(VIDEOS.glob("*.mkv"))
    if not videos:
        sys.exit("No video files found")
    for v in videos:
        process(v)
