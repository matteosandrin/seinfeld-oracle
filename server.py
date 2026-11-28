#!/usr/bin/env python3
# Small web UI to try the search modes and see the clips.
# Usage: .venv/bin/python server.py, then open http://localhost:8000
# One request at a time. The indexes and models stay in memory.

import contextlib
import io
import json
import sys
import time
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

import ask as cli
import continuation
import cut_clips

ROOT = Path(__file__).parent
PORT = 8000
DEFAULT_FRAME = continuation.FRAME


class Stream(io.TextIOBase):
    # Send each stderr line to the page when it is written. Also keep it in the terminal.
    def __init__(self, send):
        self.send, self.buf = send, ""

    def write(self, s):
        sys.__stderr__.write(s)
        self.buf += s
        *lines, self.buf = self.buf.split("\n")
        for line in lines:
            self.send({"log": line})
        return len(s)


def ask(req, send):
    # An empty field uses the default, the same as ask.py without the flag.
    num = lambda n, t: t(req[n]) if req.get(n) not in (None, "") else None
    lm = req.get("mode") == "lm"
    hits, answers = cli.answer(
        req["question"], req.get("mode", "line"), num("k", int),
        num("bold", float), num("temp", float), num("min_words", int),
        # Go back to the default frame when the field is empty.
        (req.get("frame") or DEFAULT_FRAME) if lm else None, req.get("pick", True))
    send({"hits": hits, "picks": [hits.index(a) for a in answers]})


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def do_GET(self):
        # Serve only the page and the clips.
        if self.path == "/":
            self.path = "/ui.html"
        if self.path != "/ui.html" and not self.path.startswith("/data/clips/"):
            return self.send_error(404)
        super().do_GET()

    def do_POST(self):
        # Reply with one JSON object on each line. /ask sends its log lines first.
        if self.path not in ("/ask", "/clip"):
            return self.send_error(404)
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()

        def send(obj):
            self.wfile.write(json.dumps(obj).encode() + b"\n")
            self.wfile.flush()

        try:
            if self.path == "/ask":
                with contextlib.redirect_stderr(Stream(send)):
                    ask(req, send)
            else:
                out = cut_clips.cut_line(req)
                send({"url": f"/{out.relative_to(ROOT)}?t={time.time():.0f}"})
        except (Exception, SystemExit) as e:
            # SystemExit: the modules use sys.exit for setup faults.
            send({"error": f"{type(e).__name__}: {e}"})


if __name__ == "__main__":
    print(f"http://localhost:{PORT}")
    HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
