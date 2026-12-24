# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Sulci Labs Inc.
"""
The shared sample app: a tiny program that asks a model a few questions through the OpenAI SDK, the way many apps
do. It knows nothing about Sulci. Pointing OPENAI_BASE_URL at sulci-proxy is the only change, as it is for a real app.

    OPENAI_BASE_URL=http://127.0.0.1:8787/v1 python sample-app/app.py "What is semantic caching?"

SAMPLE_STREAM=1 asks for each answer as a stream, as a chat UI does (dt-0009).
"""
from __future__ import annotations

import os
import sys

from openai import OpenAI


def main(argv: list[str]) -> int:
    questions = argv or ["What is semantic caching?"]
    client = OpenAI()  # reads OPENAI_API_KEY and OPENAI_BASE_URL
    model = os.environ.get("SAMPLE_MODEL", "gpt-4o-mini")
    for q in questions:
        messages = [{"role": "user", "content": q}]
        if os.environ.get("SAMPLE_STREAM") == "1":
            r = client.chat.completions.with_raw_response.create(model=model, messages=messages, stream=True)
            answer = "".join(c.choices[0].delta.content or "" for c in r.parse() if c.choices)
        else:
            r = client.chat.completions.with_raw_response.create(model=model, messages=messages)
            answer = r.parse().choices[0].message.content
        # dt-0003: observing, x-sulci-cache is always "miss" (every call goes to the model); the verdict is x-sulci-observe.
        label = r.headers.get("x-sulci-cache", "no-sulci")
        if r.headers.get("x-sulci-observe"):
            label += "/" + r.headers["x-sulci-observe"]
        print(f"[{label}] {q} -> {answer}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
