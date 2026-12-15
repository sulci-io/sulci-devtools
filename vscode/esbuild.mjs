// Bundles the extension into one file, dist/extension.js. `vscode` is provided by the editor at run time.
import { build } from "esbuild";

await build({
  entryPoints: ["src/extension.ts"],
  bundle: true,
  outfile: "dist/extension.js",
  external: ["vscode"],
  format: "cjs",
  platform: "node",
  // dt-0003 v2: prefer a package's ES-module entry. jsonc-parser's "main" is a UMD build that requires "./impl/format"
  // at run time, which a bundle can't follow: the extension then fails to load (seen on the laptop, 12-15 12:08).
  mainFields: ["module", "main"],
  target: "node20",
  sourcemap: false,
  minify: false,
  logLevel: "info",
});
