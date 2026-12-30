#!/usr/bin/env bash
# Rifà schermate e GIF di sito e documenti, in inglese e in italiano, con dati e finestre d'esempio.
# Uso: tests/session/media.sh     scrive in docs/img/{en,it} e docs/media/{en,it}; servono ffmpeg e ImageMagick
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d -t herdr-hud-media-XXXXXX)"
trap 'rm -rf "$work"' EXIT

# Schermate: sono quelle della prova dei requisiti, che quindi deve passare.
stills() {
    local in="$work/$1/stills" out="$root/docs/img/$1"
    mkdir -p "$out"
    SESSION_LANG="$1" "$root/tests/session/run.sh" "$in" >"$work/$1.txt" 2>&1 || { cat "$work/$1.txt"; return 1; }
    magick "$in/bar-idle.png" -crop 700x72+610+0 +repage -strip "$out/bar-idle.png"
    magick "$in/bar-hover.png" -crop 700x72+610+0 +repage -strip "$out/bar-hover.png"
    magick "$in/no-data.png" -crop 760x100+580+0 +repage -strip "$out/no-data.png"
    magick "$in/full-width.png" -crop 1920x240+0+0 +repage -resize 1600x -strip "$out/full-width.png"
    magick "$in/second-monitor.png" -resize 1600x -strip -colors 200 "$out/second-monitor.png"
    magick "$in/preferences.png" -crop 664x596+628+258 +repage -strip "$out/preferences.png"
}

clips() {
    local in="$work/$1/clips" out="$root/docs/media/$1" clip size still
    mkdir -p "$out"
    SESSION_LANG="$1" GROUP=demo SCENARIO=demo.js LIMIT=180 MONITOR_1=1280x720 MONITOR_2=1280x720 \
        "$root/tests/session/run.sh" "$in" >"$work/$1-clips.txt" 2>&1 || { tail -30 "$work/$1-clips.txt"; return 1; }
    for clip in status click drag hide preferences; do
        # Ogni ripresa inquadra solo la parte di schermo che serve; il trascinamento usa entrambi i monitor.
        case "$clip" in
            status) size="crop=860:300:210:0" ;;
            click) size="crop=1000:620:140:0" ;;
            drag) size="crop=2560:520:0:0,scale=1600:-1:flags=lanczos" ;;
            hide) size="crop=1280:720:0:0" ;;
            preferences) size="crop=1000:700:140:0" ;;
        esac
        ffmpeg -v error -y -f concat -i "$in/$clip/frames.txt" -vf \
            "$size,split[a][b];[a]palettegen=stats_mode=full:max_colors=160[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
            -fps_mode vfr -loop 0 "$out/$clip.gif"
        # Fermo immagine per chi preferisce meno movimento.
        still="$(sed -n "s/^file '\(.*\)'/\1/p" "$in/$clip/frames.txt" | tail -1)"
        ffmpeg -v error -y -i "$in/$clip/$still" -vf "$size" -frames:v 1 -update 1 "$out/$clip.png"
    done
}

# Una lingua dopo l'altra: tante sessioni insieme sovraccaricano la macchina e i tempi saltano.
for language in en it; do
    stills "$language"
    clips "$language"
    echo "$language: fatto"
done
