#!/usr/bin/env bash
# Prova i requisiti in una GNOME Shell headless isolata: non tocca il desktop in uso.
# Uso: tests/session/run.sh [cartella per gli screenshot]
# Con SESSION_LANG=it la sessione è in italiano (serve la lingua it_IT.UTF-8), altrimenti in inglese.
# Con DASH_TO_PANEL=1 carica anche una copia dell'estensione dash-to-panel installata.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
if [[ -z "${GROUP:-}" ]]; then
    # Un gruppo per sessione, in parallelo; l'esito è negativo se ne fallisce anche uno solo.
    out="$(realpath -m "${1:-$(mktemp -d -t herdr-hud-shots-XXXXXX)}")"
    mkdir -p "$out"
    declare -A pids
    for g in base clic posizione dati; do
        GROUP="$g" "$0" "$out" >"$out/$g.txt" 2>&1 &
        pids[$g]=$!
    done
    failed=0
    for g in base clic posizione dati; do
        wait "${pids[$g]}" || failed=1
        echo "=== $g"
grep -E -A4 '^(ok |FAIL|[0-9]+/[0-9]+|--- |nessuna|[0-9]+:)|JS ERROR' "$out/$g.txt" |
            grep -v -E '^--$|^$|dbus-daemon|Gdk-|evolution|calendar-server|connection to the bus|SpiRegistry' || echo "nessun esito: vedi $out/$g.txt"
    done
    echo "screenshot e log: $out"
    exit "$failed"
fi
work="$(mktemp -d -t herdr-hud-session-XXXXXX)"
shots="$(realpath -m "${1:-$work/shots}")"
trap 'rm -rf "$work"' EXIT

export HOME="$work/home" XDG_CONFIG_HOME="$work/home/.config" XDG_DATA_HOME="$work/home/.local/share"
export XDG_CACHE_HOME="$work/home/.cache" XDG_STATE_HOME="$work/home/.local/state" XDG_RUNTIME_DIR="$work/run"
export HERDR_APP_HOME="$work/herdr" SHOTS="$shots" ROOT="$root"
# La lingua arriva dal sistema, come per chi usa l'estensione: inglese, oppure SESSION_LANG=it.
export SESSION_LANG="${SESSION_LANG:-en}"
[[ "$SESSION_LANG" == it ]] && export LC_ALL=it_IT.UTF-8 || export LC_ALL=C.UTF-8
unset LANGUAGE DISPLAY WAYLAND_DISPLAY DBUS_SESSION_BUS_ADDRESS
extensions="$XDG_DATA_HOME/gnome-shell/extensions"
mkdir -p "$extensions" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_STATE_HOME" "$HERDR_APP_HOME" "$shots"
mkdir -m 700 "$XDG_RUNTIME_DIR"
cp -r "$root/extension" "$extensions/herdr-hud@caprowsky.github.io"
cp -r "$root/tests/session/helper" "$extensions/herdr-hud-helper@caprowsky.github.io"
glib-compile-schemas "$extensions/herdr-hud@caprowsky.github.io/schemas"
enabled="'herdr-hud-helper@caprowsky.github.io', 'herdr-hud@caprowsky.github.io'"
if [[ -n "${DASH_TO_PANEL:-}" ]]; then
    d2p="$(getent passwd "$(id -u)" | cut -d: -f6)/.local/share/gnome-shell/extensions/dash-to-panel@jderose9.github.com"
    cp -r "$d2p" "$extensions/"
    enabled+=", 'dash-to-panel@jderose9.github.com'"
fi
export ENABLED="[$enabled]"

status=0
timeout "${LIMIT:-90}" dbus-run-session -- bash -c '
    gsettings set org.gnome.shell enabled-extensions "$ENABLED"
    gsettings set org.gnome.shell welcome-dialog-last-shown-version "999"
    if [[ -n "${DASH_TO_PANEL:-}" ]]; then
        d2p="$XDG_DATA_HOME/gnome-shell/extensions/dash-to-panel@jderose9.github.com"
        set_d2p() { gsettings --schemadir "$d2p/schemas" set org.gnome.shell.extensions.dash-to-panel "$@"; }
        set_d2p panel-positions "{\"0\":\"TOP\",\"1\":\"TOP\"}"
        # Senza la versione salvata, la notifica di aggiornamento coprirebbe la barra.
        set_d2p extension-version "$(sed -n "s/.*\"version\": *\([0-9]*\).*/\1/p" "$d2p/metadata.json")"
    fi
    gnome-shell --headless --no-x11 --wayland-display hud-test \
        --virtual-monitor "${MONITOR_1:-1920x1080}" --virtual-monitor "${MONITOR_2:-1600x900}" >"$1/shell.log" 2>&1 &
    shell=$!
    WAYLAND_DISPLAY=hud-test GDK_BACKEND=wayland gjs -m "$ROOT/tests/session/${SCENARIO:-scenario.js}"
    code=$?
    kill $shell; wait $shell 2>/dev/null
    exit $code' _ "$work" || status=$?

cp "$work/shell.log" "$shots/$GROUP-shell.log"
echo "--- righe del log della Shell che riguardano il HUD"
grep -n -i -E 'herdr|JS ERROR' "$work/shell.log" || echo "nessuna"
exit "$status"
