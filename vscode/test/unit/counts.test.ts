import * as assert from "node:assert/strict";
import { Counts, kindOf } from "../../src/counts";
import { rowFor } from "../../src/rows";
import type { CallRecord } from "../../src/feed";

const base: CallRecord = { seq: 1, at: "2026-12-15T13:12:32.949Z", route: "/v1/chat/completions", model: "gpt-4o-mini",
  cache: "miss", reason: null, observe: null, similarity: null, status: 200, ms: 7849,
  scoped: { session: false, user: false, tenant: false } };
const c = (o: Partial<CallRecord>): CallRecord => ({ ...base, ...o });

describe("counts and rows", () => {
  it("classifies serving calls as the laptop walk of 12-15 saw them", () => {
    const walk = [c({ cache: "miss" }), c({ cache: "hit", similarity: 1 }), c({ cache: "hit", similarity: 0.973 }),
      c({ cache: "miss-followup", reason: "not_first_turn" }), c({ cache: "bypass" }),
      c({ cache: "miss-uncacheable", reason: "finish_length" })];
    assert.deepEqual(walk.map((x) => kindOf(x, false)), ["miss", "hit", "hit", "skipped", "skipped", "miss"]);
    const n = new Counts();
    n.add(walk, false);
    assert.equal(n.text(false), "Sulci serving · 6 calls · 2 hit · 2 miss · 2 skipped");
  });
  it("uses the observe verdict when observing", () => {
    const n = new Counts();
    n.add([c({ observe: "would-miss" }), c({ observe: "would-hit" }), c({ observe: "would-refuse" }),
      c({ cache: "bypass" })], true);
    assert.equal(n.text(true), "Sulci observe · 4 calls · 1 would-hit · 1 would-miss · 1 would-refuse · 1 skipped");
  });
  it("counts provider errors apart (a 503, a 401, a refusal)", () => {
    assert.equal(kindOf(c({ status: 503 }), true), "error");
    assert.equal(kindOf(c({ status: 401, observe: "would-miss" }), true), "error");
    assert.equal(kindOf(c({ cache: "refused", status: 400 }), false), "error");
    const n = new Counts();
    n.add([c({ status: 503 })], false);
    assert.equal(n.text(false), "Sulci serving · 1 call · 1 error");
  });
  it("shows counts only: no percentage and no money", () => {
    const n = new Counts();
    n.add([c({ cache: "hit" }), c({ cache: "miss" })], false);
    assert.doesNotMatch(n.text(false), /%|\$|saved|cost/i);
  });
  it("builds a row without any text from the call", () => {
    const r = rowFor(c({ cache: "miss-uncacheable", reason: "identifier_guard", model: "gemini-3.8-flash" }), false);
    assert.equal(r.label, "miss · gemini-3.8-flash");
    assert.match(r.tooltip, /names a code or number/);
    const h = rowFor(c({ cache: "hit", similarity: 0.973, ms: 24 }), false);
    assert.match(h.description, /^similarity 0\.973 · 24 ms · /);
  });
  it("dt-0007: a row whose answer wasn't stored says so first, and the tooltip explains an observed would-hit", () => {
    const r = rowFor(c({ observe: "would-hit", cache: "miss-uncacheable", reason: "identifier_guard", similarity: 0.945, ms: 4655 }), true);
    assert.match(r.description, /^not stored \(identifier_guard\) · similarity 0\.945 · model 4655 ms · /);
    assert.doesNotMatch(r.description, / · identifier_guard$/);
    assert.match(r.tooltip, /would-hit is the earlier stored answer/);
    assert.match(r.tooltip, /IPv6/);                                       // dt-0011: 2FA is a term since sulci 1.15.0
    assert.doesNotMatch(r.tooltip, /stored or served/);
    const e = rowFor(c({ observe: "would-hit", cache: "miss-uncacheable", reason: "identifier_guard" }), true, true);
    assert.match(e.description, /^earlier run · not stored \(identifier_guard\) · /);
    // a stored would-hit is unchanged
    const s = rowFor(c({ observe: "would-hit", cache: "miss", similarity: 0.973, ms: 7115 }), true);
    assert.match(s.description, /^similarity 0\.973 · model 7115 ms · /);
    assert.doesNotMatch(s.tooltip, /wasn't stored/);
  });
  it("labels the time as the model's when observing, and marks an earlier run", () => {
    const o = rowFor(c({ observe: "would-hit", similarity: 0.973, ms: 7115 }), true);
    assert.match(o.description, /^similarity 0\.973 · model 7115 ms · /);
    assert.match(o.tooltip, /every call goes to your model/);
    const e = rowFor(c({ observe: "would-miss" }), true, true);
    assert.match(e.description, /^earlier run · /);
  });
});
