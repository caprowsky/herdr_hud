<div align="center">

[Italiano](README.md) · **English** · [Website](https://caprowsky.github.io/herdr_hud/)

<img src="docs/img/banner.en.png" alt="Herdr HUD: your Herdr agents at a glance, above every window" width="100%">

# Herdr HUD

**A thin bar for GNOME Shell that shows how your Herdr App agents are doing and whether any of them is waiting for you.**

![Version 0.2.0](https://img.shields.io/badge/version-0.2.0-b0455f?style=flat-square)
[![MIT License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
![GNOME Shell 50](https://img.shields.io/badge/GNOME%20Shell-50-4a86cf?style=flat-square&logo=gnome&logoColor=white)
![Ubuntu 26.04](https://img.shields.io/badge/Ubuntu-26.04-e95420?style=flat-square&logo=ubuntu&logoColor=white)
![Wayland](https://img.shields.io/badge/session-Wayland-ffbc00?style=flat-square&logo=wayland&logoColor=white)
![JavaScript with GJS](https://img.shields.io/badge/JavaScript-GJS-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Tests: 45 on modules, 22 in session](https://img.shields.io/badge/tests-45%20module%20%2B%2022%20session-2ea44f?style=flat-square)
![Minimum coverage 80%](https://img.shields.io/badge/minimum%20coverage-80%25-2ea44f?style=flat-square)

[What it shows](#what-it-shows) ·
[Installation](#installation) ·
[Preferences](#preferences) ·
[How it works](#how-it-works) ·
[Development](#development)

</div>

---

When several agents work at once, time is lost on the ones that have stopped to wait for an answer. Herdr HUD keeps the counts at the top of the screen while you work in another window: if an agent needs you, its indicator turns amber. **Clicking the bar opens Herdr App.**

<p align="center">
<img src="docs/img/barra-riposo.png" alt="Semi-transparent bar above a maximized window" width="700"><br>
<sub><b>At rest</b>: 55% background, the window below shows through</sub>
</p>
<p align="center">
<img src="docs/img/barra-mouse.png" alt="Almost opaque bar on mouse hover" width="700"><br>
<sub><b>On hover</b>: 90% background</sub>
</p>

<p align="center"><img src="docs/media/click.gif" alt="A click on the bar opens Herdr App; back in the editor, the bar returns" width="700"></p>

- **It moves nothing.** It is 26 px tall, sits above your windows and does not resize them.
- **It hides when you don't need it**: while you use Herdr, in full screen, in the Activities overview.
- **It goes where you want.** Drag it sideways or to another monitor, and it remembers its position.
- **It only reads.** It sends no commands to the agents, does not change Herdr's files and does not use the network.

> [!NOTE]
> **Project status.** The 0.2.0 features are complete and tested in an isolated GNOME Shell. Phase 5 of the [plan](docs/PIANO.en.md) is still open: installing and testing in the real session.

## What it shows

The interface is in Italian only. This table gives the meaning of each label.

| Indicator | Meaning | By default |
|:--|:--|:-:|
| `4 agenti` | **Agents**: total number of open agents | shown |
| `● 1 al lavoro` | **Working** | shown |
| **`▲ 2 per te · 4m`** | **For you**: waiting for your answer or permission, followed by the longest wait, from one minute up | shown |
| `⑂ 1 subagente` | **Subagents** currently active, from Herdr and Claude Code | shown |
| `✓ 1 finito` | **Finished**, and you haven't looked at them yet | shown |
| `⚡ 10 tok/s ▁▁▂▁▃▅▂█` | **Tokens** produced by Claude Code: average over the last minute and trend over the last 4 | shown |
| `‖ 1 in pausa` | **Idle**, already seen | hidden |
| `1 spazio` | **Spaces** open in Herdr | hidden |

Indicators at zero are hidden, except the total. Every state has a symbol and a text, not just a color.

If Herdr doesn't respond, the bar says so («dati non disponibili», data not available) and leaves no stale numbers on screen:

<p align="center"><img src="docs/img/dati-non-disponibili.png" alt="The bar with the message «dati non disponibili», data not available" width="620"></p>

## Installation

You need **GNOME Shell 50 on Wayland**, Herdr App, `python3`, and the `gsettings` and `glib-compile-schemas` commands. The project is tested on Ubuntu 26.04; other GNOME versions are not declared compatible.

**From the zip** in the [latest release](https://github.com/caprowsky/herdr_hud/releases/latest), once downloaded:

```bash
gnome-extensions install --force herdr-hud@herdr.local.shell-extension.zip
```

After logging back in, enable it with `gnome-extensions enable herdr-hud@herdr.local`.

**From source**, enabled automatically:

```bash
git clone https://github.com/caprowsky/herdr_hud.git
cd herdr_hud
./install.sh
```

Then **log out and back in**: on Wayland the Shell cannot be restarted. The bar appears when you open Herdr App and switch to another window.

| To… | Command |
|:--|:--|
| update | `git pull && ./install.sh`, then log out and back in |
| turn it off | `gnome-extensions disable herdr-hud@herdr.local` |
| turn it back on | `gnome-extensions enable herdr-hud@herdr.local` |
| remove it, preferences included | `./install.sh --remove` |

## Preferences

```bash
gnome-extensions prefs herdr-hud@herdr.local
```

<table>
<tr>
<td width="46%"><img src="docs/img/preferenze.png" alt="Herdr HUD preferences window"></td>
<td valign="top">

| Option | Values | Default |
|:--|:--|:--|
| Monitor | primary or any connected one | primary |
| Horizontal position | 0–100% | 50% |
| Full width | yes / no | no |
| Background opacity | 20–100% | 55% |
| Indicators | one by one | see [above](#what-it-shows) |

You can also change monitor and position by dragging the bar. Dragging starts after 8 px, so it is not mistaken for a click. If the chosen monitor is disconnected, the bar goes back to the primary one.

</td>
</tr>
</table>

**On the second monitor**, after dragging:

<img src="docs/img/secondo-monitor.png" alt="Two monitors: the bar is at the top of the right one" width="100%">

**At full width**, with only the «Agents» and «Spaces» indicators. In this form it also covers the tabs and buttons of maximized windows:

<img src="docs/img/tutta-larghezza.png" alt="The bar spans the full width of the monitor" width="100%">

## How it works

### Architecture

```mermaid
flowchart LR
    subgraph sources["Local sources, read-only"]
        sock[("Herdr App<br/>socket")]
        jsonl[("Claude Code<br/>transcripts")]
        wins["Shell<br/>windows"]
    end

    subgraph ext["Extension herdr-hud@herdr.local"]
        client["herdrClient.js<br/>every 2 s"]
        trans["transcripts.js<br/>every 5 s"]
        track["windowTracker.js"]
        model["model.js<br/>counts and texts"]
        act["activity.js<br/>tokens and waits"]
        hud{{"hud.js<br/>coordinates everything"}}
        place["placement.js<br/>position"]
        bar["bar.js<br/>the bar"]
    end

    prefs["prefs.js"] --> gs[("GSettings")]

    sock --> client --> model --> hud
    jsonl --> trans --> act --> hud
    wins --> track --> hud
    gs <--> hud
    hud <--> place
    hud --> bar
    bar -. "click and drag" .-> hud

    classDef pure fill:#d7f3ea,stroke:#2b8a6e,color:#123c30
    classDef core fill:#ffe3a8,stroke:#b87900,color:#3d2900
    class model,act,place pure
    class hud core
```

The modules in green do not depend on GNOME: they hold the calculations and can be tested without starting the Shell.

### When the bar is visible

```mermaid
flowchart LR
    A{"Is Herdr App<br/>open?"} -- no --> OFF["Hidden,<br/>reading stopped"]
    A -- yes --> B["<b>Is at least one of these true?</b><br/>• Herdr App is the active window<br/>• the first reading is not done<br/>• the Activities overview is open<br/>• full screen on the bar's monitor"]
    B -- yes --> H["Hidden"]
    B -- no --> V["Visible"]

    classDef on fill:#d7f3ea,stroke:#2b8a6e,color:#123c30
    classDef off fill:#f6d5de,stroke:#b0455f,color:#4a1526
    class V on
    class H,OFF off
```

### One reading, step by step

```mermaid
sequenceDiagram
    participant P as HerdrPoller
    participant S as Herdr socket
    participant H as hud.js
    participant T as TranscriptReader
    participant B as Bar

    loop every 2 seconds, never two requests at once
        P->>S: {"ls": true}
        alt valid response within 1 second
            S-->>P: spaces, tabs, terminals
            P->>H: counts
            H->>T: snapshot()
            T-->>H: tokens and subagents
            H->>B: updated indicators
        else timeout, missing socket or invalid format
            P->>H: null
            H->>B: "dati non disponibili"
        end
    end
```

### Data and privacy

| Source | Path | What it uses |
|:--|:--|:--|
| Herdr App | `~/.config/herdr-app/herdr-app.sock` | terminal states, number of spaces, subagents |
| Claude Code | `~/.claude/projects/**/*.jsonl` modified in the last 5 minutes | time, identifier, tokens and end of turn |

Conversation text is neither kept nor logged. If «Tokens per second» and «Subagents» are both off, transcripts are not read. `HERDR_APP_HOME` and `CLAUDE_CONFIG_DIR`, if set in the Shell's environment, change the two folders.

<details>
<summary><b>Known limits</b></summary>
<br>

- Tokens count **all** Claude Code sessions, even outside Herdr, except claude-mem's service sessions.
- Tokens arrive when a response ends: during a long response the line may stay flat.
- Herdr doesn't say how long an agent has been blocked: the wait is counted from when the HUD first sees it, and starts over if the HUD or Herdr App restarts.
- An interrupted Claude Code subagent stays counted for up to 5 minutes; one stuck on a command longer than 5 minutes stops being counted.
- Clicks on the 26 px covered by the bar go to the HUD, not to the window below.

</details>

## Development

```text
herdr_hud/
├── extension/          the extension's code
│   ├── extension.js    start and stop
│   ├── hud.js          joins data, windows, preferences and bar
│   ├── bar.js          appearance, click and drag
│   ├── herdrClient.js  reads the Herdr socket
│   ├── transcripts.js  reads the Claude Code transcripts
│   ├── windowTracker.js  Herdr App windows
│   ├── model.js · activity.js · placement.js   calculations, no GNOME
│   ├── prefs.js        preferences window
│   └── schemas/        GSettings keys
├── tests/              module tests
│   └── session/        requirement checks in an isolated GNOME Shell
├── docs/               website (GitHub Pages), specifications, plan and images
├── install.sh          installation and removal
└── LICENSE             MIT license
```

### Tests

```bash
tests/run.sh                                  # 45 module tests and coverage (80% minimum)
tests/session/run.sh /tmp/shots               # 22 checks in a headless GNOME Shell, with screenshots
DASH_TO_PANEL=1 tests/session/run.sh /tmp/shots   # the same, alongside dash-to-panel
tests/session/demo.sh                         # records the website GIFs into docs/media (needs ffmpeg)
```

The session test uses its own HOME, bus and socket, two virtual monitors and fake windows: **it does not touch your desktop**. It checks requirements R1–R9 of the specifications and ten enable/disable cycles. Run the two variants one after the other.

The screenshots and GIFs on this page come from there, so the data is fake; only the banner at the top is an illustration.

### Troubleshooting

```bash
journalctl --user -b -g herdr-hud             # log of the current session
gnome-extensions info herdr-hud@herdr.local     # extension state
```

### Documents

| Document | Italiano | English |
|:--|:-:|:-:|
| Overview and guide | [README.md](README.md) | README.en.md |
| Specifications: requirements, appearance, indicators and constraints | [SPECIFICHE.md](docs/SPECIFICHE.md) | [SPECIFICHE.en.md](docs/SPECIFICHE.en.md) |
| Development plan: phases, risks and choices made | [PIANO.md](docs/PIANO.md) | [PIANO.en.md](docs/PIANO.en.md) |

Update both languages together. If they differ, the Italian version prevails.

## License

Released under the [MIT](LICENSE) license.
