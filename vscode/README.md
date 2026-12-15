# Sulci Cache for VS Code (preview, not yet published)

Try Sulci, a semantic cache for your AI app's model calls, on your own app without leaving the editor. Run the app
through Sulci in **observe mode**: every call still goes to your model and your app gets the model's answer, while the
**Calls** view shows what the cache would have done with each call, and why.

## What it does today (0.0.3)
- **Sulci: Set up this project** reads your app's source on this machine to find how it calls a model (the OpenAI or
  Anthropic SDK, LiteLLM, LangChain), and says what can't go through the proxy yet: the OpenAI Responses API, and
  Gemini (use the library for those). Then it shows a diff adding a **Run app through Sulci (observe)** launch
  configuration to `.vscode/launch.json`, which sets the base URLs to Sulci. Nothing is written until you click Add,
  and your existing configurations and comments are kept.
- **Sulci: Start (observe)** runs `sulci-proxy --observe` in a terminal you can see, on `127.0.0.1` only, with its files
  in your folder's `.sulci/` directory. That directory ignores itself in git, because the observe file keeps question and
  answer text. It uses the Python your Python extension has selected (or the `sulciCache.pythonPath` setting), which
  needs `sulci[sqlite,proxy]` 1.13.0 or later. If that's missing, the extension offers the install command, typed into a terminal for you to run or copied, and never
  runs it itself.
- Point your app's base URL at `http://127.0.0.1:8787/v1` (OpenAI SDKs) or `http://127.0.0.1:8787` (Anthropic) and run it.
- **The Calls view** (the Sulci icon in the activity bar) lists each call: would-hit, would-miss or skipped, the reason in
  plain words, the similarity and the time. It never shows your questions or answers; the proxy doesn't send them.
- **The status bar** counts the calls since the window started watching. It shows counts only.
- **Sulci: Stop** stops the proxy (the view's title bar shows Start or Stop, whichever applies). Calls from a stopped
  run stay listed, marked as an earlier run. When observing, each row's time is your model's, since every call goes
  to it. A proxy you started yourself on the same port (for example with the
  [editor recipes](https://github.com/sulci-io/sulci-oss/tree/main/examples/editors)) is watched the same way.

Streamed calls go straight to your model and show as skipped. Works in VS Code 1.140 and later, and in editors built on
it that install from Open VSX.
