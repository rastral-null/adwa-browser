#!/bin/bash
# Installed as the rpm/deb post-install scriptlet.
#
# This is electron-builder's stock after-install with two changes: it never
# references /usr/bin/ischroot, and it links the binary with plain ln instead
# of update-alternatives. Some distributions (ALT Linux, for one) have no
# ischroot at all, and rpm records every absolute path a scriptlet touches as a
# package dependency, so the stock script would make the package uninstallable
# there. The AppArmor block is irrelevant on those systems anyway.

# A plain symlink, not update-alternatives: some distributions (ALT Linux)
# ship an update-alternatives that is a symlink to /bin/true, which "succeeds"
# without creating anything, so the binary would never land in PATH.
rm -f '/usr/bin/${executable}'
ln -sf '/opt/${sanitizedProductName}/${executable}' '/usr/bin/${executable}'

# Check if user namespaces are supported by the kernel and working with a quick test:
if ! { [[ -L /proc/self/ns/user ]] && unshare --user true; }; then
    # Use SUID chrome-sandbox only on systems without user namespaces:
    chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
else
    chmod 0755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
fi

if hash update-mime-database 2>/dev/null; then
    update-mime-database /usr/share/mime || true
fi

if hash update-desktop-database 2>/dev/null; then
    update-desktop-database /usr/share/applications || true
fi

if hash gtk-update-icon-cache 2>/dev/null; then
    gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi

# Install an AppArmor profile where AppArmor is in use (Ubuntu 24+). The
# profile is only applied when this AppArmor build understands it.
if apparmor_status --enabled > /dev/null 2>&1; then
  APPARMOR_PROFILE_SOURCE='/opt/${sanitizedProductName}/resources/apparmor-profile'
  APPARMOR_PROFILE_TARGET='/etc/apparmor.d/${executable}'
  if apparmor_parser --skip-kernel-load --debug "$APPARMOR_PROFILE_SOURCE" > /dev/null 2>&1; then
    cp -f "$APPARMOR_PROFILE_SOURCE" "$APPARMOR_PROFILE_TARGET"
    if hash apparmor_parser 2>/dev/null; then
      apparmor_parser --replace --write-cache --skip-read-cache "$APPARMOR_PROFILE_TARGET"
    fi
  else
    echo "Skipping the installation of the AppArmor profile as this version of AppArmor does not seem to support the bundled profile"
  fi
fi
