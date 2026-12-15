import * as assert from "node:assert/strict";
import { CallRecord, Feed, FetchJson } from "../../src/feed";

function rec(seq: number, extra: Partial<CallRecord> = {}): CallRecord {
  return { seq, at: "2026-12-15T13:12:32.949Z", route: "/v1/chat/completions", model: "gpt-4o-mini", cache: "miss",
    reason: null, observe: null, similarity: null, status: 200, ms: 10,
    scoped: { session: false, user: false, tenant: false }, ...extra };
}

/** A fake proxy: `calls` is its ring, oldest first; `dropped` counts calls pushed out. */
function fake(state: { calls: CallRecord[]; dropped: number; observing?: boolean; status?: number; body?: unknown; down?: boolean }) {
  const urls: string[] = [];
  const f: FetchJson = async (url) => {
    urls.push(url);
    if (state.down) throw new Error("ECONNREFUSED");
    if (state.status) return { status: state.status, body: state.body ?? null };
    const u = new URL(url);
    const last = state.calls.length ? state.calls[state.calls.length - 1].seq : 0;
    if (u.pathname === "/stats") return { status: 200, body: { hits: 0, calls: { total: last, dropped: state.dropped } } };
    const since = Number(u.searchParams.get("since"));
    const limit = Number(u.searchParams.get("limit"));
    const calls = state.calls.filter((c) => c.seq > since).slice(0, limit);
    // As sulci 1.13.0's _CallFeed.page: an empty page answers next = max(since, 0).
    return { status: 200, body: { calls, next: calls.length ? calls[calls.length - 1].seq : Math.max(since, 0),
      dropped: state.dropped, observing: !!state.observing, capacity: 200 } };
  };
  return { f, urls };
}

describe("Feed", () => {
  it("reads each call once, asking only for newer ones", async () => {
    const s = { calls: [rec(1), rec(2)], dropped: 0 };
    const { f, urls } = fake(s);
    const feed = new Feed("http://127.0.0.1:8787", f);
    assert.deepEqual((await feed.poll()).newCalls.map((c) => c.seq), [1, 2]);
    s.calls.push(rec(3));
    assert.deepEqual((await feed.poll()).newCalls.map((c) => c.seq), [3]);
    assert.deepEqual((await feed.poll()).newCalls, []);
    assert.deepEqual(urls.filter((u) => new URL(u).pathname === "/calls").map((u) => new URL(u).searchParams.get("since")), ["0", "2", "3"]);
    assert.equal(feed.state, "running");
  });
  it("notices a restart (seq starts again) and reads the new feed from the start", async () => {
    const s = { calls: [rec(1), rec(2), rec(3)], dropped: 0 };
    const { f } = fake(s);
    const feed = new Feed("http://x", f);
    await feed.poll();
    s.calls = [rec(1, { cache: "hit" })];
    // Note: the page for since=3 is empty and says next 3; only /stats (total 1 < 3) shows the restart.
    const r = await feed.poll();
    assert.match(r.notices[0], /restarted/);
    assert.deepEqual(r.newCalls.map((c) => [c.seq, c.cache]), [[1, "hit"]]);
  });
  it("says how many calls passed before they could be shown", async () => {
    const s = { calls: [rec(1)], dropped: 0 };
    const { f } = fake(s);
    const feed = new Feed("http://x", f);
    await feed.poll();
    s.calls = [rec(5), rec(6)];
    s.dropped = 4;
    const r = await feed.poll();
    assert.deepEqual(r.notices, ["3 calls passed before they could be shown."]);
    assert.deepEqual(r.newCalls.map((c) => c.seq), [5, 6]);
  });
  it("tells the feed being off from a sulci too old to have one", async () => {
    const off = new Feed("http://x", fake({ calls: [], dropped: 0, status: 404, body: { error: { type: "sulci_feed_off" } } }).f);
    assert.equal((await off.poll()).state, "feed-off");
    const old = new Feed("http://x", fake({ calls: [], dropped: 0, status: 404, body: { detail: "Not Found" } }).f);
    assert.equal((await old.poll()).state, "too-old");
  });
  it("reports no proxy when nothing answers", async () => {
    const feed = new Feed("http://x", fake({ calls: [], dropped: 0, down: true }).f);
    assert.equal((await feed.poll()).state, "not-running");
  });
  it("does not call an idle proxy restarted", async () => {
    const s = { calls: [rec(1), rec(2)], dropped: 0 };
    const feed = new Feed("http://x", fake(s).f);
    await feed.poll();
    const r = await feed.poll();
    assert.deepEqual([r.newCalls, r.notices], [[], []]);
  });
  it("carries the observing flag", async () => {
    const feed = new Feed("http://x", fake({ calls: [rec(1)], dropped: 0, observing: true }).f);
    assert.equal((await feed.poll()).observing, true);
  });
});
