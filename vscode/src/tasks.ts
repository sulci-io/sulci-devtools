// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0004 v2: every task this extension runs has its own `kind`. VS Code tells tasks apart by the definition's
 * properties DECLARED in package.json (taskDefinitions); v1 declared none, so the proxy and an observe tool looked like
 * the same task, and starting "Rate" restarted the proxy instead (owner's walk, 12-15 12:48).
 */
export type TaskKind =
  | "proxy-observe" | "proxy-serve"
  | "observe-status" | "observe-rate" | "observe-report" | "observe-summary" | "observe-forget";

export function taskDefinition(kind: TaskKind | `observe-${string}`): { type: "sulci-cache"; kind: string } {
  return { type: "sulci-cache", kind };
}
