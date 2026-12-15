// Downloads VS Code at the lowest version the extension declares and at the current stable, and runs the suite in each.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, "../../..");
  const extensionTestsPath = path.resolve(__dirname, "./suite/index");
  const versions = (process.env.SULCI_VSCODE_VERSIONS ?? "1.140.0,stable").split(",");
  for (const version of versions) {
    console.log(`── VS Code ${version} ──`);
    // dt-0003: a fresh copy of the fixture app for each run, opened as the workspace (Set up writes into it).
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "sulci-ws-"));
    fs.cpSync(path.resolve(__dirname, "../../../test/fixtures/workspace"), workspace, { recursive: true });
    await runTests({
      version,
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: [workspace, "--disable-extensions", "--disable-workspace-trust"],
    });
  }
}

main().catch((err) => {
  console.error("Integration tests failed:", err);
  process.exit(1);
});
