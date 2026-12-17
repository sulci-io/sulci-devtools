// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/** dt-0002: how sulci-proxy is started. Pure functions, unit-tested; extension.ts runs them as a VS Code task. */

export const MIN_SULCI = "1.13.0";

export type Mode = "observe" | "serve";

/** The proxy's arguments, all paths inside the workspace's .sulci folder, on this machine only. Observe by default;
 *  dt-0004: serving uses the same cache (.sulci/db), so the answers observed are the ones served. */
export function proxyArgs(port: number, mode: Mode = "observe"): string[] {
  const args = [
    "-m", "sulci.proxy",
    "--backend", "sqlite",
    "--db-path", ".sulci/db",
    "--host", "127.0.0.1",
    "--port", String(port),
  ];
  if (mode === "observe") args.push("--observe", "--observe-path", ".sulci/observe.db");
  return args;
}

/** dt-0004: the observe tools (python -m sulci.observe), as the 12-14 editor walks ran them. */
export type ObserveTool = "status" | "rate" | "report" | "summary" | "forget";
export const OBSERVE_FILE = ".sulci/observe.db";
export const SUMMARY_FILE = ".sulci/observe-summary.json";

export function observeArgs(tool: ObserveTool): string[] {
  const args = ["-m", "sulci.observe", tool, OBSERVE_FILE];
  if (tool === "summary") args.push("--out", SUMMARY_FILE);
  return args;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Which Python runs the proxy: the setting, else the Python extension's interpreter, else python3. */
export async function choosePython(
  setting: string | undefined,
  fromPythonExtension: () => Promise<string | undefined>,
): Promise<{ python: string; source: "setting" | "python-extension" | "default" }> {
  if (setting && setting.trim()) return { python: setting.trim(), source: "setting" };
  try {
    const p = await fromPythonExtension();
    if (p && p.trim()) return { python: p.trim(), source: "python-extension" };
  } catch {
    // no Python extension, or no interpreter chosen: fall through
  }
  return { python: process.platform === "win32" ? "python" : "python3", source: "default" };
}

/** dt-0007: why this Python, in words, for the Sulci output channel and the error message (W1: the setting won). */
export function pythonSourceWords(source: "setting" | "python-extension" | "default"): string {
  return {
    setting: "the sulciCache.pythonPath setting, which comes before the selected interpreter",
    "python-extension": "the interpreter your Python extension has selected",
    default: "the default: no sulciCache.pythonPath setting and no interpreter from the Python extension",
  }[source];
}

/** dt-0007: the button that shows the summary file in the OS file manager (W1b: macOS's dialogs hide .sulci). */
export function revealLabel(platform: string): string {
  return platform === "darwin" ? "Reveal in Finder" : platform === "win32" ? "Reveal in File Explorer" : "Open the folder";
}

/** A Python one-liner that prints sulci's version if, and only if, the proxy with the call feed is importable. */
export const CHECK_SCRIPT =
  "import sulci, sulci.proxy.app as a; a.CALLS_DEFAULT; print(sulci.__version__)";

export const INSTALL_LINE = `pip install "sulci[sqlite,proxy]>=${MIN_SULCI}"`;

/** True when version a >= b, comparing the leading numbers ("1.13.0", "1.13.0+local" and "1.14.0rc1" all work). */
export function atLeast(a: string, b: string): boolean {
  const n = (v: string) => (v.match(/^\d+(\.\d+)*/)?.[0] ?? "0").split(".").map(Number);
  const x = n(a), y = n(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0;
  }
  return true;
}

/** The contents of .sulci/.gitignore: the folder ignores itself, so the observe file's question and answer text is
 *  never committed by accident, and the user's own .gitignore is not touched. */
export const SELF_IGNORE = "# Written by the Sulci Cache extension: this folder holds observed questions and answers.\n*\n";
