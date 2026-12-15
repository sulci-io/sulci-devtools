import * as assert from "node:assert/strict";
import { configsFor, NODE_NAME, propose, PY_NAME } from "../../src/setup";

describe("the proposed launch.json", () => {
  it("creates one when there is none, with both base URLs on 127.0.0.1", () => {
    const p = propose(undefined, configsFor(8787, { python: true, node: false }));
    const doc = JSON.parse(p.text);
    assert.deepEqual(p.added, [PY_NAME]);
    assert.equal(doc.configurations[0].type, "debugpy");
    assert.equal(doc.configurations[0].program, "${file}");
    assert.deepEqual(doc.configurations[0].env,
      { OPENAI_BASE_URL: "http://127.0.0.1:8787/v1", ANTHROPIC_BASE_URL: "http://127.0.0.1:8787" });
  });
  it("adds to an existing one without losing its comments or configurations", () => {
    const before = '{\n  // my launch file\n  "version": "0.2.0",\n  "configurations": [\n    { "name": "Mine", "type": "node", "request": "launch" }, // keep\n  ]\n}\n';
    const p = propose(before, configsFor(9000, { python: true, node: true }));
    assert.match(p.text, /\/\/ my launch file/);
    assert.match(p.text, /\/\/ keep/);
    assert.match(p.text, /"name": "Mine"/);
    assert.deepEqual(p.added, [PY_NAME, NODE_NAME]);
    assert.match(p.text, /127\.0\.0\.1:9000\/v1/);
  });
  it("changes nothing when Sulci's configurations are already there", () => {
    const once = propose(undefined, configsFor(8787, { python: true, node: false }));
    const twice = propose(once.text, configsFor(8787, { python: true, node: false }));
    assert.equal(twice.changed, false);
    assert.equal(twice.text, once.text);
  });
  it("refuses a launch.json it can't read, rather than overwrite it", () => {
    assert.throws(() => propose('{ "configurations": [ }', configsFor(8787, { python: true, node: false })), /can't be read/);
  });
});
