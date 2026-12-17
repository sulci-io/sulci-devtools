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
import { CHECK_SCRIPT, INSTALL_LINE, MIN_SULCI, Mode, ObserveTool, OBSERVE_FILE, SELF_IGNORE, SUMMARY_FILE, atLeast,
  choosePython, observeArgs, plural, proxyArgs, pythonSourceWords, revealLabel } from "./launch";
import { SAVINGS_PREVIEW, tagLink } from "./links";
import { taskDefinition } from "./tasks";
import { OneAtATime, waitFor } from "./wait";
import { advise, Finding, scanText } from "./scan";
import { configsFor, propose } from "./setup";

const TASK_NAMES: Record<Mode, string> = { observe: "Sulci proxy (observe)", serve: "Sulci proxy (serving)" };
const PROPOSED = "sulci-proposed";
const SOURCES = "**/*.{py,js,mjs,cjs,ts,mts,cts,jsx,tsx}";
const SKIP = "**/{node_modules,.venv,venv,env,.env,dist,build,out,.git,.sulci,site-packages,__pycache__,.vscode-test}/**";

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
  const output = vscode.window.createOutputChannel("Sulci");
  const proposed = new Map<string, string>();
  const ownsProxy = (v: boolean) => {
    void vscode.commands.executeCommand("setContext", "sulciCache.ownsProxy", v);
    void vscode.commands.executeCommand("setContext", "sulciCache.serving", v && mode === "serve");
  };
  ownsProxy(false);
  status.command = "sulciCache.calls.focus";
  let feed = new Feed(`http://127.0.0.1:${config().port}`, fetchJson);
  let execution: vscode.TaskExecution | undefined;
  // dt-0004 v3: one start, stop or switch at a time (a second click on Start used to start two proxies).
  const oneAtATime = new OneAtATime();
  const log = (line: string) => output.appendLine(`${new Date().toISOString()} ${line}`);
  const answering = async (port: number) =>
    (await new Feed(`http://127.0.0.1:${port}`, fetchJson).poll()).state !== "not-running";
  let mode: Mode = "observe";
  const toolRuns = new Map<vscode.TaskExecution, ObserveTool>();
  let timer: NodeJS.Timeout | undefined;
  let inflight: Promise<void> | undefined;

  // One poll at a time: a caller arriving during a poll shares it (the 1 s timer and the commands both poll).
  const tick = (): Promise<void> => (inflight ??= poll().finally(() => (inflight = undefined)));
  const poll = async () => {
    {
      const r = await feed.poll();
      if (r.notices.some((n) => n.startsWith("The proxy restarted"))) {
        counts.reset();
        view.newRun();
      }
      counts.add(r.newCalls, r.observing);
      view.add(r.newCalls, r.notices, r.observing);
      const port = config().port;
      if (r.state === "running") {
        view.setBanner(
          counts.total ? undefined : `${r.observing ? "Observing" : "Serving"} on port ${port}: run your app`,
          `Sulci is ${r.observing ? "observing" : "serving"} on port ${port}. Run your app with its base URL set to http://127.0.0.1:${port}/v1 (OpenAI) or http://127.0.0.1:${port} (Anthropic), and each call appears here.`,
        );
        status.text = `$(eye) ${counts.text(r.observing)}`;
        status.tooltip = "Counts since this window started watching. Click for each call.";
        status.show();
      } else if (r.state === "feed-off") {
        view.setBanner(`Port ${port}: the call list is off`, `A proxy is running on port ${port}, but its call list is off (--calls 0).`);
        status.hide();
      } else if (r.state === "too-old") {
        view.setBanner(`Port ${port}: sulci is older than ${MIN_SULCI}`, `A proxy is running on port ${port}, but its sulci is older than ${MIN_SULCI}, which has no call list.`);
        status.hide();
      } else {
        // dt-0003: empty when nothing ran yet, so the view's welcome (Set up / Start buttons) shows.
        view.setBanner(view.rows().length ? "Not running: start Sulci to see new calls" : undefined);
        status.hide();
      }
    }
  };
  // dt-0004 v2: every second while the Calls view is visible, every 5 s otherwise (each poll is a line in the proxy's log).
  let every = 5000;
  const schedule = () => {
    if (timer) clearInterval(timer);
    timer = setInterval(() => void tick(), every);
  };
  const tree = vscode.window.createTreeView("sulciCache.calls", { treeDataProvider: view });
  every = tree.visible ? 1000 : 5000;
  schedule();
  void tick();
  context.subscriptions.push(tree.onDidChangeVisibility((e) => {
    every = e.visible ? 1000 : 5000;
    schedule();
    if (e.visible) void tick();
  }));

  const pythonFromExtension = async (): Promise<string | undefined> => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    return vscode.commands.executeCommand<string>("python.interpreterPath", folder ? { workspaceFolder: folder.uri.fsPath } : undefined);
  };

  const sulciVersion = (python: string, cwd: string) =>
    new Promise<string | undefined>((resolve) => {
      execFile(python, ["-c", CHECK_SCRIPT], { cwd, timeout: 60000 }, (err, stdout) => resolve(err ? undefined : stdout.trim()));
    });

  const start = async (want: Mode = "observe") => {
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
      log(`start: port ${port} already answers (${probe.state}); watching it, not starting`);
      void vscode.window.showInformationMessage(`Something is already answering on port ${port}; Sulci is watching it. Stop it, or set sulciCache.port, to start a new one.`);
      return;
    }
    const { python, source } = await choosePython(pythonPath, pythonFromExtension);
    log(`start: python ${python} (${pythonSourceWords(source)})`);
    const v = await sulciVersion(python, folder.uri.fsPath);
    log(`start: sulci ${v ?? "not found"} for that python`);
    if (!v || !atLeast(v, MIN_SULCI)) {
      const cmd = `"${python}" -m ${INSTALL_LINE}`;
      const pick = await vscode.window.showErrorMessage(
        `${v ? `sulci ${v} is` : "sulci with the proxy is not"} installed for ${python}, from ${pythonSourceWords(source)}. Sulci needs ${MIN_SULCI} or later.`,
        "Put the install command in a terminal",
        "Copy the install command",
      );
      if (pick === "Copy the install command") await vscode.env.clipboard.writeText(cmd);
      if (pick === "Put the install command in a terminal") {
        // dt-0003: typed into a terminal the user can see, and NOT run: the user reads it and presses Enter.
        const t = vscode.window.createTerminal({ name: "Install sulci", cwd: folder.uri });
        t.show();
        t.sendText(cmd, false);
      }
      return;
    }
    const dir = path.join(folder.uri.fsPath, ".sulci");
    fs.mkdirSync(dir, { recursive: true });
    const ignore = path.join(dir, ".gitignore");
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, SELF_IGNORE);
    mode = want;
    const name = TASK_NAMES[mode];
    const task = new vscode.Task(
      taskDefinition(mode === "serve" ? "proxy-serve" : "proxy-observe"),
      folder,
      name,
      "Sulci",
      new vscode.ProcessExecution(python, proxyArgs(port, mode), { cwd: folder.uri.fsPath }),
    );
    task.isBackground = true;
    task.presentationOptions = { reveal: vscode.TaskRevealKind.Silent, panel: vscode.TaskPanelKind.Dedicated };
    feed = new Feed(`http://127.0.0.1:${port}`, fetchJson);
    counts.reset();
    view.newRun();
    execution = await vscode.tasks.executeTask(task);
    ownsProxy(true);
    log(`start: started the proxy (${mode}) on port ${port}`);
    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: `Starting Sulci (${mode === "serve" ? "serving" : "observe"}). The first start downloads the embedding model.` },
      async () => {
        for (let i = 0; i < 300 && execution; i++) {
          if ((await feed.poll()).state === "running") return;
          await new Promise((r) => setTimeout(r, 1000));
        }
      },
    );
    if (feed.state === "running") {
      void vscode.window.showInformationMessage(`Sulci is ${mode === "serve" ? "serving answers from the cache" : "observing"} on port ${port}. Point your app's base URL at http://127.0.0.1:${port}/v1 (OpenAI) or http://127.0.0.1:${port} (Anthropic) and run it.`);
    } else if (execution) {
      void vscode.window.showErrorMessage(`Sulci didn't start within 5 minutes. Its output is in the terminal named "${name}".`);
    }
  };

  const stop = async (): Promise<boolean> => {
    // dt-0003: the title bar shows Stop only while this window's proxy runs; from the Command Palette, say so once.
    if (!execution) {
      void vscode.window.showInformationMessage("Sulci isn't running from this window. A proxy started elsewhere is stopped where it was started.");
      return false;
    }
    const ending = execution;
    const ended = new Promise<void>((resolve) => {
      const sub = vscode.tasks.onDidEndTaskProcess((e) => {
        if (e.execution === ending) {
          sub.dispose();
          resolve();
        }
      });
      setTimeout(() => {
        sub.dispose();
        resolve();
      }, 10000);
    });
    const { port } = config();
    const t0 = Date.now();
    log(`stop: stopping the proxy on port ${port}`);
    execution.terminate();
    execution = undefined;
    ownsProxy(false);
    view.newRun();
    await ended;
    log(`stop: task ended after ${Date.now() - t0} ms`);
    // dt-0004 v3: the task's end is not the port's release. Wait until nothing answers on the port,
    // so a start that follows (switching to serve or observe) doesn't find the old proxy still there.
    const free = await waitFor(async () => !(await answering(port)), 30000);
    log(`stop: port ${port} ${free ? "free" : "STILL ANSWERING"} after ${Date.now() - t0} ms`);
    if (!free) {
      void vscode.window.showErrorMessage(`Sulci stopped its proxy, but something still answers on port ${port} after 30 seconds. Its terminal may still be open: close it, then start Sulci again.`);
    }
    return free;
  };

  // dt-0004: switching restarts this window's proxy in the other mode, on the same cache, after asking (to serve).
  const switchTo = async (want: Mode) => {
    if (want === "serve") {
      const ok = await vscode.window.showWarningMessage(
        "Serve answers from the cache? Your app will get a stored answer whenever Sulci matches a question, without calling your model. Rate and report the observe run first, so you know what it would serve.",
        { modal: true },
        "Serve from the cache",
      );
      if (ok !== "Serve from the cache") return;
    }
    if (execution && !(await stop())) return;
    await start(want);
  };

  // dt-0004: the observe tools, run as visible tasks in the workspace, exactly as the walked editor recipe ran them.
  const runTool = async (tool: ObserveTool) => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      void vscode.window.showErrorMessage("Open your app's folder first.");
      return;
    }
    if (!fs.existsSync(path.join(folder.uri.fsPath, OBSERVE_FILE))) {
      void vscode.window.showInformationMessage("There's no observe run in this folder yet: start Sulci (observe) and run your app first.");
      return;
    }
    if (tool === "forget") {
      const ok = await vscode.window.showWarningMessage(
        "Delete every observed question and answer in .sulci/observe.db? The counts stay, so Report and Summary still work; Rate needs the text.",
        { modal: true },
        "Delete the text",
      );
      if (ok !== "Delete the text") return;
    }
    const { python } = await choosePython(config().pythonPath, pythonFromExtension);
    const label = { status: "status", rate: "rate would-be hits", report: "report", summary: "summary (for the dashboard)", forget: "forget questions and answers" }[tool];
    const task = new vscode.Task(
      taskDefinition(`observe-${tool}`),
      folder,
      `Sulci: observe ${label}`,
      "Sulci",
      new vscode.ProcessExecution(python, observeArgs(tool), { cwd: folder.uri.fsPath }),
    );
    task.presentationOptions = { reveal: vscode.TaskRevealKind.Always, focus: tool === "rate", panel: vscode.TaskPanelKind.Dedicated };
    toolRuns.set(await vscode.tasks.executeTask(task), tool);
  };

  // dt-0004: conversion point 1. Once per summary written: the priced view is the dashboard's, signed in.
  const offerSavingsPreview = async (folder: vscode.WorkspaceFolder) => {
    const pick = await vscode.window.showInformationMessage(
      `Wrote ${SUMMARY_FILE}: numbers only, no questions or answers. To see this run priced with your own model's prices, import it under Savings preview in the Sulci dashboard (you sign in there).`,
      "Open Savings preview",
      "Show the file",
      revealLabel(process.platform),
    );
    if (pick === "Open Savings preview") await vscode.env.openExternal(vscode.Uri.parse(tagLink(SAVINGS_PREVIEW, vscode.env.appName)));
    if (pick === "Show the file") await vscode.window.showTextDocument(vscode.Uri.joinPath(folder.uri, SUMMARY_FILE));
    if (pick === revealLabel(process.platform)) {
      await vscode.commands.executeCommand("revealFileInOS", vscode.Uri.joinPath(folder.uri, SUMMARY_FILE));
    }
  };

  const setup = async (opts?: { apply?: boolean }) => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      void vscode.window.showErrorMessage("Open your app's folder first.");
      return undefined;
    }
    const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, SOURCES), SKIP, 2000);
    const findings: Finding[] = [];
    for (const f of files) {
      try {
        const bytes = await vscode.workspace.fs.readFile(f);
        if (bytes.byteLength > 512 * 1024) continue;
        findings.push(...scanText(vscode.workspace.asRelativePath(f, false), Buffer.from(bytes).toString("utf8")));
      } catch {
        // unreadable: skip
      }
    }
    const advice = advise(findings);
    output.clear();
    output.appendLine(`Sulci: Set up this project (${folder.name}): read ${plural(files.length, "source file")} on this machine.`);
    for (const l of advice.lines) output.appendLine(`  • ${l}`);
    const langs = { python: files.some((f) => f.path.endsWith(".py")), node: files.some((f) => !f.path.endsWith(".py")) };
    const target = vscode.Uri.joinPath(folder.uri, ".vscode", "launch.json");
    let existing: string | undefined;
    try {
      existing = Buffer.from(await vscode.workspace.fs.readFile(target)).toString("utf8");
    } catch {
      existing = undefined;
    }
    let p;
    try {
      p = propose(existing, configsFor(config().port, langs));
    } catch (e) {
      void vscode.window.showErrorMessage(String((e as Error).message));
      return undefined;
    }
    const result = { ok: advice.ok, advice: advice.lines, added: p.added, applied: false, path: target.fsPath };
    if (!p.changed) {
      output.appendLine("  • .vscode/launch.json already has Sulci's configurations: nothing to change.");
      output.show(true);
      return result;
    }
    let apply = opts?.apply === true;
    if (!apply) {
      output.show(true);
      const key = `${Date.now()}`;
      proposed.set(key, p.text);
      const right = vscode.Uri.from({ scheme: PROPOSED, path: "/launch.json", query: key });
      const left = existing === undefined ? vscode.Uri.from({ scheme: PROPOSED, path: "/empty.json", query: "empty" }) : target;
      await vscode.commands.executeCommand("vscode.diff", left, right, `.vscode/launch.json: what Sulci would change`);
      const warn = advice.ok ? "" : " Note the warnings in the Sulci output: part of this app can't go through the proxy yet.";
      const pick = await vscode.window.showInformationMessage(
        `Add ${p.added.length === 1 ? "this launch configuration" : "these launch configurations"} to .vscode/launch.json? Nothing else is changed.${warn}`,
        { modal: true },
        "Add",
      );
      apply = pick === "Add";
      proposed.delete(key);
    }
    if (!apply) return result;
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(folder.uri, ".vscode"));
    await vscode.workspace.fs.writeFile(target, Buffer.from(p.text, "utf8"));
    result.applied = true;
    // dt-0004: the proposal's diff tab is done: close it and show the file as written.
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        const input = tab.input as { modified?: vscode.Uri } | undefined;
        if (input?.modified?.scheme === PROPOSED) await vscode.window.tabGroups.close(tab);
      }
    }
    if (!opts?.apply) await vscode.window.showTextDocument(target, { preview: false });
    output.appendLine(`  • Added to .vscode/launch.json: ${p.added.join(", ")}. Start Sulci (observe), open the file that starts your app, and run it from Run and Debug.`);
    return result;
  };

  context.subscriptions.push(
    output,
    vscode.workspace.registerTextDocumentContentProvider(PROPOSED, {
      provideTextDocumentContent: (uri) => (uri.query === "empty" ? "" : proposed.get(uri.query) ?? ""),
    }),
    vscode.commands.registerCommand("sulci-cache.setup", setup),
    view,
    tree,
    status,
    { dispose: () => timer && clearInterval(timer) },
    vscode.tasks.onDidEndTaskProcess((e) => {
      const tool = toolRuns.get(e.execution);
      if (tool) {
        toolRuns.delete(e.execution);
        const folder = vscode.workspace.workspaceFolders?.[0];
        if (tool === "summary" && e.exitCode === 0 && folder) void offerSavingsPreview(folder);
      }
      if (execution && e.execution === execution) {
        execution = undefined;
        ownsProxy(false);
        view.newRun();
        if (e.exitCode) void vscode.window.showErrorMessage(`Sulci stopped (exit ${e.exitCode}). Its output is in the terminal named "${TASK_NAMES[mode]}".`);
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
    vscode.commands.registerCommand("sulci-cache.start", () => oneAtATime.run(() => start("observe"))),
    vscode.commands.registerCommand("sulci-cache.serve", () => oneAtATime.run(() => switchTo("serve"))),
    vscode.commands.registerCommand("sulci-cache.observe", () => oneAtATime.run(() => switchTo("observe"))),
    vscode.commands.registerCommand("sulci-cache.status", () => runTool("status")),
    vscode.commands.registerCommand("sulci-cache.rate", () => runTool("rate")),
    vscode.commands.registerCommand("sulci-cache.report", () => runTool("report")),
    vscode.commands.registerCommand("sulci-cache.summary", () => runTool("summary")),
    vscode.commands.registerCommand("sulci-cache.forget", () => runTool("forget")),
    // For the tests only: the link the Savings preview button opens in this editor.
    vscode.commands.registerCommand("sulci-cache._savingsLink", () => tagLink(SAVINGS_PREVIEW, vscode.env.appName)),
    vscode.commands.registerCommand("sulci-cache.stop", () => oneAtATime.run(stop)),
    // For the integration tests only (hidden from the Command Palette): what the view and the status bar show.
    vscode.commands.registerCommand("sulci-cache._state", async () => {
      await tick();   // finish any poll already running,
      await tick();   // then read once more, so the answer reflects the proxy as it is now
      return { status: status.text, rows: view.rows(), state: feed.state, total: counts.total };
    }),
  );
}

export function deactivate(): void {}
