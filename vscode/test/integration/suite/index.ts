import * as path from "node:path";
import Mocha from "mocha";

export async function run(): Promise<void> {
  const mocha = new Mocha({ ui: "bdd", timeout: 60000, color: true });
  mocha.addFile(path.resolve(__dirname, "extension.test.js"));
  mocha.addFile(path.resolve(__dirname, "feed.test.js"));
  mocha.addFile(path.resolve(__dirname, "setup.test.js"));
  mocha.addFile(path.resolve(__dirname, "tasks.test.js"));
  await new Promise<void>((resolve, reject) => {
    mocha.run((failures) => (failures ? reject(new Error(`${failures} test(s) failed`)) : resolve()));
  });
}
