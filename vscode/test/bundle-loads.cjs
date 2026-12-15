// SPDX-License-Identifier: Apache-2.0
// dt-0003 v2: load the built bundle the way VS Code does (require), with a stand-in "vscode" module, before any editor
// is downloaded. Catches a dependency the bundle can't carry (jsonc-parser's UMD build did exactly that).
const Module = require("node:module");
const path = require("node:path");
const stub = new Proxy(function () {}, { get: () => stub, apply: () => stub, construct: () => stub });
const load = Module._load;
Module._load = function (request, ...rest) {
  return request === "vscode" ? stub : load.call(this, request, ...rest);
};
const ext = require(path.resolve(__dirname, "../dist/extension.js"));
if (typeof ext.activate !== "function" || typeof ext.deactivate !== "function") {
  console.error("BUNDLE FAILED: dist/extension.js loads but has no activate/deactivate");
  process.exit(1);
}
console.log("BUNDLE OK: dist/extension.js loads and exports activate and deactivate");
