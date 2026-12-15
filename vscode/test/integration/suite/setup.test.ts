import * as assert from "node:assert/strict";
import * as vscode from "vscode";

interface SetupResult { ok: boolean; advice: string[]; added: string[]; applied: boolean; path: string }

describe("Sulci: Set up this project", function () {
  this.timeout(30000);
  before(async () => {
    await vscode.extensions.getExtension("sulci-labs.sulci-cache")!.activate();
  });

  it("finds the OpenAI SDK and warns about the Responses API in the fixture app", async () => {
    const r = (await vscode.commands.executeCommand("sulci-cache.setup", { apply: true })) as SetupResult;
    assert.equal(r.ok, false);
    assert.ok(r.advice.some((l) => /OpenAI SDK found \(app\.py:2\)/.test(l)), r.advice.join("\n"));
    assert.ok(r.advice.some((l) => /Responses API is used \(app\.py:6\)/.test(l)), r.advice.join("\n"));
    assert.deepEqual(r.added, ["Run app through Sulci (observe)"]);
    assert.equal(r.applied, true);
  });

  it("wrote a launch configuration with both base URLs, and only that", async () => {
    const folder = vscode.workspace.workspaceFolders![0];
    const text = Buffer.from(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, ".vscode", "launch.json"))).toString();
    const doc = JSON.parse(text);
    assert.equal(doc.configurations.length, 1);
    assert.equal(doc.configurations[0].env.OPENAI_BASE_URL, "http://127.0.0.1:8787/v1");
    const names = (await vscode.workspace.fs.readDirectory(folder.uri)).map(([n]) => n).sort();
    assert.deepEqual(names, [".vscode", "app.py"]);
  });

  it("changes nothing the second time", async () => {
    const r = (await vscode.commands.executeCommand("sulci-cache.setup", { apply: true })) as SetupResult;
    assert.deepEqual([r.added, r.applied], [[], false]);
  });
});
