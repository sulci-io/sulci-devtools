// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0003: the launch configurations "Sulci: Set up this project" proposes, merged into an existing .vscode/launch.json
 * without losing its comments or formatting (jsonc-parser). Pure; the user sees the diff before anything is written.
 */
import { applyEdits, modify, parse, ParseError } from "jsonc-parser";

export const PY_NAME = "Run app through Sulci (observe)";
export const NODE_NAME = "Run app through Sulci (observe, Node)";

export function sulciEnv(port: number): Record<string, string> {
  return { OPENAI_BASE_URL: `http://127.0.0.1:${port}/v1`, ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}` };
}

export function configsFor(port: number, langs: { python: boolean; node: boolean }): object[] {
  const out: object[] = [];
  if (langs.python || !langs.node) {
    out.push({ name: PY_NAME, type: "debugpy", request: "launch", program: "${file}", console: "integratedTerminal",
      env: sulciEnv(port) });
  }
  if (langs.node) {
    out.push({ name: NODE_NAME, type: "node", request: "launch", program: "${file}", console: "integratedTerminal",
      env: sulciEnv(port) });
  }
  return out;
}

export interface Proposal {
  text: string;        // the proposed launch.json
  changed: boolean;    // false: every configuration is already there
  added: string[];
}

const FORMAT = { insertSpaces: true, tabSize: 2, eol: "\n" };

/** The launch.json with Sulci's configurations added (by name: one already there is left as the user has it). */
export function propose(existing: string | undefined, configs: object[]): Proposal {
  let text = existing && existing.trim() ? existing : '{\n  "version": "0.2.0",\n  "configurations": []\n}\n';
  const errors: ParseError[] = [];
  const doc = parse(text, errors, { allowTrailingComma: true });
  if (errors.length || typeof doc !== "object" || doc === null) {
    throw new Error("The existing .vscode/launch.json can't be read (a JSON error). Fix it, then run Set up again.");
  }
  const present = new Set<string>(
    Array.isArray(doc.configurations) ? doc.configurations.map((c: { name?: string }) => c?.name).filter(Boolean) : [],
  );
  if (!Array.isArray(doc.configurations)) {
    text = applyEdits(text, modify(text, ["configurations"], [], { formattingOptions: FORMAT }));
  }
  const added: string[] = [];
  for (const c of configs as Array<{ name: string }>) {
    if (present.has(c.name)) continue;
    text = applyEdits(text, modify(text, ["configurations", -1], c, { formattingOptions: FORMAT, isArrayInsertion: true }));
    added.push(c.name);
  }
  return { text, changed: added.length > 0, added };
}
