# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Sulci Labs Inc.
"""
A stand-in model provider for tests: answers POST /v1/chat/completions with a canned, normally finished reply (as a
stream when the request asks for one) and counts the calls it got (GET /count). Standard library only; no key, no network.

    python tools/stub_upstream.py 9911
"""
from __future__ import annotations

import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LATE_CLOSE = 0.5
_count = 0
_lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # quiet
        pass

    def _send(self, code: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _stream(self, model: str, pieces: list) -> None:
        """dt-0009: the chunks an OpenAI SDK reads, ending with stop and [DONE]. dt-0010: the response ends LATE_CLOSE
        seconds after [DONE], as a real provider's does; the SDK hangs up on [DONE], before that."""
        self.send_response(200)
        self.send_header("content-type", "text/event-stream")
        self.send_header("connection", "close")
        self.end_headers()
        deltas = [({"role": "assistant", "content": ""}, None), *(({"content": p}, None) for p in pieces), ({}, "stop")]
        for delta, finish in deltas:
            chunk = {"id": "stub", "object": "chat.completion.chunk", "created": 0, "model": model,
                     "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
            self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            self.wfile.flush()
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()
        time.sleep(LATE_CLOSE)
        self.close_connection = True

    def do_GET(self):
        if self.path == "/count":
            with _lock:
                return self._send(200, {"count": _count})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        global _count
        length = int(self.headers.get("content-length", "0"))
        req = json.loads(self.rfile.read(length) or b"{}")
        if self.path != "/v1/chat/completions":
            return self._send(404, {"error": f"stub has no {self.path}"})
        with _lock:
            _count += 1
        question = req["messages"][-1]["content"]
        if req.get("stream"):
            return self._stream(req.get("model", "stub"), ["Stub ", "answer ", "to: ", question])
        self._send(200, {
            "id": f"stub-{_count}", "object": "chat.completion", "model": req.get("model", "stub"),
            "choices": [{"index": 0, "finish_reason": "stop",
                         "message": {"role": "assistant", "content": f"Stub answer to: {question}"}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 6, "total_tokens": 16},
        })


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 9911
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
