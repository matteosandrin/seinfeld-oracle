#!/usr/bin/env python3
# Small web UI to try the search modes and see the clips.
# The supported modes are "library" and "answers". The others are deprecated.
# Usage: .venv/bin/python server.py, then open http://localhost:8000 (or the port in PORT)
# Serve assets in parallel. Run one POST at a time with the shared indexes and models.
# The server restarts when a .py file changes. Then the models load again.

import contextlib
import gzip
import io
import json
import os
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock, Thread, current_thread

import ask as cli
import captions
import continuation
import cut_clips
import search
import votes

ROOT = Path(__file__).parent
PORT = int(os.environ.get("PORT", 8000))
DEFAULT_FRAME = continuation.FRAME
PAGES = {"/": "/web/index.html", "/debug": "/ui.html",
         "/search": "/search.html", "/vote": "/vote.html"}


class Stream(io.TextIOBase):
    # Send each stderr line to the page when it is written. Also keep it in the terminal.
    def __init__(self, send):
        self.send, self.buf = send, ""
        self.owner = current_thread()

    def write(self, s):
        sys.__stderr__.write(s)
        # Do not send logs from other requests to the /ask client.
        if current_thread() is not self.owner:
            return len(s)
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
        req["question"], req.get("mode", cli.DEFAULT_MODE), num("k", int),
        num("bold", float), num("temp", float), num("min_words", int),
        # Go back to the default frame when the field is empty.
        (req.get("frame") or DEFAULT_FRAME) if lm else None, req.get("pick", True),
        req.get("rerank", False), num("blend", float), num("pool", int),
        req.get("only_library", True), req.get("provider"))
    send({"hits": hits, "picks": [hits.index(a) for a in answers]})


def find(req, send):
    # Search the lines for the /search page.
    index = cli.load("line", search.load)
    if req["mode"] == "literal":
        hits, total = search.keyword(req["text"], index, req["k"])
        send({"hits": hits, "total": total})
    else:
        send({"hits": search.nearest(req["text"], index, req["k"])})


class Handler(SimpleHTTPRequestHandler):
    post_lock = Lock()
    timeout = 3  # seconds

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def do_GET(self):
        # Serve only the pages, web assets and clips.
        # The query string is for the page only. The server ignores it.
        path = self.path.split("?")[0]
        if path == "/previews":
            files = map(cut_clips.preview_path, cut_clips.PREVIEWS)
            urls = [f"/data/clips/{p.name}" for p in files if p.is_file()]
            body = json.dumps(urls).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        self.path = PAGES.get(path, path)
        # Check the real path, because "/data/clips/../votes.jsonl" is not a clip.
        file = Path(self.translate_path(self.path)).resolve()
        public = (ROOT / "web", ROOT / "data" / "clips")
        if self.path not in PAGES.values() and not any(p in file.parents for p in public):
            return self.send_error(404)
        if not file.is_file():
            return self.send_error(404)
        if file.suffix == ".js":
            return self.javascript(file)
        super().do_GET()

    def javascript(self, file):
        modified = self.date_time_string(file.stat().st_mtime)
        if self.headers.get("If-Modified-Since") == modified:
            self.send_response(304)
            self.send_header("Vary", "Accept-Encoding")
            self.end_headers()
            return
        body = file.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Last-Modified", modified)
        if "gzip" in (s.strip() for s in self.headers.get("Accept-Encoding", "").split(",")):
            body = gzip.compress(body, compresslevel=4, mtime=0)
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        # Reply with one JSON object on each line. /ask sends its log lines first.
        if self.path not in ("/ask", "/clip", "/captions", "/search", "/pair", "/vote"):
            return self.send_error(404)
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with self.post_lock:
            self.reply(req)

    def reply(self, req):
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
            elif self.path == "/search":
                find(req, send)
            elif self.path == "/pair":
                send(votes.next_pair(req))
            elif self.path == "/vote":
                send(votes.vote(req))
            elif self.path == "/captions":
                send({"captions": captions.for_clip(req)})
            else:
                out = cut_clips.cut_line(req)
                send({"url": f"/{out.relative_to(ROOT)}?t={time.time():.0f}",
                      "captions": captions.for_clip(req)})
        except (Exception, SystemExit) as e:
            # SystemExit: the modules use sys.exit for setup faults.
            send({"error": f"{type(e).__name__}: {e}"})


def mtimes():
    return {p: p.stat().st_mtime_ns for p in ROOT.glob("*.py")}


class ReloadServer(ThreadingHTTPServer):
    daemon_threads = False
    seen = mtimes()

    def service_actions(self):
        try:
            now = mtimes()
            if now == self.seen:
                return
            self.seen = now
            for p in now:
                compile(p.read_bytes(), str(p), "exec")
        except (OSError, SyntaxError) as e:
            # Keep the old code until the next good save.
            print(f"no reload: {e}", file=sys.stderr)
            return
        print("source changed, restarting", file=sys.stderr)
        self.server_close()  # Wait for active requests before restart.
        sys.stdout.flush()
        os.execv(sys.executable, [sys.executable, *sys.argv])


if __name__ == "__main__":
    server = ReloadServer(("0.0.0.0", PORT), Handler)
    print(f"http://localhost:{PORT}")
    # Keep preview generation off the request path.
    Thread(target=cut_clips.prepare_previews, daemon=True).start()
    server.serve_forever()
