# Herdr HUD: specifications

[Italiano](SPECIFICHE.md) · **English**

Status: specifications written on 29 December 2026 and updated on 30 December 2026 (0.3.0), development in progress: see [PIANO.en.md](PIANO.en.md).
Chosen solution: **option A, GNOME Shell extension**.

## 1. Goal

A thin, semi-transparent bar at the top of the monitor, above the other windows, that tells at a glance how the Herdr agents are doing and whether there is something to do. A click opens Herdr App.

## 2. Requirements

| # | Requirement | How to verify it |
|---|---|---|
| R1 | It is active from when Herdr App opens until it closes, except for R8 and R9 | Opening and closing the app, within 2 seconds |
| R2 | It is a thin bar, not a pill | 26 px tall, square top corners, attached to the bottom edge of the panel |
| R3 | It sits above the other windows without moving them | With a maximized window, its size does not change |
| R4 | It is semi-transparent | The background shows through and the text stays readable on light and dark backgrounds |
| R5 | It can be positioned along the top | It can be dragged sideways and to another monitor; the position survives a restart |
| R6 | It shows the indicators in section 4 | The numbers match those in Herdr App |
| R7 | A click anywhere on it opens Herdr App | Works with the window covered, minimized or on another workspace |
| R8 | It hides when the active window is Herdr App | Switching from Herdr to another window brings the bar back, and vice versa |
| R9 | It hides on a monitor with a full-screen window | Full-screen video and presentation; it comes back on exit |
| R10 | It comes in Italian and English | It follows the system language (English if it is neither); the choice in the preferences prevails and applies at once |

## 3. Appearance

```
═══════════════════ Ubuntu panel (dash-to-panel) ═══════════════════════
        │ Herdr   4 agents   ● 1 working   ▲ 2 waiting   ✓ 1 finished │
        └─────────────────────────────────────────────────────────────┘
```

- **Initial position**: centered, right below the panel, on the primary monitor.
- **Width**: follows the content. Alternatively, from the preferences, the full width of the monitor.
- **Background**: dark, 55% opacity, rising to 90% on mouse hover.
- **Waiting**: if the number is greater than zero, the indicator turns amber. No blinking.
- **Accessibility**: every state has a symbol and a text, not just a color.
- **Dragging**: starts after 8 px of movement, so it is not mistaken for a click.

The bar covers 26 px of the window below, and clicks there go to the HUD. This is why the initial width follows the content: at full width it would cover the tabs and buttons of maximized windows.

## 4. Indicators

| Indicator | Meaning | State in Herdr |
|---|---|---|
| Agents | Total number of open agents | all terminals with an agent |
| Working | They are working | `working` |
| **Waiting** | Stopped, waiting for your answer or permission | `blocked` |
| Longest wait | Next to “Waiting”, from one minute up: `▲ 1 waiting · 4m` | from when the HUD sees `blocked` |
| Subagents | Active subagents | Herdr's `sub_agents` (terminals started with `hc run`) plus Claude Code's subagents |
| Finished | They have finished and you haven't looked at them yet | `done` |
| Tokens per second | Tokens produced by Claude Code: average over the last minute and trend over the last 4 | Claude Code transcripts |
| Idle | Stopped, already seen; hidden by default, can be enabled | `idle` |
| Spaces | Number of open spaces; hidden by default, can be enabled | `spaces` list |

Indicators at zero are hidden, except the total. If Herdr doesn't respond, the bar shows “data not available” and leaves no stale numbers on screen.

## 5. Operation

- **Data**: local socket `~/.config/herdr-app/herdr-app.sock`, request `{"ls": true}`. It responds with spaces, tabs and terminals, each with `app` and `status`. Read every 2 seconds, asynchronously, with a 1-second timeout and never two requests at once.
- **Transcripts**: every 5 seconds `find` lists the `.jsonl` files in `~/.claude/projects` modified in the last 5 minutes, and the HUD reads only their new lines, at most 1 MB per file. It uses time, identifier, tokens and end of turn; the text is neither kept nor logged. If no visible indicator needs it, reading stops.
- **Transcript limits**: they count all Claude Code sessions, even outside Herdr, except claude-mem's service sessions. Tokens arrive when a response ends, so the line may stay flat during a long response. An interrupted subagent stays counted for up to 5 minutes; one stuck on a command longer than 5 minutes stops being counted.
- **Wait**: Herdr doesn't say how long an agent has been blocked, so the count starts over if the HUD or Herdr App restarts.
- **App presence**: window with class `herdr-app` (`StartupWMClass` in `herdr-app.desktop`). When the window is closed reading stops, even if the agents are still alive in `herdr-core`.
- **Visibility**: the bar is visible if Herdr App is open and is not the active window, there is no full-screen window on the bar's monitor, and the Activities overview is closed.
- **Overlay**: element drawn by the Shell, without reserving screen space.
- **Click**: the Shell activates the existing window. The HUD does not start a second copy of the app.
- **Preferences**: monitor, horizontal position, width, opacity, language, visible indicators.
- **Language**: the texts of both languages are in `strings.js`. Automatic uses the first system language that is translated, otherwise English. `install.sh` follows the system language too.

## 6. Constraints

- GNOME Shell 50 on Wayland, Ubuntu 26.04. Other versions are not declared compatible.
- The HUD only reads: it sends no commands to the agents and does not change Herdr's files.
- Everything stays local, with no network. Tab and project names are not logged.
- When disabled, it removes graphical elements, timers and signals.

## 7. Outside the first version

List of agents on mouse hover, click on a single agent, costs, Cockpit PRs and tickets, sounds and notifications.

## 8. Decisions confirmed on 29 December 2026

1. **Shape**: thin strip, like a ruler line.
2. **Herdr in the foreground**: the bar hides while Herdr is in use and comes back when switching to another window.
3. **Full screen**: the bar hides on the monitor with a full-screen window.
