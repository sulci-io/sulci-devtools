// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * Sulci Cache for VS Code (dt-0001: the skeleton). It registers one command, "Sulci: About", so CI can prove the
 * extension installs, activates and runs in VS Code at the lowest version it declares (1.140.0, Devin Desktop's base)
 * and at the current stable. Design: claude/SULCI-DESIGN-2026-12-15-m2-vscode-extension.md.
 */
import * as vscode from "vscode";
import { aboutText } from "./about";

export function activate(context: vscode.ExtensionContext): void {
  const version: string = context.extension.packageJSON.version;
  context.subscriptions.push(
    vscode.commands.registerCommand("sulci-cache.about", async () => {
      const text = aboutText(version, vscode.env.appName);
      void vscode.window.showInformationMessage(text);
      return text;
    }),
  );
}

export function deactivate(): void {}
