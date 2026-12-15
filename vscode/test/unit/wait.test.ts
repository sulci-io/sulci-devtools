import * as assert from "node:assert/strict";
import { OneAtATime, waitFor } from "../../src/wait";

const noSleep = async () => {};

describe("wait", () => {
  it("returns as soon as the check passes", async () => {
    let n = 0;
    assert.equal(await waitFor(async () => ++n >= 3, 10000, 250, noSleep), true);
    assert.equal(n, 3);
  });
  it("gives up after the timeout, having checked once more at the end", async () => {
    let n = 0;
    assert.equal(await waitFor(async () => (n++, false), 1000, 250, noSleep), false);
    assert.equal(n, 5);   // at 0, 250, 500, 750 and 1000 ms
  });
  it("runs one job at a time and ignores a second click while one runs", async () => {
    const g = new OneAtATime();
    let release!: () => void;
    let starts = 0;
    const job = () => { starts++; return new Promise<string>((r) => { release = () => r("done"); }); };
    const first = g.run(job);
    assert.equal(g.busy, true);
    assert.equal(await g.run(job), undefined);
    release();
    assert.equal(await first, "done");
    assert.equal(starts, 1);
    assert.equal(g.busy, false);
    assert.equal(await g.run(async () => "again"), "again");
  });
  it("is free again after a job fails", async () => {
    const g = new OneAtATime();
    await assert.rejects(g.run(async () => { throw new Error("x"); }));
    assert.equal(g.busy, false);
  });
});
