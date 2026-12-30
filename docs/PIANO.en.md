# Herdr HUD: development plan

[Italiano](PIANO.md) · **English**

Reference: [SPECIFICHE.en.md](SPECIFICHE.en.md). Phases 0-4 completed on 29 December 2026. In phase 5, installation and testing in the real session are still missing.

## Planned structure

```
herdr_hud/
├── docs/
├── extension/          herdr-hud@caprowsky.github.io
│   ├── metadata.json
│   ├── extension.js    start and stop
│   ├── herdrClient.js  reads the socket
│   ├── transcripts.js  reads the Claude Code transcripts
│   ├── activity.js     tokens, sparkline and waits, no GNOME dependencies
│   ├── async.js        promises for Gio's asynchronous calls
│   ├── model.js        from JSON to counts, no GNOME dependencies
│   ├── hud.js          joins data, windows, preferences and bar
│   ├── windowTracker.js  Herdr App windows
│   ├── bar.js          bar, click and drag
│   ├── placement.js    position calculation, no GNOME dependencies
│   ├── strings.js     texts in English and Italian, no GNOME dependencies
│   ├── prefs.js
│   ├── stylesheet.css
│   └── schemas/
├── tests/
│   ├── run.sh          module tests and coverage
│   ├── session/run.sh  requirements in an isolated GNOME Shell
│   └── session/media.sh  screenshots and GIFs in both languages
├── install.sh          installation and removal
└── pack.sh             zip for releases and extensions.gnome.org
```

## Phases

- [x] **0. Preparation.** `git init`, `.gitignore`, first commit and `feat/hud` branch. The remote repository is on GitHub.
- [x] **1. Data.** Tests first, then `model.js` and `herdrClient.js`. Cases: four states, no agents, terminal without an agent, invalid JSON, missing socket, timeout.
  *Done when* the counts match `herdr-app ls`.
- [x] **2. Minimal bar.** It appears and disappears with Herdr, hides when Herdr is the active window or something is in full screen, shows the indicators, and a click opens the app.
  *Done when* R1-R4 and R6-R9 pass in the test session.
- [x] **3. Position.** `placement.js` tests first, then dragging, two monitors and saving. Cases: disconnected monitor, changed resolution, bar beyond the edge.
  *Done when* R5 passes.
- [x] **4. Preferences.** Window with the options in section 5 of the specifications.
- [ ] **5. Installation.** `install.sh`, activation, logout and login, test in the real session together with dash-to-panel.
  *Done when* all requirements pass and, after ten enable/disable cycles, the log shows no errors.
- [x] **6. Geek indicators (0.2.0).** Tokens per second with sparkline, longest wait, subagents.
  *Done when* the module tests and the test session pass, with dash-to-panel too.
- [x] **7. Two languages (0.3.0).** Interface in Italian and English, `url` and English description in `metadata.json`, `pack.sh`, screenshots and GIFs in both languages.
  *Done when* the test session passes in both languages.
- [x] **7b. extensions.gnome.org requirements (0.3.1).** Final identifier, immediate cleanup in `disable()`, check with `shexli`.
  *Done when* `shexli` reports nothing on the release zip.
- [ ] **8. extensions.gnome.org.** Full read-through of the code, submission of the zip and answers to the review.

## Tests

- **Automated**: `model.js`, `placement.js`, `herdrClient.js`, `activity.js`, `transcripts.js` and `strings.js` with `gjs`, using a fake socket and fake transcripts. Minimum coverage of 80% on these modules.
- **Separate session**: `tests/session/run.sh [screenshot folder]` starts a headless GNOME Shell with its own HOME, bus and socket, two virtual monitors and fake windows, and verifies R1-R10. With `SESSION_LANG=it` the session is in Italian, otherwise in English. With `DASH_TO_PANEL=1` it also loads a copy of dash-to-panel. Run the two variants one after the other: together they overload the machine and the timings break. For a manual test there is `gnome-shell --devkit` (`mutter-dev-bin` package).
- **Manual**: two monitors, window maximized, minimized and on another workspace, full screen, locking and unlocking the screen.

## Risks

| Risk | Countermeasure |
|---|---|
| An error disturbs the Shell | Separate session before installation; `gnome-extensions disable herdr-hud@caprowsky.github.io` to turn it off |
| A Herdr update changes the data format | Response check and the message “data not available” |
| Conflict with dash-to-panel, which can be at the top of every monitor | Position calculated from the monitor's free area, not from a fixed height |
| A new GNOME version is not compatible | Version 50 declared in `metadata.json`, new test before every upgrade |

## Choices made during development

- The bar also hides in the Activities overview, where it would cover the search field.
- It sits above the windows but below notifications, menus and the panel.
- The total counts terminals with an agent; subagents are not added.

## Next steps (phase 5)

1. `./install.sh`, then log out and back in. To go back: `./install.sh --remove`.
2. Check with the real Herdr App that the window class is `herdr-app` (the bar appears) and repeat the manual tests.
3. Check the log: `journalctl --user -b -g herdr-hud`.
