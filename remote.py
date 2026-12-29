#!/usr/bin/env python3
# Add episodes from the shared drive and do not copy the videos.
# Usage: .venv/bin/python remote.py [episode ...]
# With no arguments, it does all episodes on the drive that have no lines yet.
# The computer with the drive extracts the audio (about 30 MB) and sends it through ssh.
# This computer does the rest. Stop it with Ctrl+C at any time: it then indexes the finished
# episodes. Start it again to continue.

import os
import shlex
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pipeline
import search

# ssh name of the computer with the drive. Empty: read the drive on this computer.
HOST = os.environ.get("SEINFELD_HOST", "mini")
FFMPEG = "/usr/local/bin/ffmpeg" if HOST else "ffmpeg"
AUDIO = pipeline.DATA / "audio"
AHEAD = 5  # audio files to keep ready for the speech recognition


def ssh(args, **kw):
    if not HOST:
        return subprocess.run(args, check=True, **kw)
    cmd = " ".join(shlex.quote(str(a)) for a in args)
    return subprocess.run(["ssh", "-o", "BatchMode=yes", HOST, cmd], check=True, **kw)


def fetch(video):
    pipeline.script_urls(pipeline.episode_info(video)[1])  # stop here if there is no script
    # The same audio format that pipeline.py and Whisper use: 16 kHz, mono.
    out = AUDIO / f"{video.stem}.flac"
    if not out.exists():
        part = out.with_suffix(".part")
        with part.open("wb") as f:
            ssh([FFMPEG, "-nostdin", "-v", "error", "-i", video, "-map", "0:a:0", "-ac", "1",
                 "-ar", "16000", "-sample_fmt", "s16", "-f", "flac", "-"], stdout=f)
        part.rename(out)
    return out


if __name__ == "__main__":
    # SHARE has the same path on HOST and on this computer.
    found = ssh(["find", pipeline.SHARE, "-name", "*.mkv"], capture_output=True, text=True).stdout
    videos = {pipeline.episode_info(v)[0]: v for v in map(Path, sorted(found.splitlines()))}
    # Files in episodes/ replace the files on the drive, the same as in find_video.
    if not HOST:
        videos |= {pipeline.episode_info(v)[0]: v for v in pipeline.VIDEOS.glob("*.mkv")}
    todo = sys.argv[1:] or [ep for ep in videos if not (search.LINES / f"{ep}.jsonl").exists()]
    AUDIO.mkdir(parents=True, exist_ok=True)
    failed = []
    with ThreadPoolExecutor(1) as pool:
        jobs = {}
        for n, ep in enumerate(todo):
            for e in todo[n:n + AHEAD]:
                if e not in jobs:
                    jobs[e] = pool.submit(lambda e=e: fetch(videos[e]))
            print(f"[{n + 1}/{len(todo)}] ", end="", flush=True)
            try:
                audio = jobs[ep].result()
                pipeline.process(audio)
                audio.unlink()  # the words and the loudness are in the cache
            except KeyboardInterrupt:
                print("\nstopped. Run remote.py again to continue.", flush=True)
                pool.shutdown(wait=False, cancel_futures=True)
                break
            except (Exception, SystemExit) as e:
                # One bad episode must not stop the others.
                print(f"FAILED {ep}: {type(e).__name__}: {e}", flush=True)
                failed.append(ep)
    search.build()
    if failed:
        sys.exit(f"{len(failed)} episodes failed: {' '.join(failed)}")
