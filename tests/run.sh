#!/usr/bin/env bash
# Esegue i test con gjs e controlla la copertura minima (80%) dei moduli senza GNOME Shell.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf coverage
gjs --coverage-prefix="file://$PWD/extension" --coverage-output="$PWD/coverage" -m tests/run.js
awk -F: '
    /^SF:/ {f=$2; sub(".*/extension/", "", f)}
    /^LF:/ {lf=$2}
    /^LH:/ {pct=lf ? 100*$2/lf : 0; n++; printf "copertura %-16s %.0f%%\n", f, pct; if (pct < 80) bad=1}
    END {if (!n) print "nessun dato di copertura"; exit bad || !n}' coverage/coverage.lcov
