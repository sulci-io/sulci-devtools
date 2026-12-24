import * as assert from "node:assert/strict";
import { advise, scanText } from "../../src/scan";

describe("scan and advise", () => {
  it("finds the OpenAI and Anthropic SDKs in Python and JavaScript", () => {
    const f = [
      ...scanText("app.py", "from openai import OpenAI\nimport anthropic\n"),
      ...scanText("index.ts", 'import OpenAI from "openai";\nimport Anthropic from "@anthropic-ai/sdk";\n'),
    ];
    assert.deepEqual(f.map((x) => `${x.kind}@${x.file}:${x.line}`),
      ["openai@app.py:1", "anthropic@app.py:2", "openai@index.ts:1", "anthropic@index.ts:2"]);
    const a = advise(f);
    assert.equal(a.ok, true);
    assert.match(a.lines[0], /OPENAI_BASE_URL/);
  });
  it("warns about the Responses API, which the proxy can't serve", () => {
    const a = advise(scanText("app.py", "from openai import OpenAI\nr = client.responses.create(model='x', input='hi')\n"));
    assert.equal(a.ok, false);
    assert.ok(a.lines.some((l) => /Responses API is used \(app\.py:2\)/.test(l)));
  });
  it("points a Gemini app to the library or --openai-base-url", () => {
    for (const src of ["from google import genai", "import google.genai as g", 'import { GoogleGenAI } from "@google/genai";',
      'base = "https://generativelanguage.googleapis.com/v1beta/openai/"']) {
      const a = advise(scanText("g.py", src));
      assert.equal(a.ok, false, src);
      assert.ok(a.lines.some((l) => /sulci\.llm\.gemini/.test(l)), src);
      // dt-0007: 1.14.0 has --openai-base-url; Start doesn't pass it yet
      assert.ok(a.lines.some((l) => /1\.14\.0/.test(l) && /--openai-base-url/.test(l) && /Start doesn't pass/.test(l)), src);
      assert.ok(!a.lines.some((l) => /next sulci release/.test(l)), src);
    }
  });
  it("notes streaming, and says when no SDK was found", () => {
    const s = advise(scanText("a.py", "client.chat.completions.create(stream=True)")).lines.find((l) => /Streaming is used/.test(l))!;
    assert.match(s, /From sulci 1\.17\.1 a streamed call can be served from the cache/);
    assert.match(s, /stored when the stream finishes/);
    assert.match(s, /With an earlier sulci it goes to your model, or its answer may not be stored/);
    assert.doesNotMatch(s, /yet/);
    assert.doesNotMatch(s, /show as skipped/);
    assert.match(advise([]).lines[0], /No OpenAI or Anthropic SDK/);
  });
  it("skips minified lines and makes no figure claim", () => {
    assert.deepEqual(scanText("m.js", "x".repeat(500) + 'require("openai")'), []);
    for (const l of advise(scanText("a.py", "from openai import OpenAI\nstream=True\nfrom google import genai")).lines) {
      assert.doesNotMatch(l, /%|\$|×/);
    }
  });
});
