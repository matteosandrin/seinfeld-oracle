#!/usr/bin/env python3
# Cut one video clip for each given line of an episode.
# Usage: .venv/bin/python cut_clips.py S07E12 78 153
# Output: data/clips/<episode>_<line>.mp4

import json
import subprocess
import sys
from pathlib import Path

import pipeline

ROOT = Path(__file__).parent
FADE = 0.06  # seconds of audio fade-out at the clip end

# Visual gags that work without dialogue. Each sheet holds 20 frames in reading order.
PREVIEWS = {
    "S08E04": 158.5,   # The little kicks
    "S08E08": 312.9,   # The red light
    "S05E14": 1257.4,  # The golf ball
    "S05E02": 817.4,   # The puffy shirt
    "S06E16": 944.1,   # The toupee
    "S08E11": 607.3,   # Little Jerry
    "S07E06": 245.7,   # No soup
    "S06E21": 484.9,   # Fusilli Jerry
}


def preview_path(ep):
    return ROOT / "data" / "clips" / f"preview_{ep}_{PREVIEWS[ep]}.jpg"


def prepare_previews():
    for ep, start in PREVIEWS.items():
        out = preview_path(ep)
        if out.is_file():
            continue
        try:
            video = pipeline.find_video(ep)
            out.parent.mkdir(parents=True, exist_ok=True)
            temp = out.with_suffix(".tmp.jpg")
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-threads", "2", "-ss", str(start),
                 "-i", str(video), "-an", "-vf", "fps=8,scale=-2:240,crop=320:240,tile=5x4",
                 "-frames:v", "1", "-q:v", "5", str(temp)], check=True)
            temp.replace(out)
        except (OSError, subprocess.CalledProcessError, SystemExit) as e:
            print(f"Skipped preview for {ep}: {e}", file=sys.__stderr__)


def cut(video, start, end, out):
    # -ss before -i with a re-encode gives a frame-accurate cut.
    out.parent.mkdir(parents=True, exist_ok=True)
    fade = min(FADE, (end - start) / 2)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.2f}", "-i", str(video),
         "-t", f"{end - start:.2f}", "-map", "0:v:0", "-map", "0:a:0",
         "-vf", "scale=-2:480", "-af", f"afade=t=out:st={end - start - fade:.3f}:d={fade:.3f}",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", str(out)],
        check=True)


def cut_line(rec):
    # rec has episode, line, clip_start and clip_end. Return the clip path.
    # The clip of a passage has its times in the name, so it does not replace the full line.
    video = pipeline.find_video(rec["episode"])
    part = f"_{rec['clip_start']:.2f}-{rec['clip_end']:.2f}" if rec.get("passage") else ""
    out = ROOT / "data" / "clips" / f"{rec['episode']}_{rec['line']:03d}{part}.mp4"
    cut(video, rec["clip_start"], rec["clip_end"], out)
    return out


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit("Usage: cut_clips.py <episode> <line> [line ...]")
    ep = sys.argv[1]
    lines = [json.loads(x) for x in (ROOT / "data" / "lines" / f"{ep}.jsonl").read_text().splitlines()]
    for n in map(int, sys.argv[2:]):
        rec = lines[n]
        if rec["clip_start"] is None:
            print(f"{ep} line {n}: no timing, skipped")
            continue
        out = cut_line(rec)
        print(f"{out.relative_to(ROOT)}  {rec['clip_start']}-{rec['clip_end']}  "
              f"{rec['speaker']}: {rec['text']}")
