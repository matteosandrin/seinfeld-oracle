#!/bin/sh
# Run a script of this project on Linux (meerkat) or macOS.
# Usage: ./run.sh ask.py "Should I quit my job?"
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/.venv/bin:$HOME/.local/bin:$PATH"  # ffmpeg, claude and codex
# macOS uses the defaults in the Python files.
if [ "$(uname)" = Linux ]; then
    export HF_HOME="$PWD/data/huggingface"
    export SEINFELD_SHARE="/mnt/mini/Storage/Video/TV/Seinfeld (1989) Season 1-9 (1080p x265 10bit AAC 2.0)"
    export SEINFELD_HOST=""  # the drive is mounted here
    export PORT="${PORT:-8010}"  # a different server uses port 8000
fi
exec .venv/bin/python -u "$@"
