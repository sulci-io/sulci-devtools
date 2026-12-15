// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0002: reads sulci-proxy's GET /calls (1.13.0) page by page. Pure: the HTTP fetch is injected, so it is unit-tested
 * without an editor or a proxy. It notices a proxy restart (seq starts again at 1), calls pushed out of the proxy's
 * buffer before they were read, the feed being off (404), and no proxy at all.
 */

export interface CallRecord {
  seq: number;
  at: string;
  route: string;
  model: string | null;
  cache: string | null;
  reason: string | null;
  observe: string | null;
  similarity: number | null;
  status: number;
  ms: number;
  scoped: { session: boolean; user: boolean; tenant: boolean };
}

export interface CallsPage {
  calls: CallRecord[];
  next: number;
  dropped: number;
  observing: boolean;
  capacity: number;
}

/** What an injected fetch returns: the HTTP status and the parsed JSON, or throws when nothing answers. */
export type FetchJson = (url: string) => Promise<{ status: number; body: unknown }>;

export type FeedState = "unknown" | "running" | "not-running" | "feed-off" | "too-old";

export interface PollResult {
  state: FeedState;
  newCalls: CallRecord[];
  notices: string[];
  observing: boolean;
}

export class Feed {
  private since = 0;
  private lastDropped = 0;
  state: FeedState = "unknown";
  observing = false;

  constructor(private readonly base: string, private readonly fetchJson: FetchJson, private readonly limit = 200) {}

  async poll(): Promise<PollResult> {
    const notices: string[] = [];
    let res: { status: number; body: unknown };
    try {
      res = await this.fetchJson(`${this.base}/calls?since=${this.since}&limit=${this.limit}`);
    } catch {
      this.state = "not-running";
      return { state: this.state, newCalls: [], notices, observing: this.observing };
    }
    if (res.status === 404) {
      // Either --calls 0, or a sulci older than 1.13.0 (no /calls route at all): the body says which.
      const type = (res.body as { error?: { type?: string } } | null)?.error?.type;
      this.state = type === "sulci_feed_off" ? "feed-off" : "too-old";
      return { state: this.state, newCalls: [], notices, observing: this.observing };
    }
    if (res.status !== 200 || !isPage(res.body)) {
      this.state = "not-running";
      return { state: this.state, newCalls: [], notices, observing: this.observing };
    }
    const page = res.body;
    if (this.since > 0 && page.calls.length === 0 && (await this.restarted())) {
      // The proxy answers an empty page with next = since, so a restart (seq starting again at 1, memory-only feed)
      // shows only in /stats: calls.total is the last seq handed out. Below what was read: read from the start.
      notices.push("The proxy restarted, so its list of calls started again.");
      this.since = 0;
      this.lastDropped = 0;
      return this.poll().then((r) => ({ ...r, notices: [...notices, ...r.notices] }));
    }
    if (page.dropped > this.lastDropped && this.since > 0) {
      const first = page.calls.length ? page.calls[0].seq : page.next + 1;
      const missed = first - this.since - 1;
      if (missed > 0) notices.push(`${missed} call${missed === 1 ? "" : "s"} passed before they could be shown.`);
    }
    this.lastDropped = page.dropped;
    this.state = "running";
    this.observing = page.observing;
    const fresh = page.calls.filter((c) => c.seq > this.since);
    if (fresh.length) this.since = fresh[fresh.length - 1].seq;
    return { state: this.state, newCalls: fresh, notices, observing: this.observing };
  }

  private async restarted(): Promise<boolean> {
    try {
      const r = await this.fetchJson(`${this.base}/stats`);
      const total = (r.body as { calls?: { total?: unknown } } | null)?.calls?.total;
      return r.status === 200 && typeof total === "number" && total < this.since;
    } catch {
      return false;
    }
  }
}

function isPage(b: unknown): b is CallsPage {
  const p = b as CallsPage;
  return !!p && Array.isArray(p.calls) && typeof p.next === "number" && typeof p.dropped === "number";
}
