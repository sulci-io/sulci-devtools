#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# tools/e2e_sample.sh — the sample app through a real sulci-proxy (the released library) in front of the stub provider.
# Run 1 asks two questions that mean the same; the proxy must answer the second from the cache, the stub must see one
# call, and GET /calls must agree with the headers. Then the same as streams (dt-0009). Needs PYTHON with sulci[sqlite,proxy]>=1.17.1 and openai.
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
  || die "PYTHON needs sulci[sqlite,proxy]>=1.17.1 and openai"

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

echo "E2E OK (serving): the app saw miss then hit; the provider got 1 call; /calls agrees; no text in the feed."

# dt-0009: streamed calls. One the cache holds, then a new question twice; the SDK reads every answer. dt-0010: the stub
# closes later than its end marker, as a real provider does, so sulci 1.17.0 fails here (it stored nothing: oss-0109).
OUT="$(SAMPLE_STREAM=1 OPENAI_API_KEY=sk-stub OPENAI_BASE_URL="http://127.0.0.1:$PROXY_PORT/v1" \
  "$PY" "$ROOT/sample-app/app.py" "What is semantic caching?" "How do I bake sourdough bread?" "How do I bake sourdough bread?")" \
  || die "the sample app failed (streaming)"
echo "$OUT"
EXPECTED="[hit] What is semantic caching? -> Stub answer to: What is semantic caching?
[miss] How do I bake sourdough bread? -> Stub answer to: How do I bake sourdough bread?
[hit] How do I bake sourdough bread? -> Stub answer to: How do I bake sourdough bread?"
[ "$OUT" = "$EXPECTED" ] || die "the streaming app did not see hit, miss, hit with the stored answers"
COUNT="$(curl -sf "http://127.0.0.1:$STUB_PORT/count" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["count"])')"
[ "$COUNT" = "2" ] || die "the stub provider got $COUNT calls after streaming, expected 2"
FEED="$(curl -sf "http://127.0.0.1:$PROXY_PORT/calls" | "$PY" -c 'import json,sys; print(" ".join(c["cache"] for c in json.load(sys.stdin)["calls"]))')"
[ "$FEED" = "miss hit hit miss hit" ] || die "GET /calls says '$FEED' after streaming, expected 'miss hit hit miss hit'"
echo "E2E OK (serving streams): a stream was answered from the cache, and one learned from a stream was too."
"$PY" "$ROOT/tools/check_feed_contract.py" "http://127.0.0.1:$PROXY_PORT" || die "the feed's contract with the extension"

# Observe mode, as the extension starts it: every call goes to the provider; the feed carries the verdicts.
OBS_PORT=$((PROXY_PORT + 1))
(cd "$WORK" && exec "$PY" -m sulci.proxy --backend sqlite --db-path "$WORK/odb" --port "$OBS_PORT" \
   --openai-upstream "http://127.0.0.1:$STUB_PORT" --observe --observe-path "$WORK/observe.db") > "$WORK/proxy.log" 2>&1 & pids+=($!)
for _ in $(seq 1 240); do
  curl -sf "http://127.0.0.1:$OBS_PORT/healthz" >/dev/null 2>&1 && break
  sleep 1
done
OUT="$(OPENAI_API_KEY=sk-stub OPENAI_BASE_URL="http://127.0.0.1:$OBS_PORT/v1" \
  "$PY" "$ROOT/sample-app/app.py" "What is semantic caching?" "What is semantic caching?")" || die "the sample app failed (observe)"
VERDICTS="$(curl -sf "http://127.0.0.1:$OBS_PORT/calls" | "$PY" -c 'import json,sys; p=json.load(sys.stdin); print(p["observing"], " ".join(c["observe"] or "-" for c in p["calls"]))')"
[ "$VERDICTS" = "True would-miss would-hit" ] || die "observe feed says '$VERDICTS', expected 'True would-miss would-hit'"
OLABELS="$(echo "$OUT" | sed -n 's/^\[\([^]]*\)\].*/\1/p' | tr '\n' ' ')"
[ "$OLABELS" = "miss/would-miss miss/would-hit " ] || die "the app printed '$OLABELS' when observing, expected 'miss/would-miss miss/would-hit '"
COUNT="$(curl -sf "http://127.0.0.1:$STUB_PORT/count" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["count"])')"
[ "$COUNT" = "4" ] || die "the stub provider got $COUNT calls in all, expected 4 (2 serving + 2 observed)"
OUT="$(SAMPLE_STREAM=1 OPENAI_API_KEY=sk-stub OPENAI_BASE_URL="http://127.0.0.1:$OBS_PORT/v1" \
  "$PY" "$ROOT/sample-app/app.py" "What is semantic caching?")" || die "the sample app failed (observe, streaming)"
[ "${OUT%%]*}" = "[miss/would-hit" ] || die "an observed stream printed '$OUT', expected miss/would-hit"
"$PY" "$ROOT/tools/check_feed_contract.py" "http://127.0.0.1:$OBS_PORT" || die "the feed's contract (observe)"
echo "E2E OK (observe): both calls went to the provider; the feed said would-miss then would-hit; a stream gets a verdict too."
