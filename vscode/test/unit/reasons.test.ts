import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { explain, GENERIC, knownCodes } from "../../src/reasons";

const fixture = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../test/fixtures/reasons-1.17.1.json"), "utf8"));

describe("reasons", () => {
  it("has its own sentence for every code sulci 1.17.1 can send, and those of earlier versions", () => {
    const missing = [...(fixture.codes as string[]), ...(fixture.older as string[])].filter((c) => !knownCodes().includes(c));
    assert.deepEqual(missing, []);
  });
  it("words the stream codes (dt-0008), and says which sulci answers streams (dt-0009)", () => {
    assert.ok(!(fixture.codes as string[]).includes("stream"));      // 1.17.0 answers a stream: only older ones send it
    assert.match(explain("stream")!, /This version of sulci doesn't answer streamed calls/);
    assert.match(explain("stream")!, /sulci 1\.17\.1 and later do/);
    assert.match(explain("stream_incomplete")!, /1\.16\.0 and 1\.17\.0 also report this for whole answers.*upgrade to 1\.17\.1/);
    assert.match(explain("identifier_guard")!, /a measurement such as 500g/);
    for (const c of ["stream_incomplete", "stream_too_long", "stream_unreadable"]) assert.match(explain(c)!, /wasn't stored/, c);
    assert.match(explain("stream_new_kind")!, /streamed answer wasn't stored/);
  });
  it("explains nothing for no code", () => {
    assert.equal(explain(null), undefined);
    assert.equal(explain(""), undefined);
  });
  it("falls back by prefix, then to a generic sentence naming the code", () => {
    assert.match(explain("finish_pause")!, /didn't end normally/);
    assert.match(explain("answer_address")!, /personal details/);
    assert.match(explain("context_address")!, /personal details/);
    assert.equal(explain("brand_new"), `${GENERIC} (reason: brand_new)`);
  });
  it("makes no figure claim in any sentence", () => {
    for (const c of knownCodes()) assert.doesNotMatch(explain(c)!, /%|\$|×|\b\d+\s*(ms|x)\b/, c);
  });
});
