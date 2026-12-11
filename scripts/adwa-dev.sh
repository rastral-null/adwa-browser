#!/bin/bash
# Launches Adwa from this checkout, so the app-grid icon works before the
# packages are installed. A packaged install uses /opt/Adwa/adwa-browser and
# does not need this script.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
electron="$here/node_modules/electron/dist/electron"
[ -x "$electron" ] || { echo "Adwa: run 'npm ci' in $here first" >&2; exit 1; }
exec "$electron" "$here" --no-sandbox "$@"
