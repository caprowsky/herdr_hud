#!/usr/bin/env bash
# Registra le GIF del sito in una GNOME Shell isolata, con dati e finestre d'esempio.
# Uso: tests/session/demo.sh [cartella di uscita]     (predefinita: docs/media)
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$(realpath -m "${1:-$root/docs/media}")"
work="$(mktemp -d -t herdr-hud-demo-XXXXXX)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$out"

GROUP=demo SCENARIO=demo.js LIMIT=180 MONITOR_1=1280x720 MONITOR_2=1280x720 \
    "$root/tests/session/run.sh" "$work" || { tail -20 "$work/demo-shell.log"; exit 1; }

for clip in status click drag hide preferences; do
    # Ogni ripresa inquadra solo la parte di schermo che serve; il trascinamento usa entrambi i monitor.
    case "$clip" in
        status) size="crop=860:300:210:0" ;;
        click) size="crop=1000:620:140:0" ;;
        drag) size="crop=2560:520:0:0,scale=1600:-1:flags=lanczos" ;;
        hide) size="crop=1280:720:0:0" ;;
        preferences) size="crop=1000:700:140:0" ;;
    esac
    ffmpeg -v error -y -f concat -i "$work/$clip/frames.txt" -vf \
        "$size,split[a][b];[a]palettegen=stats_mode=full:max_colors=160[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
        -fps_mode vfr -loop 0 "$out/$clip.gif" &
    # Fermo immagine per chi preferisce meno movimento.
    still="$(sed -n "s/^file '\(.*\)'/\1/p" "$work/$clip/frames.txt" | tail -1)"
    ffmpeg -v error -y -i "$work/$clip/$still" -vf "$size" -frames:v 1 -update 1 "$out/$clip.png" &
done
wait
ls -la "$out"
