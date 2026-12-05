#!/bin/bash
# Re-captures the README screenshots into build/ using a throwaway profile.
# Each mode writes screenshot-<mode>.png; modes with a page also write
# screenshot-<mode>.page.png. Run from the repository root:
#   bash scripts/screenshots.sh
set -u
export PATH="$HOME/.local/opt/node/bin:$PATH"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/1000}"
if [ -z "${WAYLAND_DISPLAY:-}" ]; then
  export WAYLAND_DISPLAY=wayland-0
fi
cd "$(dirname "$0")/.."

# Adwa translates itself from the system language; pin it so the shots are
# reproducible (ADWA_LANG=en bash scripts/screenshots.sh for English).
export ADWA_LANG="${ADWA_LANG:-ru}"

wlr-randr --output DSI-1 --on >/dev/null 2>&1
ELECTRON=node_modules/electron/dist/electron
OMNI_JS="new Promise((r) => setTimeout(async () => {
  await openOmni();
  els.omniInput.value = 'Википедия';
  await loadSuggestions('Википедия');
  setTimeout(() => r(1), 400);
}, 700))"

shot() {
  local name="$1" mode="$2"
  shift 2
  local dir
  dir=$(mktemp -d /tmp/adwa-shot.XXXXXX)
  pkill -x electron 2>/dev/null
  sleep 1
  env ADWA_SHOT="$PWD/build/screenshot-$name.png" ADWA_SHOT_MODE="$mode" ADWA_WINDOWED=1 "$@" \
    timeout 90 "$ELECTRON" . --no-sandbox --ozone-platform=wayland --user-data-dir="$dir" >/dev/null 2>&1
  rm -rf "$dir"
  echo "wrote build/screenshot-$name.png"
}

shot newtab ""
shot omnibox "" ADWA_SHOT_JS="$OMNI_JS"
shot tabs tabs ADWA_SHOT_URL2="https://ru.wikipedia.org/wiki/Браузер"
shot menu menu
shot error error ADWA_SHOT_ERROR="https://adwa.invalid"

echo "done"
