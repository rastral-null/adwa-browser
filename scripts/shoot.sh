#!/usr/bin/env bash
# Captures one README shot headlessly: <out>.png (shell), <out>.page.png (page
# view) and <out>.log (harness stdout, read by make-screenshots.py).
#
# Usage: scripts/shoot.sh <out-basename> [extra electron env/args...]
#   ADWA_SHOT_* variables are forwarded as-is, e.g.
#     ADWA_SHOT_MODE=tabs ADWA_SHOT_URL=… scripts/shoot.sh build/shots/tabs-ru
set -euo pipefail
cd "$(dirname "$0")/.."

out=${1:?usage: shoot.sh <out-basename>}
mkdir -p "$(dirname "$out")"

XDG_SESSION_TYPE= ADWA_SHOT_VIEWPORT="${ADWA_SHOT_VIEWPORT:-360x800}" ADWA_SHOT="$out.png" \
  timeout 150 node_modules/electron/dist/electron . \
    --no-sandbox --ozone-platform=headless --in-process-gpu \
    --force-device-scale-factor=3 \
    --user-data-dir="$(mktemp -d /tmp/adwa-shot.XXXX)" \
    >"$out.log" 2>&1 || true

grep -q '^SHOT {' "$out.log" || { echo "no capture: $out" >&2; tail -5 "$out.log" >&2; exit 1; }
