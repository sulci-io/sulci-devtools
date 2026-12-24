// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0003: what "Sulci: Set up this project" reads in the app's source: which SDK calls which model, and anything the
 * proxy can't serve today. Pure (text in, findings out), so it is unit-tested; extension.ts feeds it the workspace's
 * files. It reads code only on this machine and sends nothing anywhere.
 */

export type FindingKind = "openai" | "anthropic" | "gemini" | "responses" | "stream" | "litellm" | "langchain";

export interface Finding {
  kind: FindingKind;
  file: string;
  line: number;
  text: string;
}

const RULES: Array<[FindingKind, RegExp]> = [
  ["responses", /\bresponses\.(create|stream)\s*\(|["'`][^"'`]*\/v1\/responses\b/],
  ["gemini", /\bfrom\s+google\s+import\s+genai\b|\bimport\s+google\.genai\b|\bgoogle\.generativeai\b|["']@google\/genai["']|generativelanguage\.googleapis\.com/],
  ["openai", /\bfrom\s+openai\s+import\b|^\s*import\s+openai\b|\brequire\(\s*["']openai["']\s*\)|\bfrom\s+["']openai["']/],
  ["anthropic", /\bfrom\s+anthropic\s+import\b|^\s*import\s+anthropic\b|["']@anthropic-ai\/sdk["']/],
  ["litellm", /^\s*(import\s+litellm|from\s+litellm\s+import)\b/],
  ["langchain", /\bfrom\s+langchain[\w.]*\s+import\b|["']@langchain\/[\w-]+["']/],
  ["stream", /\bstream\s*[=:]\s*(True|true)\b/],
];

/** Every finding in one file's text, one per rule per line. */
export function scanText(file: string, text: string): Finding[] {
  const out: Finding[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((l, i) => {
    if (l.length > 400) return;  // minified or generated code: skip
    for (const [kind, re] of RULES) if (re.test(l)) out.push({ kind, file, line: i + 1, text: l.trim() });
  });
  return out;
}

export interface Advice {
  ok: boolean;          // false: the proxy path does not fit this app (yet)
  lines: string[];      // plain sentences for the Sulci output channel and the summary
}

const LIB = "https://github.com/sulci-io/sulci-oss#readme";

/** What the findings mean for running this app through the proxy. */
export function advise(findings: Finding[]): Advice {
  const has = (k: FindingKind) => findings.some((f) => f.kind === k);
  const where = (k: FindingKind) => {
    const f = findings.filter((x) => x.kind === k);
    return f.slice(0, 3).map((x) => `${x.file}:${x.line}`).join(", ") + (f.length > 3 ? `, and ${f.length - 3} more` : "");
  };
  const lines: string[] = [];
  let ok = true;
  if (has("openai")) lines.push(`OpenAI SDK found (${where("openai")}): its base URL goes to Sulci through OPENAI_BASE_URL.`);
  if (has("anthropic")) lines.push(`Anthropic SDK found (${where("anthropic")}): its base URL goes to Sulci through ANTHROPIC_BASE_URL.`);
  if (has("litellm") || has("langchain")) {
    lines.push(`LiteLLM or LangChain found (${where(has("litellm") ? "litellm" : "langchain")}): Sulci also has adapters for these, in the library: ${LIB}`);
  }
  if (has("responses")) {
    ok = false;
    lines.push(`The OpenAI Responses API is used (${where("responses")}). The proxy doesn't serve it yet, so those calls would fail through it. Use the Sulci library in your code instead: ${LIB}`);
  }
  if (has("gemini")) {
    ok = false;
    lines.push(`Google's Gemini SDK or API is used (${where("gemini")}). Since sulci 1.14.0 the proxy can reach Gemini through its OpenAI-compatible endpoint (sulci-proxy --openai-base-url), but Start doesn't pass that yet. Run sulci-proxy yourself with it, or use the library's sulci.llm.gemini helper: ${LIB}`);
  }
  if (has("stream")) lines.push(`Streaming is used (${where("stream")}). From sulci 1.16.0 a streamed call is looked up, and its answer is stored when the stream finishes, so the same question asked without streaming can be served from the cache. A streamed call isn't answered from the cache yet: it always goes to your model.`);
  if (!has("openai") && !has("anthropic") && !has("gemini") && !has("responses") && !has("litellm") && !has("langchain")) {
    lines.push("No OpenAI or Anthropic SDK was found in this folder. The launch configuration still sets both base URLs, for an app that calls the APIs another way.");
  }
  return { ok, lines };
}
