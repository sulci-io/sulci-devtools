import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";

// dt-0005: the release depends on names stored outside this repository. The VS Code Marketplace's Trusted Publishing
// policy and Open VSX's trusted publisher accept a publish only from owner sulci-io, repository sulci-devtools,
// workflow release.yml and environment release; the listing is publisher sulci-labs, extension sulci-cache. A rename
// here would fail at publish time, after approval. These tests fail it first.
const root = path.resolve(__dirname, "../../..");
const repo = path.resolve(root, "..");
const read = (p: string) => fs.readFileSync(p, "utf8");
const pkg = JSON.parse(read(path.join(root, "package.json")));
// Read inside the test, so that a missing release.yml fails that test rather than the whole file.
const workflow = () => read(path.join(repo, ".github", "workflows", "release.yml"));

describe("release", () => {
  it("is the listing the registries know: sulci-labs.sulci-cache, public, with an icon", () => {
    assert.equal(pkg.publisher, "sulci-labs");
    assert.equal(pkg.name, "sulci-cache");
    assert.equal(pkg.displayName, "Sulci Cache");
    assert.equal(pkg.private, undefined, "a private extension can't be published");
    assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
    assert.equal(pkg.license, "Apache-2.0");
    assert.equal(pkg.icon, "media/icon.png");
  });

  it("ships a 256×256 PNG icon and the NOTICE, and lets them into the package", () => {
    const icon = fs.readFileSync(path.join(root, "media", "icon.png"));
    assert.deepEqual([...icon.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "a PNG");
    assert.equal(icon.readUInt32BE(16), 256, "width");
    assert.equal(icon.readUInt32BE(20), 256, "height");
    assert.equal(read(path.join(root, "NOTICE")), read(path.join(repo, "NOTICE")), "vscode/NOTICE is a copy of NOTICE");
    assert.match(read(path.join(root, "NOTICE")), /trademarks\s+of Sulci Labs Inc\./);
    const ignore = read(path.join(root, ".vscodeignore")).split(/\r?\n/);
    for (const f of ["!media/icon.png", "!NOTICE", "!README.md", "!CHANGELOG.md", "!LICENSE"]) assert.ok(ignore.includes(f), f);
  });

  it("has a CHANGELOG entry for the version being released", () => {
    assert.ok(read(path.join(root, "CHANGELOG.md")).includes(`## [${pkg.version}]`), `## [${pkg.version}]`);
  });

  it("publishes from release.yml, on vscode-v* tags, in the release environment, with trusted publishing", () => {
    const w = workflow();
    assert.match(w, /^\s+tags: \["vscode-v\*"\]$/m);
    assert.match(w, /^\s+environment: release$/m);
    assert.match(w, /^\s+id-token: write\b/m);
    assert.match(w, /npx vsce publish --oidc --packagePath release\/sulci-cache\.vsix/);
    assert.match(w, /npx ovsx publish --packagePath release\/sulci-cache\.vsix --trusted-publishing/);
    // No stored tokens: trusted publishing replaces them.
    assert.doesNotMatch(w, /VSCE_PAT|OVSX_PAT|secrets\./);
  });

  it("pins the publishing tools that support trusted publishing", () => {
    assert.equal(pkg.devDependencies["@vscode/vsce"], "4.1.1"); // --oidc
    assert.equal(pkg.devDependencies.ovsx, "1.5.0"); // --trusted-publishing
  });
});
