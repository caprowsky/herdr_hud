#!/usr/bin/env bash
# Crea lo zip dell'estensione, per le release e per extensions.gnome.org.
# Uso: ./pack.sh [cartella di uscita]     (predefinita: quella corrente)
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
out="$(realpath -m "${1:-.}")"
mkdir -p "$out"
# gnome-extensions include da sé solo extension.js, prefs.js, metadata.json, stylesheet.css e gli schemi.
sources=(--extra-source=../LICENSE)
for file in "$root"/extension/*.js; do
    name="$(basename "$file")"
    [[ "$name" == extension.js || "$name" == prefs.js ]] || sources+=("--extra-source=$name")
done
gnome-extensions pack "$root/extension" --force --out-dir="$out" "${sources[@]}"
echo "$out/herdr-hud@caprowsky.github.io.shell-extension.zip"
