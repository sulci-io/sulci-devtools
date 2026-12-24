# sulci-devtools

Try Sulci Cache from your editor and CI: VS Code extension, Dev Container Feature, GitHub Action.

| Folder | What | Status |
|---|---|---|
| `vscode/` | The VS Code extension, **Sulci Cache** (`sulci-labs.sulci-cache`), also for editors that install from Open VSX | Set up, observe, rate, serve; published from 0.1.0 |
| `sample-app/` | A tiny app that calls a model through the OpenAI SDK and knows nothing about Sulci | Used by CI |
| `tools/` | A stand-in model provider, the end-to-end check, and the check that the proxy's feed still matches what the extension reads | Used by CI |

Everything here is tested against the **released** `sulci` library from PyPI, not a development copy. The editor
recipes that work today, without the extension, are in
[sulci-oss `examples/editors/`](https://github.com/sulci-io/sulci-oss/tree/main/examples/editors).

## Run the checks locally
```
cd vscode && npm ci && npm run typecheck && npm run test:unit && npm run package
npm run test:integration          # downloads VS Code 1.140.0 and stable
cd .. && PYTHON=/path/to/python bash tools/e2e_sample.sh   # a Python with sulci[sqlite,proxy]>=1.16.0 and openai
```
## Releasing the extension
1. In a pull request: set `vscode/package.json`'s `version` (and `npm install --package-lock-only` so the lockfile
   agrees), and add a `## [X.Y.Z]` entry to `vscode/CHANGELOG.md`. Merge it.
2. Tag main and push the tag: `git tag vscode-vX.Y.Z && git push origin vscode-vX.Y.Z`.
3. `.github/workflows/release.yml` checks that the tag names the version and sits on main, tests and packages once, then
   waits in the `release` environment for an owner to approve. On approval it publishes the tested package to the VS
   Code Marketplace and Open VSX with trusted publishing (no stored tokens) and attaches it to a GitHub release.

The registries accept a publish only from this repository's `release.yml` in the `release` environment; renaming any of
these means changing the registries' trusted-publishing settings too.

Licensed under Apache-2.0; see [NOTICE](NOTICE) for the Sulci trademarks.
