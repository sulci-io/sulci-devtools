import * as assert from "node:assert/strict";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import * as vscode from "vscode";

/** A stand-in sulci-proxy 1.13.0: /calls and /stats in the library's own shapes (sulci/proxy/app.py _CallFeed). */
function fakeProxy(observing: boolean) {
  let ring: Array<Record<string, unknown>> = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const last = ring.length ? (ring[ring.length - 1].seq as number) : 0;
    if (u.pathname === "/calls") {
      const since = Number(u.searchParams.get("since") ?? 0);
      const calls = ring.filter((c) => (c.seq as number) > since);
      return send(200, { calls, next: calls.length ? calls[calls.length - 1].seq : Math.max(since, 0), dropped: 0,
        capacity: 200, observing });
    }
    if (u.pathname === "/stats") return send(200, { hits: 0, calls: { total: last, by_cache: {}, by_reason: {}, dropped: 0 } });
    if (u.pathname === "/healthz") return send(200, { ok: true });
    send(404, { detail: "Not Found" });
  });
  const call = (seq: number, o: Record<string, unknown>) => ({ seq, at: new Date().toISOString(), route: "/v1/chat/completions",
    model: "gpt-4o-mini", cache: "miss", reason: null, observe: null, similarity: null, status: 200, ms: 12,
    scoped: { session: false, user: false, tenant: false }, ...o });
  return { server, call, set: (r: Array<Record<string, unknown>>) => (ring = r) };
}

async function state(): Promise<{ status: string; rows: Array<{ label: string; tooltip: string }>; state: string; total: number }> {
  return (await vscode.commands.executeCommand("sulci-cache._state")) as never;
}

describe("the Calls view and the status bar", function () {
  this.timeout(30000);
  const p = fakeProxy(true);
  before(async () => {
    await new Promise<void>((r) => p.server.listen(0, "127.0.0.1", () => r()));
    await vscode.extensions.getExtension("sulci-labs.sulci-cache")!.activate();
    await vscode.workspace.getConfiguration("sulciCache").update("port", (p.server.address() as AddressInfo).port,
      vscode.ConfigurationTarget.Global);
  });
  after(async () => {
    await vscode.workspace.getConfiguration("sulciCache").update("port", undefined, vscode.ConfigurationTarget.Global);
    p.server.close();
  });

  it("shows each observed call and counts them (counts only)", async () => {
    p.set([p.call(1, { observe: "would-miss" }), p.call(2, { observe: "would-hit", similarity: 0.973 }),
      p.call(3, { cache: "bypass" }), p.call(4, { cache: "miss-followup", reason: "followup_words" })]);
    const s = await state();
    assert.equal(s.state, "running");
    assert.equal(s.status, "$(eye) Sulci observe · 4 calls · 1 would-hit · 1 would-miss · 2 skipped");
    assert.deepEqual(s.rows.map((r) => r.label.split(" · ")[0]), ["skipped", "skipped", "would-hit", "would-miss"]);
    assert.match(s.rows[0].tooltip, /leans on something said before/);
  });

  it("starts the count again when the proxy restarts", async () => {
    p.set([p.call(1, { observe: "would-miss" })]);
    let s = await state();
    if (s.total !== 1) s = await state();   // the first poll after a restart may only notice it
    assert.equal(s.status, "$(eye) Sulci observe · 1 call · 1 would-miss");
  });

  it("goes quiet when no proxy answers", async () => {
    await vscode.workspace.getConfiguration("sulciCache").update("port", 1, vscode.ConfigurationTarget.Global);
    const s = await state();
    assert.equal(s.state, "not-running");
  });
});
