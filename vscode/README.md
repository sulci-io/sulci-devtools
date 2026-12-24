# Sulci Cache for VS Code

**Sulci Cache** from Sulci Labs is a context-aware semantic cache for AI applications: when a new question means the
same as one already answered, even in different words, it returns the stored answer instead of calling the model again.
This extension lets you try it on your own app without leaving the editor.

Start in **observe mode**. Every call still goes to your model and your app gets the model's answer, while the **Calls**
view shows what the cache would have done with each call, and why. When you've seen enough, switch to serving.

How much a cache saves depends on how often your users repeat themselves, so this extension measures it on your app
rather than quoting a number.

## Requirements
- VS Code 1.140 or later, or an editor built on it that installs extensions from Open VSX.
- Python with the Sulci library and its proxy: `pip install "sulci[sqlite,proxy]>=1.13.0"` (1.14.0 keeps the
  proxy's log free of this extension's polls). The extension runs the `sulciCache.pythonPath` setting if it is set,
  even when you've selected another interpreter; otherwise the interpreter your Python extension has selected;
  otherwise `python3`. The **Sulci** output channel says which one Start used and why. If the library is missing, it
  offers the install command, typed into a terminal for you to run or copied. It never runs it itself.
- An app that calls a model through the OpenAI or Anthropic API (the SDKs, LiteLLM or LangChain).

## Getting started
1. Open your app's folder and click the Sulci icon in the activity bar.
2. **Set up this project** reads your app's source on this machine to find how it calls a model, and tells you what
   can't go through it yet: the OpenAI Responses API, and Gemini (use the library, or run `sulci-proxy --openai-base-url`
   yourself). It then shows a
   diff that adds a **Run app through Sulci (observe)** launch configuration to `.vscode/launch.json`. Nothing is
   written until you click Add, and your existing configurations and comments are kept.
3. **Start (observe)** runs `sulci-proxy --observe` in a terminal you can see, on `127.0.0.1` only, with its files in
   your folder's `.sulci/` directory.
4. Run your app with that launch configuration, or point its base URL at `http://127.0.0.1:8787/v1` (OpenAI SDKs) or
   `http://127.0.0.1:8787` (Anthropic) yourself.

## What you see
- **The Calls view** lists each call: would-hit, would-miss or skipped, the reason in plain words, the similarity and
  the time. While observing, the time is your model's, since every call goes to it.
- **The status bar** counts the calls since the window started watching.
- **Rate, Report, Summary, Status, Forget** (the Calls view's `…` menu, or the Command Palette) run
  `python -m sulci.observe` on `.sulci/observe.db` in a terminal you can see. **Rate** shows each would-be hit's cached
  answer next to your model's, and you judge whether it should have been served. **Report** and **Status** print what
  the run found. **Summary** writes `.sulci/observe-summary.json`, with numbers only, and offers to open the Sulci
  dashboard's **Savings preview**, where you can import it and see the run priced with your own model's prices (you sign
  in there). **Forget** deletes the stored questions and answers, after asking.
- **Switch to serving from the cache** (⚡ in the title bar) restarts the proxy on the same cache, serving stored
  answers, after a confirmation. **Switch back to observing** (👁) undoes it. **Stop** (■) stops the proxy.
- A proxy you started yourself on the same port is watched the same way.

## Your data
- The proxy runs on your machine, on `127.0.0.1`. The Calls view and the status bar get labels, numbers and the model
  name from it. Your questions and answers are never sent to the extension.
- Observe mode keeps question and answer text in `.sulci/observe.db`, so that you can rate it. `.sulci/` ignores itself
  in git, and **Forget** deletes the text.
- **Summary** writes numbers only. It leaves your machine only if you import it into the dashboard yourself.
- Links to sulci.io and the dashboard say which editor they came from (`utm_source`, `utm_medium=extension`).

## Limits
- Streamed calls: from sulci 1.16.0, a streamed call is looked up and its answer stored when the stream finishes, so
  the same question asked without streaming can be served from the cache. A streamed call itself always goes to your
  model; with sulci 1.15.0 or earlier it is skipped.
- The OpenAI Responses API isn't supported through the proxy. Gemini is, from sulci 1.14.0, with
  `sulci-proxy --openai-base-url`, but **Start** doesn't pass that flag yet. **Set up this project** says when your app
  uses either.

## Settings
- `sulciCache.port`: the proxy's port (default 8787).
- `sulciCache.pythonPath`: the Python to run Sulci with. If set, it is used even when your Python extension has
  selected another interpreter.

## Links
- Sulci: [sulci.io](https://sulci.io)
- The library: [sulci-io/sulci-oss](https://github.com/sulci-io/sulci-oss)
- This extension's source and issues: [sulci-io/sulci-devtools](https://github.com/sulci-io/sulci-devtools)

Licensed under Apache-2.0. Sulci, Sulci Cache and the Sulci logo are trademarks of Sulci Labs Inc.; see
[NOTICE](https://github.com/sulci-io/sulci-devtools/blob/main/NOTICE).
