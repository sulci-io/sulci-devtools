// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0002: the status bar's counts, from the calls the feed has shown since the extension started watching. Counts
 * only: no percentages and no money (design E3). /stats saved_cost is never read: it is priced with the library's
 * default cost per call, not the user's prices.
 */
import type { CallRecord } from "./feed";

export type Kind = "would-hit" | "would-miss" | "would-refuse" | "hit" | "miss" | "skipped" | "error";

/** One call's kind. In observe mode the verdict is x-sulci-observe; a call with none was skipped before any lookup. */
export function kindOf(c: CallRecord, observing: boolean): Kind {
  if (c.cache === "error" || c.cache === "refused" || c.status >= 500 || (c.status >= 400 && c.cache !== "hit")) {
    return "error";
  }
  if (observing) {
    if (c.observe === "would-hit") return "would-hit";
    if (c.observe === "would-miss") return "would-miss";
    if (c.observe === "would-refuse") return "would-refuse";
    return "skipped";
  }
  if (c.cache === "hit") return "hit";
  if (c.cache === "miss" || c.cache === "miss-uncacheable") return "miss";
  return "skipped";
}

export class Counts {
  total = 0;
  private by = new Map<Kind, number>();

  add(calls: CallRecord[], observing: boolean): void {
    for (const c of calls) {
      this.total += 1;
      const k = kindOf(c, observing);
      this.by.set(k, (this.by.get(k) ?? 0) + 1);
    }
  }

  get(k: Kind): number {
    return this.by.get(k) ?? 0;
  }

  reset(): void {
    this.total = 0;
    this.by.clear();
  }

  /** "Sulci observe · 12 calls · 4 would-hit · 6 would-miss · 2 skipped" — parts with a zero count are left out. */
  text(observing: boolean): string {
    const order: Kind[] = observing
      ? ["would-hit", "would-miss", "would-refuse", "skipped", "error"]
      : ["hit", "miss", "skipped", "error"];
    const parts = [`${this.total} call${this.total === 1 ? "" : "s"}`];
    for (const k of order) {
      const n = this.get(k);
      if (n) parts.push(`${n} ${k === "error" ? (n === 1 ? "error" : "errors") : k}`);
    }
    return `Sulci ${observing ? "observe" : "serving"} · ${parts.join(" · ")}`;
  }
}
