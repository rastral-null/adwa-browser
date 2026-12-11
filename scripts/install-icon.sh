#!/bin/bash
# Installs Adwa's launcher and icon system-wide so the app shows up in the
# Phosh app grid (and every other app menu) even without the full package.
# Run as root, or let it ask for the password through pkexec:
#   bash scripts/install-icon.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(id -u)" -ne 0 ]; then
  # Prefer sudo: it keeps SUDO_USER, so the caller's session gets the app-grid
  # refresh signal at the end. pkexec is the graphical fallback (Phosh asks for
  # the password in a sheet), but it has no controlling terminal.
  if command -v sudo >/dev/null 2>&1; then
    exec sudo -- bash "$0" "$@"
  fi
  # Log out to a fresh group list: the current shell may predate the user's
  # desktop groups (e.g. after `usermod -aG`), and Phosh parks inside `/`.
  exec pkexec --user root env "HOME=$HOME" bash "$0" "$@"
fi

# The caller's identity is lost inside pkexec; take the invoking user's home
# from SUDO_USER/pkexec env instead of guessing.
invoker="${PKEXEC_UID:-${SUDO_UID:-}}"
# Packages install the binary at /opt/Adwa; a source checkout is run through
# the local Electron, so point the launcher at whatever really exists here.
exe="$(command -v adwa-browser 2>/dev/null || true)"
[ -x /opt/Adwa/adwa-browser ] && exe=/opt/Adwa/adwa-browser
# Not installed yet? Fall back to running this checkout through its Electron.
if [ -z "$exe" ] && [ -x "./node_modules/electron/dist/electron" ]; then
  exe="$PWD/scripts/adwa-dev.sh"
fi
[ -z "$exe" ] && exe=adwa-browser

install -d /usr/share/applications
sed -e "s|^Exec=.*|Exec=${exe} %U|" build/adwa-browser.desktop \
  > /usr/share/applications/adwa-browser.desktop
chmod 644 /usr/share/applications/adwa-browser.desktop

# hicolor is the fallback theme every shell looks at, at every size.
for size in 16 22 24 32 48 64 128 256 512; do
  src="build/icons/${size}x${size}/apps/adwa-browser.png"
  [ -f "$src" ] || continue
  install -D -m 644 "$src" "/usr/share/icons/hicolor/${size}x${size}/apps/adwa-browser.png"
done
install -D -m 644 build/icon.png /usr/share/icons/hicolor/1024x1024/apps/adwa-browser.png

# Symbolic icon for Phosh's top-panel indicators and overview tiles.
if [ -f build/icons/adwa-browser-symbolic.svg ]; then
  install -D -m 644 build/icons/adwa-browser-symbolic.svg \
    /usr/share/icons/hicolor/symbolic/apps/adwa-browser-symbolic.svg
fi

gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
update-desktop-database -q /usr/share/applications || true

# The shell only rescans the app list on this signal; without it the new
# entry appears after the next login.
if [ -n "$invoker" ]; then
  uid="$(id -u "$invoker" 2>/dev/null || echo "$invoker")"
  pkill -u "$uid" -SIGUSR1 gnome-shell 2>/dev/null || true
  pkill -u "$uid" -SIGUSR1 phosh 2>/dev/null || true
fi
echo "Installed /usr/share/applications/adwa-browser.desktop and hicolor icons."
