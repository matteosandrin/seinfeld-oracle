import gzip
import json
import sys
import unittest
from http.client import HTTPConnection
from threading import Event, Thread
from unittest.mock import patch

import server


class ServerTests(unittest.TestCase):
    def setUp(self):
        http = server.ReloadServer(("127.0.0.1", 0), server.Handler)
        http.service_actions = lambda: None  # Do not restart the test process on file changes.
        self.addCleanup(http.server_close)
        self.address = http.server_address
        Thread(target=http.serve_forever, args=(0.01,), daemon=True).start()
        self.addCleanup(http.shutdown)

    def request(self, path, headers=None, body=None):
        client = HTTPConnection(*self.address, timeout=2)
        self.addCleanup(client.close)
        client.request("POST" if body else "GET", path, body, headers or {})
        response = client.getresponse()
        self.addCleanup(response.close)
        return response

    def test_assets_during_ask(self):
        started, finish = Event(), Event()

        def ask(req, send):
            print("thinking", file=sys.stderr)
            started.set()
            finish.wait(5)
            send({"hits": []})

        with patch.object(server, "ask", ask):
            answer = self.request("/ask", body="{}")
            try:
                self.assertTrue(started.wait(2))
                page = self.request("/")
                self.assertEqual(page.status, 200)
                self.assertIn(b"/web/main.js", page.read())
            finally:
                finish.set()
            self.assertEqual([json.loads(line) for line in answer], [{"log": "thinking"}, {"hits": []}])

    def test_javascript_compression_and_cache(self):
        path = "/web/vendor/three.module.min.js"
        raw = self.request(path).read()
        headers = {"Accept-Encoding": "gzip, deflate, br"}
        response = self.request(path, headers)
        self.assertEqual(response.getheader("Content-Encoding"), "gzip")
        self.assertEqual(response.getheader("Vary"), "Accept-Encoding")
        self.assertEqual(gzip.decompress(response.read()), raw)
        headers["If-Modified-Since"] = response.getheader("Last-Modified")
        self.assertEqual(self.request(path, headers).status, 304)
