# Changelog

## [0.1.6]
Words for sulci 1.18.1, which never caches an answer from a web search (dt-0012):
- **The Calls view:** `web_search` has a sentence of its own. The model searches the web for the call, so its answer is
  about that moment and always comes from the model.
- CI checks the extension's reason list against sulci 1.18.1 (32 codes, one new).

## [0.1.5]
Words for sulci 1.18.0, which keeps an answer with an amount in it for the question it answered (dt-0011):
- **The Calls view:** `identifier_guard` says what is compared: codes and numbers, and the question's amount or time (such
  as 50 mg or 9 am). From sulci 1.18.0 most answers that differ only in an amount or a time are stored for the same
  question. `2FA` is no longer given as an example: it hasn't counted as a code since sulci 1.15.0.
- CI checks the extension's reason list against sulci 1.18.0 (the same 31 codes).

## [0.1.4]
Words for sulci 1.17.1, which stores answers streamed to the OpenAI SDK (dt-0010):
- **Set up this project**, the README and the Calls view name sulci 1.17.1 as the version streaming apps need. sulci
  1.17.0 usually didn't store an answer streamed to the OpenAI SDK, so its repeat went to the model.
- **The Calls view:** `stream_incomplete` says that sulci 1.16.0 and 1.17.0 also report it for whole answers, and what
  to do. `identifier_guard` says that a measurement, such as 500g, counts as a code.
- The end-to-end check's stand-in provider ends its response later than its end marker, as a real provider does.

## [0.1.3]
Words for sulci 1.17.0, whose proxy answers streamed calls from the cache (dt-0009):
- **The Calls view:** a streamed call the cache can answer is a `hit`, like any other. The `stream` reason now comes
  from an older sulci only, and its sentence says that sulci 1.17.0 and later answer streamed calls.
- **Set up this project** and the README say that a streamed call can be served from the cache from sulci 1.17.0.
- CI checks the reason list against sulci 1.17.0, and sends streamed calls through the released proxy: a miss, then a
  hit read by the OpenAI SDK.

## [0.1.2]
Words for sulci 1.16.0, whose proxy learns from streamed answers (dt-0008):
- **The Calls view:** a streamed call the cache could have answered shows `bypass` with "The cache has an answer for
  this, but a streamed call isn't answered from the cache yet". Before, the sentence said streams weren't cached at all.
- A finished stream that wasn't stored says why: cut off or broken off before its end (`stream_incomplete`), longer than
  the proxy keeps (`stream_too_long`), or unreadable (`stream_unreadable`). Any later `stream_` code still gets a
  sentence.
- **Set up this project** and the README say what sulci 1.16.0 does with streams: looked up, and stored when they
  finish, so the same question asked without streaming can be served from the cache.
- CI checks the extension's reason list against sulci 1.16.0, including the stream reader's codes.

## [0.1.1]
Fixes from the 2026-12-16 walks of 0.1.0 in VS Code, Grok Build and Devin Desktop (dt-0007):
- **Which Python.** Start logs the Python it runs, and why, in the **Sulci** output channel: the `sulciCache.pythonPath`
  setting, the interpreter your Python extension selected, or the default. It also logs the sulci version found for it.
  The "sulci isn't installed" message says the same. In VS Code, a setting left over from an earlier project quietly
  ran a different Python.
- The README and the setting's description say the setting comes first, even over an interpreter you've selected.
- **Gemini:** sulci 1.14.0's `sulci-proxy --openai-base-url` reaches Gemini's OpenAI-compatible endpoint. Set up and the
  README now say so, and that Start doesn't pass the flag yet. Previously they said "from the next sulci release".
- **Summary** also offers **Reveal in Finder** (File Explorer on Windows; Open the folder elsewhere). The macOS file
  dialog hides `.sulci`, so the file was hard to find when importing it into Savings preview.
- **The Calls view:** a row whose answer wasn't stored now starts with `not stored (reason)`. Before, the reason came
  last, and a normal-width panel cut it off, so the row read as a plain would-hit. The tooltip of an observed would-hit
  that wasn't stored says the would-hit is the earlier stored answer.
- The `identifier_guard` explanation names abbreviations with a digit, such as `2FA`, and no longer says "or served".

## [0.1.0]
The first public release, on the VS Code Marketplace and Open VSX, as **Sulci Cache** from Sulci Labs
(`sulci-labs.sulci-cache`). It brings together the work below. New in this version:
- dt-0005: the listing (icon, description, the README), a NOTICE with the Sulci trademark terms, and the release
  workflow, which publishes with trusted publishing (no stored tokens) after the owner approves it.
- dt-0004 v3: switching between observing and serving waits until the old proxy has let go of the port before starting
  the new one (the task can end hundreds of milliseconds before the port is free), and says so if it never does. Start,
  Stop and the switches run one at a time, so a double click starts one proxy. Each step is logged, with its timing,
  in the **Sulci** output channel.

## Before 0.1.0 (not published)
- dt-0004: the observe tools (**Rate**, **Report**, **Summary**, **Status**, **Forget**, the last after asking) as
  visible tasks, as the 12-14 walks ran them; after a **Summary**, one offer to open the dashboard's Savings preview; `utm_source`/`utm_medium` on sulci.io and dashboard links; **Switch to serving from the cache** (after a confirmation) and back, on the same `.sulci/db`. From
  the dt-0003 walk: the diff tab closes after Add and `launch.json` opens; "1 source file". v2: each Sulci task has its
  own `kind` (v1's Rate restarted the proxy, because VS Code saw one task); polling slows to 5 s while the Calls view
  is hidden.
- dt-0003: **Sulci: Set up this project**. It reads the app's source on this machine, warns about the Responses API and
  Gemini (library for now), notes streaming, and proposes a launch configuration in a diff, merged into an existing
  `launch.json` with its comments kept. Nothing is written without Add. From the 12-15 walk: a short top line with a
  tooltip; Start or Stop shown by state; rows from a stopped run marked "earlier run"; observing, the time reads
  "model … ms"; the install command can be typed into a terminal (not run); the sample app prints the observe verdict.
- dt-0002: **Sulci: Start (observe)** and **Stop**, run as a visible task; the **Calls** view, reading sulci-proxy's
  `GET /calls` (sulci 1.13.0), with every reason code in plain words; a status bar with counts only. It notices a proxy
  restart and calls that passed before they could be shown. `.sulci/` ignores itself in git. Settings
  `sulciCache.port` and `sulciCache.pythonPath`. Not published.
- dt-0001: the skeleton. One command, **Sulci: About**. Not published.
