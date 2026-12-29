<div align="center">

<img src="build/icon.png" width="120" alt="Adwa" />

# Adwa

**A beautiful mobile browser for Adwaita / Phosh (GNOME Mobile).**

Chromium speed, GNOME looks, finger-first controls.

</div>

---

Adwa is a browser for Linux phones (Phosh, GNOME Mobile, PureOS, ALT Mobile and
friends). It is designed for a touchscreen and speaks the Adwaita design
language: large targets, smooth bottom sheets, careful typography, and light and
dark themes driven by `prefers-color-scheme`.

The interface is **multilingual out of the box**: it follows the system language
and ships English and Russian today. Other languages are a translation table
away — see [Languages](#languages).

## Features

- **Chromium engine** — modern web, WebGL, video, service workers.
- **Adwaita UI** — pill-shaped address bar on top, action bar at the bottom,
  bottom-sheet menus that slide in and out.
- **Smooth motion everywhere** — iOS-like easing, cascading tab cards, springy
  toasts, a soft fade from the splash screen.
- **Tabs** — live page thumbnails, four per page with swipe-between-pages
  navigation; private tabs in a separate session.
- **Ad and tracker blocking** — Ghostery/AdGuard lists, on by default.
- **Reader mode** — clean article text through Mozilla Readability.
- **Start page** — clock, search, frequently visited sites, recent history,
  and wallpapers: three built-in scenes or your own photo.
- **Address bar on top or bottom** — choose the classic top position or a
  bottom bar directly above the floating capsule in Settings → Appearance.
- **Adwa Mist glass** — the wide floating bottom capsule, address bar and sheets
  share one accent-tinted frosted material with a specular rim; pages end above
  it so every element stays visible. The capsule holds back, forward, home,
  reader mode, tabs and menu, and reader mode toggles back to the article.
- **Gestures** — swipe from the left edge to go back, from the right to go
  forward, pull down to reload with a progress ring: it fills as you pull,
  turns green with a short buzz at the trigger point, then spins while the
  page reloads.
- **File uploads** — a built-in touch file picker for `<input type="file">`
  (photos, downloads, folders) that works on Phosh without the crashing GTK
  dialog.
- **Downloads** — saved across restarts, with large photo preview cards.
- **Themes** — system, light, dark, pure-black OLED and a neutral Graphite
  variant of the dark palette.
- **Default browser** — registers for `http`, `https` and HTML files, accepts
  links from other apps, and can be set as default from Settings → Behaviour.
- **Find in page**, history, bookmarks, session restore.
- **Own error pages** — explained in your language, with a clear next step.

## Install

Prebuilt **aarch64** packages are produced by GitHub Actions and attached to
[Releases](../../releases).

### AppImage (universal)

```sh
chmod +x Adwa-*.AppImage
./Adwa-*.AppImage
```

### deb (Debian / Ubuntu / PureOS)

```sh
sudo apt install ./adwa_*.deb
adwa-browser
```

### rpm (Fedora / ALT)

```sh
sudo rpm -i adwa-*.rpm
adwa-browser
```

> The packages launch the engine with `--no-sandbox`, because they do not ship
> the setuid `chrome-sandbox` helper. To restore strict sandboxing, run
> `sudo chown root:root chrome-sandbox && sudo chmod 4755 chrome-sandbox` in the
> install directory (`/opt/Adwa`) and drop the flag from the `.desktop` file.

## Languages

Adwa picks its language from the system (via
`app.getPreferredSystemLanguages()`) and falls back to English. You can also
choose it in **Settings → Behaviour → Language**, or force it at launch:

```sh
adwa-browser --lang=ru        # or: ADWA_LANG=en adwa-browser
```

- `src/main/messages.js` — strings used by the main process (toasts, native
  context menus, greetings, page titles).
- `src/renderer/i18n.js` — every window: chrome, start page, error page, reader,
  splash.
- `src/main/i18n.js` — supported locales, language names and plural rules.

To add a language, copy the `en` table in both message files, translate it, and
add the code to `SUPPORTED`. Numbers, dates and plurals go through `Intl` and a
per-language plural map, so they follow the language too.

## Build

Locally:

```sh
npm ci
npm start                       # run from source
npm run dist                    # AppImage + deb + rpm for arm64 into dist/
```

In the cloud: every push to `main` makes GitHub Actions build the packages and
upload them as a workflow artifact; pushing a `v*` tag also publishes a release.

### App icon in the launcher

`npm run icons` renders every hicolor size (16–512 px) from `build/icon.png`;
`electron-builder.yml` ships them all, so the app grid gets a crisp Adwa tile.
To show the launcher and icon without installing the package (for example while
running from source), use:

```sh
bash scripts/install-icon.sh    # writes to /usr/share via sudo/pkexec
```

## Project layout

```
src/main/      main process: window, tabs, sessions, history, bookmarks, settings, i18n
src/preload/   IPC bridges (chrome and pages) + gestures
src/renderer/  UI: index (chrome), newtab, reader, error, splash, i18n
scripts/       icon generator, screenshot harness
build/         icon and screenshots
.github/       CI: arm64 packages and releases
```

## License

MIT. See [LICENSE](LICENSE).

Chromium © The Chromium Authors, Electron © OpenJS Foundation — under the MIT
license.
