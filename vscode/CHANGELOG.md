# Changelog

## [Unreleased]
- dt-0004: the observe tools (**Rate**, **Report**, **Summary**, **Status**, **Forget**, the last after asking) as
  visible tasks, as the 12-14 walks ran them; after a **Summary**, one offer to open the dashboard's Savings preview
  (conversion point 1); `utm_source`/`utm_medium` on sulci.io and dashboard links (conversion point 2, which became
  utm_ on 12-15); **Switch to serving from the cache** (after a confirmation) and back, on the same `.sulci/db`. From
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
