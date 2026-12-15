// Downloads VS Code at the lowest version the extension declares and at the current stable, and runs the suite in each.
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, "../../..");
  const extensionTestsPath = path.resolve(__dirname, "./suite/index");
  const versions = (process.env.SULCI_VSCODE_VERSIONS ?? "1.140.0,stable").split(",");
  for (const version of versions) {
    console.log(`── VS Code ${version} ──`);
    await runTests({
      version,
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: ["--disable-extensions", "--disable-workspace-trust"],
    });
  }
}

main().catch((err) => {
  console.error("Integration tests failed:", err);
  process.exit(1);
});
