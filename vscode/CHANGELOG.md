# Changelog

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
