import * as assert from "node:assert/strict";
import { atLeast, choosePython, proxyArgs, SELF_IGNORE } from "../../src/launch";

describe("launch", () => {
  it("starts the proxy observing, on this machine only, with its files in .sulci", () => {
    const a = proxyArgs(8787);
    assert.deepEqual(a.slice(0, 2), ["-m", "sulci.proxy"]);
    assert.equal(a[a.indexOf("--host") + 1], "127.0.0.1");
    assert.equal(a[a.indexOf("--port") + 1], "8787");
    assert.ok(a.includes("--observe"));
    assert.equal(a[a.indexOf("--observe-path") + 1], ".sulci/observe.db");
    assert.equal(a[a.indexOf("--db-path") + 1], ".sulci/db");
  });
  it("chooses the setting, then the Python extension's interpreter, then python3", async () => {
    assert.deepEqual(await choosePython("/s/py", async () => "/ext/py"), { python: "/s/py", source: "setting" });
    assert.deepEqual(await choosePython("", async () => "/ext/py"), { python: "/ext/py", source: "python-extension" });
    const d = await choosePython(undefined, async () => { throw new Error("no python extension"); });
    assert.equal(d.source, "default");
  });
  it("compares versions by their leading numbers", () => {
    assert.ok(atLeast("1.13.0", "1.13.0"));
    assert.ok(atLeast("1.14.0rc1", "1.13.0"));
    assert.ok(atLeast("1.13.0+local", "1.13.0"));
    assert.ok(!atLeast("1.12.0", "1.13.0"));
    assert.ok(!atLeast("0.0.0+unknown", "1.13.0"));
  });
  it("makes the .sulci folder ignore itself", () => {
    assert.match(SELF_IGNORE, /^#.*\n\*\n$/);
  });
});
