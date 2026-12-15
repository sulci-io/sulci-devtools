# sulci-devtools

Try Sulci Cache from your editor and CI: VS Code extension, Dev Container Feature, GitHub Action.

| Folder | What | Status |
|---|---|---|
| `vscode/` | The VS Code extension, `sulci-labs.sulci-cache` (also for editors that install from Open VSX) | Start/stop in observe mode, the Calls view; not published |
| `sample-app/` | A tiny app that calls a model through the OpenAI SDK and knows nothing about Sulci | Used by CI |
| `tools/` | A stand-in model provider, the end-to-end check, and the check that the proxy's feed still matches what the extension reads | Used by CI |

Everything here is tested against the **released** `sulci` library from PyPI, not a development copy. The editor
recipes that work today, without the extension, are in
[sulci-oss `examples/editors/`](https://github.com/sulci-io/sulci-oss/tree/main/examples/editors).

## Run the checks locally
```
cd vscode && npm ci && npm run typecheck && npm run test:unit && npm run package
npm run test:integration          # downloads VS Code 1.140.0 and stable
cd .. && PYTHON=/path/to/python bash tools/e2e_sample.sh   # a Python with sulci[sqlite,proxy]>=1.13.0 and openai
```
Licensed under Apache-2.0.
