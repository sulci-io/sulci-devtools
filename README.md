# sulci-devtools

Try Sulci Cache from your editor and CI: VS Code extension, Dev Container Feature, GitHub Action.

| Folder | What | Status |
|---|---|---|
| `vscode/` | The VS Code extension, `sulci-labs.sulci-cache` (also for editors that install from Open VSX) | Skeleton, not published |
| `sample-app/` | A tiny app that calls a model through the OpenAI SDK and knows nothing about Sulci | Used by CI |
| `tools/` | A stand-in model provider and the end-to-end check | Used by CI |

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
