import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";

// dt-0006: GitHub runs JavaScript actions on the Node version each one declares, and warns while an action still
// declares Node 20 (Release run #1 warned for upload-artifact@v4 and download-artifact@v4). This is the first major
// of each action the workflows use that runs on Node 24; the kit's verify reads it from each action's action.yml.
// An action not listed here fails the test, so a new one is checked before it is added.
export const FIRST_NODE24_MAJOR: Record<string, number> = {
  "actions/checkout": 5,
  "actions/setup-node": 5,
  "actions/setup-python": 6,
  "actions/cache": 5,
  "actions/upload-artifact": 6,
  "actions/download-artifact": 7,
};

const workflows = path.resolve(__dirname, "../../../../.github/workflows");
const read = (f: string) => fs.readFileSync(path.join(workflows, f), "utf8");
const uses = (text: string) => [...text.matchAll(/^\s*(?:-\s+)?uses:\s*([^@\s]+)@(\S+)/gm)].map((m) => ({ action: m[1], ref: m[2] }));

describe("workflows", () => {
  it("are ci.yml and release.yml", () => {
    assert.deepEqual(fs.readdirSync(workflows).sort(), ["ci.yml", "release.yml"]);
  });

  for (const f of ["ci.yml", "release.yml"]) {
    it(`${f} uses only actions that run on Node 24`, () => {
      const found = uses(read(f));
      assert.ok(found.length > 0, "no uses: lines found");
      for (const { action, ref } of found) {
        const first = FIRST_NODE24_MAJOR[action];
        assert.ok(first !== undefined, `${action} is not in FIRST_NODE24_MAJOR: check its action.yml, then add it`);
        const m = /^v(\d+)$/.exec(ref);
        assert.ok(m, `${action}@${ref}: use a major tag (vN)`);
        assert.ok(Number(m[1]) >= first, `${action}@${ref} runs on Node 20; v${first} or later runs on Node 24`);
      }
    });
  }

  it("ci.yml hands the package over with the same artifact actions release.yml publishes with", () => {
    const pick = (f: string) =>
      uses(read(f))
        .filter((u) => /artifact$/.test(u.action))
        .map((u) => `${u.action}@${u.ref}`)
        .sort();
    assert.deepEqual(pick("ci.yml"), pick("release.yml"));
    assert.equal(pick("release.yml").length, 2);
  });
});
