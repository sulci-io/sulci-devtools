// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * Sulci Cache for VS Code. dt-0002: Start (observe) and Stop run sulci-proxy as a visible task; the Calls view and the
 * status bar read its per-call feed (GET /calls, sulci 1.13.0). A proxy already running on the port (the
 * examples/editors tasks, say) is watched the same way. Design: claude/SULCI-DESIGN-2026-12-15-m2-vscode-extension.md.
 */
import * as vscode from "vscode";
import * as fs from "node:fs";
import * as path from "node:path";
import * as http from "node:http";
import { execFile } from "node:child_process";
import { aboutText } from "./about";
import { Feed, FetchJson } from "./feed";
import { Counts } from "./counts";
import { CallsView } from "./callsView";
import { CHECK_SCRIPT, INSTALL_LINE, MIN_SULCI, SELF_IGNORE, atLeast, choosePython, proxyArgs } from "./launch";

const TASK_NAME = "Sulci proxy (observe)";

export const fetchJson: FetchJson = (url) =>
  new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: 3000 }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (d) => (data += d));
      res.on("end", () => {
        let body: unknown = null;
        try {
          body = data ? JSON.parse(data) : null;
        } catch {
          body = null;
        }
        resolve({ status: res.statusCode ?? 0, body });
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });

function config() {
  const c = vscode.workspace.getConfiguration("sulciCache");
  return { port: c.get<number>("port", 8787), pythonPath: c.get<string>("pythonPath", "") };
}

export function activate(context: vscode.ExtensionContext): void {
  const version: string = context.extension.packageJSON.version;
  const view = new CallsView();
  const counts = new Counts();
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.command = "sulciCache.calls.focus";
  let feed = new Feed(`http://127.0.0.1:${config().port}`, fetchJson);
  let execution: vscode.TaskExecution | undefined;
  let timer: NodeJS.Timeout | undefined;
  let inflight: Promise<void> | undefined;

  // One poll at a time: a caller arriving during a poll shares it (the 1 s timer and the commands both poll).
  const tick = (): Promise<void> => (inflight ??= poll().finally(() => (inflight = undefined)));
  const poll = async () => {
    {
      const r = await feed.poll();
      if (r.notices.some((n) => n.startsWith("The proxy restarted"))) counts.reset();
      counts.add(r.newCalls, r.observing);
      view.add(r.newCalls, r.notices, r.observing);
      const port = config().port;
      if (r.state === "running") {
        view.setBanner(counts.total ? undefined : `Sulci is ${r.observing ? "observing" : "serving"} on port ${port}. Run your app with its base URL set to http://127.0.0.1:${port}/v1 and each call appears here.`);
        status.text = `$(eye) ${counts.text(r.observing)}`;
        status.tooltip = "Counts since this window started watching. Click for each call.";
        status.show();
      } else if (r.state === "feed-off") {
        view.setBanner(`A proxy is running on port ${port}, but its call list is off (--calls 0).`);
        status.hide();
      } else if (r.state === "too-old") {
        view.setBanner(`A proxy is running on port ${port}, but its sulci is older than ${MIN_SULCI}, which has no call list.`);
        status.hide();
      } else {
        view.setBanner("Start Sulci (observe) to see each call here.");
        status.hide();
      }
    }
  };
  const schedule = () => {
    if (timer) clearInterval(timer);
    timer = setInterval(() => void tick(), 1000);
  };
  schedule();
  void tick();

  const tree = vscode.window.createTreeView("sulciCache.calls", { treeDataProvider: view });

  const pythonFromExtension = async (): Promise<string | undefined> => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    return vscode.commands.executeCommand<string>("python.interpreterPath", folder ? { workspaceFolder: folder.uri.fsPath } : undefined);
  };

  const sulciVersion = (python: string, cwd: string) =>
    new Promise<string | undefined>((resolve) => {
      execFile(python, ["-c", CHECK_SCRIPT], { cwd, timeout: 60000 }, (err, stdout) => resolve(err ? undefined : stdout.trim()));
    });

  const start = async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      void vscode.window.showErrorMessage("Open your app's folder first: Sulci keeps its files in that folder's .sulci directory.");
      return;
    }
    if (execution) {
      void vscode.window.showInformationMessage("Sulci is already running.");
      return;
    }
    const { port, pythonPath } = config();
    const probe = await feed.poll();
    if (probe.state !== "not-running") {
      void vscode.window.showInformationMessage(`Something is already answering on port ${port}; Sulci is watching it. Stop it, or set sulciCache.port, to start a new one.`);
      return;
    }
    const { python, source } = await choosePython(pythonPath, pythonFromExtension);
    const v = await sulciVersion(python, folder.uri.fsPath);
    if (!v || !atLeast(v, MIN_SULCI)) {
      const pick = await vscode.window.showErrorMessage(
        `${v ? `sulci ${v} is` : "sulci with the proxy is not"} installed for ${python} (${source}). Sulci needs ${MIN_SULCI} or later: ${INSTALL_LINE}`,
        "Copy the install command",
      );
      if (pick) await vscode.env.clipboard.writeText(`"${python}" -m ${INSTALL_LINE}`);
      return;
    }
    const dir = path.join(folder.uri.fsPath, ".sulci");
    fs.mkdirSync(dir, { recursive: true });
    const ignore = path.join(dir, ".gitignore");
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, SELF_IGNORE);
    const task = new vscode.Task(
      { type: "sulci-cache", name: TASK_NAME },
      folder,
      TASK_NAME,
      "Sulci",
      new vscode.ProcessExecution(python, proxyArgs(port), { cwd: folder.uri.fsPath }),
    );
    task.isBackground = true;
    task.presentationOptions = { reveal: vscode.TaskRevealKind.Silent, panel: vscode.TaskPanelKind.Dedicated };
    feed = new Feed(`http://127.0.0.1:${port}`, fetchJson);
    counts.reset();
    view.clear();
    execution = await vscode.tasks.executeTask(task);
    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: "Starting Sulci (observe). The first start downloads the embedding model." },
      async () => {
        for (let i = 0; i < 300 && execution; i++) {
          if ((await feed.poll()).state === "running") return;
          await new Promise((r) => setTimeout(r, 1000));
        }
      },
    );
    if (feed.state === "running") {
      void vscode.window.showInformationMessage(`Sulci is observing on port ${port}. Point your app's base URL at http://127.0.0.1:${port}/v1 (OpenAI) or http://127.0.0.1:${port} (Anthropic) and run it.`);
    } else if (execution) {
      void vscode.window.showErrorMessage("Sulci didn't start within 5 minutes. Its output is in the terminal named \"" + TASK_NAME + "\".");
    }
  };

  const stop = async () => {
    if (!execution) {
      void vscode.window.showInformationMessage("Sulci isn't running from this window.");
      return;
    }
    execution.terminate();
    execution = undefined;
  };

  context.subscriptions.push(
    view,
    tree,
    status,
    { dispose: () => timer && clearInterval(timer) },
    vscode.tasks.onDidEndTaskProcess((e) => {
      if (execution && e.execution === execution) {
        execution = undefined;
        if (e.exitCode) void vscode.window.showErrorMessage(`Sulci stopped (exit ${e.exitCode}). Its output is in the terminal named "${TASK_NAME}".`);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("sulciCache.port")) {
        feed = new Feed(`http://127.0.0.1:${config().port}`, fetchJson);
        counts.reset();
        view.clear();
      }
    }),
    vscode.commands.registerCommand("sulci-cache.about", async () => {
      const text = aboutText(version, vscode.env.appName);
      void vscode.window.showInformationMessage(text);
      return text;
    }),
    vscode.commands.registerCommand("sulci-cache.start", start),
    vscode.commands.registerCommand("sulci-cache.stop", stop),
    // For the integration tests only (hidden from the Command Palette): what the view and the status bar show.
    vscode.commands.registerCommand("sulci-cache._state", async () => {
      await tick();   // finish any poll already running,
      await tick();   // then read once more, so the answer reflects the proxy as it is now
      return { status: status.text, rows: view.rows(), state: feed.state, total: counts.total };
    }),
  );
}

export function deactivate(): void {}
