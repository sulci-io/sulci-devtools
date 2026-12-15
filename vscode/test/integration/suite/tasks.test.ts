import * as assert from "node:assert/strict";
import * as vscode from "vscode";

/** dt-0004 v2: two Sulci tasks of different kinds must run side by side (v1: starting Rate restarted the proxy). */
describe("Sulci tasks", function () {
  this.timeout(30000);

  function longTask(kind: string): vscode.Task {
    const folder = vscode.workspace.workspaceFolders![0];
    // VS Code's own runtime as plain Node, sleeping: stands in for the proxy and for an observe tool.
    return new vscode.Task({ type: "sulci-cache", kind }, folder, `test ${kind}`, "Sulci",
      new vscode.ProcessExecution(process.execPath, ["-e", "setTimeout(() => {}, 20000)"],
        { env: { ELECTRON_RUN_AS_NODE: "1" } }));
  }

  it("runs the proxy task and an observe tool at the same time", async () => {
    await vscode.extensions.getExtension("sulci-labs.sulci-cache")!.activate();
    const a = await vscode.tasks.executeTask(longTask("proxy-observe"));
    await new Promise((r) => setTimeout(r, 1500));
    const b = await vscode.tasks.executeTask(longTask("observe-rate"));
    await new Promise((r) => setTimeout(r, 1500));
    const running = vscode.tasks.taskExecutions.filter((e) => e.task.definition.type === "sulci-cache");
    try {
      assert.ok(running.includes(a), "the first task (the proxy) is no longer running");
      assert.ok(running.includes(b), "the second task did not start");
      assert.equal(running.length, 2);
    } finally {
      a.terminate();
      b.terminate();
    }
  });
});
