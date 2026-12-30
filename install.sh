#!/usr/bin/env bash
# Installa o rimuove l'estensione Herdr HUD per l'utente corrente.
# Uso: ./install.sh            installa o aggiorna
#      ./install.sh --remove   disattiva e rimuove, preferenze comprese
set -euo pipefail

# Messaggi nella lingua del sistema, come l'estensione: italiano, altrimenti inglese.
case "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}" in
    it*) say() { echo "$2"; } ;;
    *) say() { echo "$1"; } ;;
esac

uuid="herdr-hud@caprowsky.github.io"
source_dir="$(cd "$(dirname "$0")" && pwd)/extension"
target="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"

# La Shell scopre le estensioni nuove solo al login: si scrive l'elenco invece di usare gnome-extensions enable.
set_enabled() {
    python3 -I - "$uuid" "$1" <<'PY'
import ast, subprocess, sys
uuid, wanted = sys.argv[1], sys.argv[2] == "yes"
key = ["org.gnome.shell", "enabled-extensions"]
raw = subprocess.check_output(["gsettings", "get", *key], text=True).strip()
current = ast.literal_eval(raw.removeprefix("@as "))
updated = [e for e in current if e != uuid] + ([uuid] if wanted else [])
if updated != current:
    subprocess.check_call(["gsettings", "set", *key, str(updated)])
PY
}

case "${1:-}" in
    "")
        rm -rf "$target"
        mkdir -p "$(dirname "$target")"
        cp -r "$source_dir" "$target"
        glib-compile-schemas --strict "$target/schemas"
        set_enabled yes
        say "Installed in $target." "Installata in $target."
        say "Log out and back in to load it (on Wayland the Shell cannot restart)." \
            "Esci dalla sessione e rientra per caricarla (su Wayland la Shell non si riavvia)."
        say "To turn it off: gnome-extensions disable $uuid" "Per spegnerla: gnome-extensions disable $uuid"
        ;;
    --remove)
        set_enabled no
        if [[ -d "$target" ]]; then
            glib-compile-schemas "$target/schemas"
            gsettings --schemadir "$target/schemas" reset-recursively org.gnome.shell.extensions.herdr-hud
            rm -rf "$target"
        fi
        say "Removed." "Rimossa."
        ;;
    *)
        say "Usage: $0 [--remove]" "Uso: $0 [--remove]" >&2
        exit 2
        ;;
esac
