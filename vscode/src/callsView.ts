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
  private calls: CallRecord[] = [];
  private notices: string[] = [];
  private banner: string | undefined = "Start Sulci (observe) to see each call here.";
  observing = false;

  setBanner(text: string | undefined): void {
    if (text !== this.banner) {
      this.banner = text;
      this.changed.fire();
    }
  }

  add(calls: CallRecord[], notices: string[], observing: boolean): void {
    this.observing = observing;
    if (!calls.length && !notices.length) return;
    this.calls = [...calls.reverse(), ...this.calls].slice(0, KEEP);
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
    return this.calls.map((c) => rowFor(c, this.observing));
  }

  getTreeItem(item: vscode.TreeItem): vscode.TreeItem {
    return item;
  }

  getChildren(): vscode.TreeItem[] {
    const items: vscode.TreeItem[] = [];
    for (const text of [this.banner, ...this.notices].filter((t): t is string => !!t)) {
      const it = new vscode.TreeItem(text);
      it.iconPath = new vscode.ThemeIcon("info");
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
