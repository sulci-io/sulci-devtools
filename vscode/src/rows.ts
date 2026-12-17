// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/** dt-0002: one call as a Calls-view row. Pure (no vscode import), so it is unit-tested. */
import type { CallRecord } from "./feed";
import { kindOf } from "./counts";
import { explain } from "./reasons";

export interface Row {
  label: string;
  description: string;
  tooltip: string;
  icon: string;
}

/** Pure: one call as a row (exported for tests). Never shows request or response text: the feed has none. */
export function rowFor(c: CallRecord, observing: boolean, earlier = false): Row {
  const kind = kindOf(c, observing);
  const why = explain(c.reason);
  const sim = c.similarity === null || c.similarity === undefined ? "" : `similarity ${c.similarity.toFixed(3)} · `;
  // dt-0007 (W2): the reason came last and a normal-width panel cut it off, so a row read as a plain would-hit.
  // An answer that wasn't stored now says so first.
  const notStored = c.cache === "miss-uncacheable";
  const lead = notStored ? `not stored${c.reason ? ` (${c.reason})` : ""} · ` : "";
  const time = new Date(c.at).toLocaleTimeString();
  const icon = { "would-hit": "pass", hit: "pass", "would-miss": "circle-outline", miss: "circle-outline",
    "would-refuse": "shield", skipped: "debug-step-over", error: "error" }[kind];
  return {
    label: `${kind}${c.model ? ` · ${c.model}` : ""}`,
    // dt-0003: when observing, every call goes to the model, so its time is the model's, not what a hit would take.
    description: `${earlier ? "earlier run · " : ""}${lead}${sim}${observing ? "model " : ""}${c.ms} ms · ${time}${why && !notStored ? " · " + (c.reason ?? "") : ""}`,
    tooltip: [
      `#${c.seq} ${c.route} → HTTP ${c.status}`,
      `x-sulci-cache: ${c.cache ?? "—"}` + (c.observe ? ` · x-sulci-observe: ${c.observe}` : ""),
      why ?? "",
      notStored && kind === "would-hit"
        ? "This answer wasn't stored. The would-hit is the earlier stored answer, which a hit would have served." : "",
      observing ? "Observing: every call goes to your model, and this is its time. A hit would not have called the model." : "",
      earlier ? "From an earlier run of the proxy." : "",
      c.status >= 400 ? "Your model provider (or the proxy) answered with an error; check the app's output." : "",
    ].filter(Boolean).join("\n"),
    icon,
  };
}

