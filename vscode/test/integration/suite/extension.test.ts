import * as assert from "node:assert/strict";
import * as vscode from "vscode";

describe("Sulci Cache in VS Code", () => {
  it("is installed under sulci-labs.sulci-cache and activates", async () => {
    const ext = vscode.extensions.getExtension("sulci-labs.sulci-cache");
    assert.ok(ext, "extension sulci-labs.sulci-cache not found");
    await ext.activate();
    assert.equal(ext.isActive, true);
  });
  it("runs Sulci: About", async () => {
    const text = await vscode.commands.executeCommand<string>("sulci-cache.about");
    assert.match(text, /^Sulci Cache \d+\.\d+\.\d+ \(preview\) in /);
  });
  it("registers every command it contributes", async () => {
    const ext = vscode.extensions.getExtension("sulci-labs.sulci-cache")!;
    const contributed = (ext.packageJSON.contributes.commands as Array<{ command: string }>).map((c) => c.command);
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.deepEqual(contributed.filter((c) => !registered.has(c)), []);
  });
  it("tags the Savings preview link with this editor", async () => {
    const link = await vscode.commands.executeCommand<string>("sulci-cache._savingsLink");
    assert.equal(link, "https://dashboard.sulci.io/savings-preview?utm_source=vscode&utm_medium=extension");
  });
});
