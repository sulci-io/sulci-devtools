#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# tools/e2e_sample.sh — the sample app through a real sulci-proxy (the released library) in front of the stub provider.
# Run 1 asks two questions that mean the same; the proxy must answer the second from the cache, the stub must see one
# call, and GET /calls must agree with the headers. Needs PYTHON with sulci[sqlite,proxy]>=1.13.0 and openai.
#     PYTHON=.venv/bin/python bash tools/e2e_sample.sh
set -uo pipefail
PY="${PYTHON:-python3}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
STUB_PORT="${STUB_PORT:-9911}"
PROXY_PORT="${PROXY_PORT:-8799}"
pids=()
cleanup() { for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done; rm -rf "$WORK"; }
trap cleanup EXIT
die() { echo "E2E FAILED: $*"; [ -f "$WORK/proxy.log" ] && tail -20 "$WORK/proxy.log"; exit 1; }

"$PY" -c "import sulci, openai; from sulci.proxy.app import CALLS_DEFAULT; print('sulci', sulci.__version__)" \
  || die "PYTHON needs sulci[sqlite,proxy]>=1.13.0 and openai"

"$PY" "$ROOT/tools/stub_upstream.py" "$STUB_PORT" & pids+=($!)
(cd "$WORK" && exec "$PY" -m sulci.proxy --backend sqlite --db-path "$WORK/db" --port "$PROXY_PORT" \
   --openai-upstream "http://127.0.0.1:$STUB_PORT") > "$WORK/proxy.log" 2>&1 & pids+=($!)

for _ in $(seq 1 240); do
  curl -sf "http://127.0.0.1:$PROXY_PORT/healthz" >/dev/null 2>&1 && break
  sleep 1
done
curl -sf "http://127.0.0.1:$PROXY_PORT/healthz" >/dev/null || die "the proxy did not come up in 240 s (first start downloads the model)"

OUT="$(OPENAI_API_KEY=sk-stub OPENAI_BASE_URL="http://127.0.0.1:$PROXY_PORT/v1" \
  "$PY" "$ROOT/sample-app/app.py" "What is semantic caching?" "What is semantic caching?")" || die "the sample app failed"
echo "$OUT"
LABELS="$(echo "$OUT" | sed -n 's/^\[\([^]]*\)\].*/\1/p' | tr '\n' ' ')"
[ "$LABELS" = "miss hit " ] || die "the app saw '$LABELS', expected 'miss hit '"

COUNT="$(curl -sf "http://127.0.0.1:$STUB_PORT/count" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["count"])')"
[ "$COUNT" = "1" ] || die "the stub provider got $COUNT calls, expected 1"

FEED="$(curl -sf "http://127.0.0.1:$PROXY_PORT/calls" | "$PY" -c 'import json,sys; print(" ".join(c["cache"] for c in json.load(sys.stdin)["calls"]))')"
[ "$FEED" = "miss hit" ] || die "GET /calls says '$FEED', expected 'miss hit'"
curl -sf "http://127.0.0.1:$PROXY_PORT/calls" | grep -q "semantic caching" && die "question text reached /calls"

echo "E2E OK: the app saw miss then hit; the provider got 1 call; /calls agrees; no text in the feed."
