// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0004: conversion point 2 (owner, 12-15; changed to utm_ at 12:40). Every sulci.io or dashboard link the extension
 * opens says which editor it came from, in the utm_ names sulci.io's Book a demo form already records. Other hosts
 * (GitHub, PyPI) are left exactly as they are. Pure, unit-tested.
 */

export const SAVINGS_PREVIEW = "https://dashboard.sulci.io/savings-preview";

/** The editor, from vscode.env.appName. Cursor is now Grok Build and Windsurf is Devin Desktop (renamed 2026). */
export function utmSource(appName: string): string {
  const a = appName.toLowerCase();
  if (a.includes("grok") || a.includes("cursor")) return "grok-build";
  if (a.includes("devin") || a.includes("windsurf")) return "devin-desktop";
  if (a.includes("visual studio code") || a.startsWith("code") || a.includes("vscodium")) return "vscode";
  return "other";
}

export function tagLink(url: string, appName: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  if (u.hostname !== "sulci.io" && !u.hostname.endsWith(".sulci.io")) return url;
  u.searchParams.set("utm_source", utmSource(appName));
  u.searchParams.set("utm_medium", "extension");
  return u.toString();
}
