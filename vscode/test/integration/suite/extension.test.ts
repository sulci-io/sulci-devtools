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
});
