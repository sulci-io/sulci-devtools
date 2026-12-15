// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/** dt-0002: the Calls view: the newest calls first, each with its label, the reason in plain words, and its numbers. */
import * as vscode from "vscode";
import type { CallRecord } from "./feed";
import { Row, rowFor } from "./rows";
export { rowFor } from "./rows";

const KEEP = 500;

export class CallsView implements vscode.TreeDataProvider<vscode.TreeItem> {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  private calls: Array<{ call: CallRecord; run: number; observing: boolean }> = [];
  private run = 0;
  private notices: string[] = [];
  private banner: string | undefined;
  private bannerTip: string | undefined;
  observing = false;

  /** A short line for the top of the view; the tooltip carries the rest (dt-0003: the long line was cut off). */
  setBanner(text: string | undefined, tooltip?: string): void {
    if (text !== this.banner || tooltip !== this.bannerTip) {
      this.banner = text;
      this.bannerTip = tooltip;
      this.changed.fire();
    }
  }

  /** dt-0003: calls listed so far belong to an earlier run (the proxy stopped or restarted). */
  newRun(): void {
    this.run += 1;
    this.changed.fire();
  }

  add(calls: CallRecord[], notices: string[], observing: boolean): void {
    this.observing = observing;
    if (!calls.length && !notices.length) return;
    const fresh = [...calls].reverse().map((call) => ({ call, run: this.run, observing }));
    this.calls = [...fresh, ...this.calls].slice(0, KEEP);
    this.notices = [...notices, ...this.notices].slice(0, 5);
    this.changed.fire();
  }

  dispose(): void {
    this.changed.dispose();
  }

  clear(): void {
    this.calls = [];
    this.notices = [];
    this.changed.fire();
  }

  rows(): Row[] {
    return this.calls.map((e) => rowFor(e.call, e.observing, e.run < this.run));
  }

  getTreeItem(item: vscode.TreeItem): vscode.TreeItem {
    return item;
  }

  getChildren(): vscode.TreeItem[] {
    const items: vscode.TreeItem[] = [];
    if (this.banner) {
      const it = new vscode.TreeItem(this.banner);
      it.iconPath = new vscode.ThemeIcon("info");
      it.tooltip = this.bannerTip ?? this.banner;
      items.push(it);
    }
    for (const text of this.notices) {
      const it = new vscode.TreeItem(text);
      it.iconPath = new vscode.ThemeIcon("info");
      it.tooltip = text;
      items.push(it);
    }
    for (const r of this.rows()) {
      const it = new vscode.TreeItem(r.label);
      it.description = r.description;
      it.tooltip = r.tooltip;
      it.iconPath = new vscode.ThemeIcon(r.icon);
      items.push(it);
    }
    return items;
  }
}
