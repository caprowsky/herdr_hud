#!/usr/bin/env bash
# Installa o rimuove l'estensione Herdr HUD per l'utente corrente.
# Uso: ./install.sh            installa o aggiorna
#      ./install.sh --remove   disattiva e rimuove, preferenze comprese
set -euo pipefail

uuid="herdr-hud@herdr.local"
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
        echo "Installata in $target."
        echo "Esci dalla sessione e rientra per caricarla (su Wayland la Shell non si riavvia)."
        echo "Per spegnerla: gnome-extensions disable $uuid"
        ;;
    --remove)
        set_enabled no
        if [[ -d "$target" ]]; then
            glib-compile-schemas "$target/schemas"
            gsettings --schemadir "$target/schemas" reset-recursively org.gnome.shell.extensions.herdr-hud
            rm -rf "$target"
        fi
        echo "Rimossa."
        ;;
    *)
        echo "Uso: $0 [--remove]" >&2
        exit 2
        ;;
esac
