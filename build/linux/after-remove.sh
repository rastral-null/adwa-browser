#!/bin/bash
# Installed as the rpm/deb post-remove scriptlet. Same as electron-builder's
# stock version without the /usr/bin/ischroot guard (which would turn into a
# package dependency on distributions that do not ship ischroot) and without
# update-alternatives (see after-install).

# Delete the link to the binary. Mirrors the symlink made by after-install.
if [ -L '/usr/bin/${executable}' ]; then
    rm -f '/usr/bin/${executable}'
fi

APPARMOR_PROFILE_DEST='/etc/apparmor.d/${executable}'

if [ -f "$APPARMOR_PROFILE_DEST" ]; then
  if apparmor_status --enabled > /dev/null 2>&1; then
    if hash apparmor_parser 2>/dev/null; then
      apparmor_parser --remove "$APPARMOR_PROFILE_DEST" || true
    fi
  fi
  rm -f "$APPARMOR_PROFILE_DEST"
fi
