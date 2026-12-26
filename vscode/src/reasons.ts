// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/**
 * dt-0002: each x-sulci-reason code sulci 1.13.0 can send, in one plain sentence. The Calls view shows the sentence,
 * never the code alone. Unknown codes (a newer library) fall back by prefix, then to a generic sentence, so a new
 * reason is never shown as blank. test/fixtures/reasons-1.18.1.json lists the codes; CI checks the library still has them.
 * dt-0008: sulci 1.16.0 looks streams up and stores a finished one (oss-0105); the three `stream_*` codes say why a
 * finished stream wasn't stored. dt-0009: sulci 1.17.0 answers a stream from the cache (oss-0107), so only an older
 * sulci sends `stream`: 1.16.0 when the cache had an answer, earlier ones for every streamed call. dt-0010: 1.16.0 and
 * 1.17.0 sent `stream_incomplete` for whole answers too, when the caller was the OpenAI SDK (oss-0109, fixed in 1.17.1).
 * dt-0011: `identifier_guard` compares amounts since 1.17.2 and clock times since 1.17.3, and from 1.18.0 an answer that
 * differs only in one of those is stored for the same question (oss-0113). 2FA has not counted as a code since 1.15.0.
 * dt-0012: `web_search` from 1.18.1 (oss-0114).
 */

const EXACT: Record<string, string> = {
  stream: "This version of sulci doesn't answer streamed calls from the cache, so it went to your model. sulci 1.17.1 and later do.",
  tools: "The call offered tools, so its answer can depend on them: not cached.",
  web_search: "The model searches the web for this call, so its answer is about this moment: not cached.",
  n: "The call asked for more than one answer: only single answers are cached.",
  unreadable: "The request body couldn't be read, so it went straight to your model.",
  not_first_turn: "Part of an ongoing conversation: only a conversation's first question is cached.",
  last_not_user: "The last message wasn't from the user, so there was no question to look up.",
  not_text: "The question held something other than text (an image, audio or a file).",
  empty: "The question was empty.",
  too_long: "The question was too long to look up.",
  record_or_now: "The question is about one person's record or about right now, so a stored answer could be wrong.",
  email: "The question contains an email address: personal details are never cached.",
  card_number: "The question contains a card number: personal details are never cached.",
  phone: "The question contains a phone number: personal details are never cached.",
  context_email: "An earlier message or the system prompt contains an email address: not cached.",
  context_card_number: "An earlier message or the system prompt contains a card number: not cached.",
  context_phone: "An earlier message or the system prompt contains a phone number: not cached.",
  followup_words: "The question leans on something said before (\"it\", \"that\", \"one\"…), so another conversation's answer could be wrong.",
  finish_length: "The model's answer was cut off (a token limit), so it wasn't stored.",
  finish_content_filter: "The model's answer was stopped by a content filter, so it wasn't stored.",
  finish_tool_calls: "The model answered with a tool call, not text, so it wasn't stored.",
  finish_function_call: "The model answered with a function call, not text, so it wasn't stored.",
  finish_missing: "The model didn't say how its answer ended, so it wasn't stored.",
  refusal: "The model declined to answer, so the refusal wasn't stored.",
  identifier_guard: "The answer names a code or number the question doesn't (an order number, a year, or an abbreviation with a digit such as IPv6), or doesn't give the question's amount or time (such as 50 mg or 9 am), so it wasn't stored. From sulci 1.18.0 most answers that differ only in an amount or a time are kept for the same question.",
  answer_email: "The answer contains an email address: not stored.",
  answer_card_number: "The answer contains a card number: not stored.",
  answer_phone: "The answer contains a phone number: not stored.",
  context_dependent: "The question depends on this conversation's earlier turns: not cached.",
  session_unavailable: "The conversation's history couldn't be read, so the call went straight to your model.",
  stream_incomplete: "The streamed answer didn't reach its end (it was cut off or broken off), so it wasn't stored. sulci 1.16.0 and 1.17.0 also report this for whole answers read by the OpenAI SDK: upgrade to 1.17.1.",
  stream_too_long: "The streamed answer was longer than the proxy keeps (64 KB of text), so it wasn't stored.",
  stream_unreadable: "The streamed answer couldn't be read, so it wasn't stored.",
};

const PREFIX: Array<[string, string]> = [
  ["finish_", "The model's answer didn't end normally, so it wasn't stored."],
  ["stream_", "The streamed answer wasn't stored."],
  ["answer_", "The answer contains personal details: not stored."],
  ["context_", "An earlier message or the system prompt contains personal details: not cached."],
];

export const GENERIC = "Sulci skipped the cache for this call.";

/** The sentence for a reason code. Always a sentence, never empty. */
export function explain(code: string | null | undefined): string | undefined {
  if (!code) return undefined;
  if (Object.prototype.hasOwnProperty.call(EXACT, code)) return EXACT[code];
  for (const [p, s] of PREFIX) if (code.startsWith(p)) return s;
  return `${GENERIC} (reason: ${code})`;
}

export function knownCodes(): string[] {
  return Object.keys(EXACT);
}
