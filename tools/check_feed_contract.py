# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Sulci Labs Inc.
"""
The extension reads sulci-proxy's GET /calls and /stats, and explains x-sulci-reason codes from a list. This checks
the installed, released library against both, so a library change shows up here and not in a user's editor:
  1. the /calls page and each record have exactly the fields vscode/src/feed.ts reads, and /stats has calls.total;
  2. every code in vscode/test/fixtures/reasons-1.17.1.json is still produced by the library's source, and every
     reason literal the library's request rules and stream reader produce is in the list, or among its "older" ones
     (dt-0009: "stream" is still in the rules' source, but the proxy no longer sends it; tools/e2e_sample.sh shows that).

    python tools/check_feed_contract.py http://127.0.0.1:8799
"""
from __future__ import annotations

import inspect
import json
import re
import sys
import urllib.request
from pathlib import Path

PAGE = {"calls", "next", "dropped", "observing", "capacity"}
RECORD = {"seq", "at", "route", "model", "cache", "reason", "observe", "similarity", "status", "ms", "scoped"}
SCOPED = {"session", "user", "tenant"}
ROOT = Path(__file__).resolve().parent.parent


def get(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=10) as r:
        return json.load(r)


def main(base: str) -> int:
    bad = []
    page = get(f"{base}/calls")
    if set(page) != PAGE:
        bad.append(f"/calls page fields {sorted(page)} != {sorted(PAGE)}")
    for c in page.get("calls", []):
        if set(c) != RECORD:
            bad.append(f"record fields {sorted(c)} != {sorted(RECORD)}")
            break
        if set(c["scoped"]) != SCOPED:
            bad.append(f"scoped fields {sorted(c['scoped'])}")
            break
    stats = get(f"{base}/stats")
    if not isinstance(stats.get("calls", {}).get("total"), int):
        bad.append("/stats has no calls.total")

    import sulci.chat_rules as rules
    import sulci.proxy.app as app
    import sulci.proxy.streams as streams   # sulci 1.16.0 (oss-0105); dt-0008
    src = inspect.getsource(rules) + inspect.getsource(app) + inspect.getsource(streams)
    reasons = json.loads((ROOT / "vscode/test/fixtures/reasons-1.17.1.json").read_text(encoding="utf-8"))
    codes = reasons["codes"]
    for code in codes:
        for prefix, built in (("finish_", 'f"finish_{'), ("answer_", 'f"answer_{'), ("context_", 'f"context_{')):
            if code.startswith(prefix) and code not in ("context_dependent",):
                rest = code[len(prefix):]
                ok = built in src and (f'"{rest}"' in src or (prefix == "finish_" and rest == rules.FINISH_MISSING))
                break
        else:
            ok = f'"{code}"' in src
        if not ok:
            bad.append(f"reason {code!r} is no longer produced by the installed sulci")
    produced = set(re.findall(r'Decision\(False, \w+, "([a-z_]+)"\)', inspect.getsource(rules)))
    produced |= set(re.findall(r'return "(stream_[a-z_]+)"', inspect.getsource(streams)))
    missing = sorted(produced - set(codes) - set(reasons["older"]))
    if missing:
        bad.append(f"the library produces reasons the extension has no sentence for: {missing}")

    if bad:
        print("CONTRACT FAILED:\n  " + "\n  ".join(bad))
        return 1
    print(f"CONTRACT OK: /calls and /stats fields; {len(codes)} reason codes match the installed sulci.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
