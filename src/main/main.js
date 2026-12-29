'use strict';

// Launching from the app icon (phosh/gnome) runs without TMPDIR set, and on
// this system Chromium's child process launcher then fails to start the GPU
// process (error 1002), which aborts the whole app. Point TMPDIR at /tmp
// before Electron spawns anything.
if (!process.env.TMPDIR) process.env.TMPDIR = '/tmp';

const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  session,
  nativeTheme,
  Menu,
  shell,
  clipboard,
  nativeImage,
  WebContentsView,
  desktopCapturer,
  dialog
} = require('electron');

const { Settings, History, Bookmarks } = require('./library');
const {
  TabManager,
  NEWTAB_URL,
  setUiLocale,
  getUiLocale,
  localeQuery,
  unitLabels
} = require('./tabs');
const { pickLocale, localeFromArgv, engineName, LANGUAGE_NAMES } = require('./i18n');
const { t: tr } = require('./messages');
const {
  SEARCH_ENGINES,
  normalizeInput,
  searchUrl,
  isHttp,
  prettyUrl,
  formatBytes,
  hostOf,
  throttle
} = require('./util');
const { JsonStore } = require('./store');
const filePicker = require('./filepicker');

const RENDERER_DIR = path.join(__dirname, '..', 'renderer');

// UI strings follow the system language, with an explicit --lang= override
// (handy for testing and for launching in another language).
function resolveLocale() {
  const saved = settings?.get('uiLanguage');
  const forced = localeFromArgv() || process.env.ADWA_LANG || saved;
  if (forced) return pickLocale([forced]);
  return pickLocale(app.getPreferredSystemLanguages());
}

const t = (key, params) => tr(getUiLocale(), key, params);
const CHROME_PRELOAD = path.join(__dirname, '..', 'preload', 'chrome.js');
const ISLAND_PRELOAD = path.join(__dirname, '..', 'preload', 'island.js');
const ISLAND_HTML = path.join(RENDERER_DIR, 'island.html');
// The floating bottom bar lives in its own small view so pages can extend to
// the bottom edge and scroll behind it. Only this rectangle captures touches.
const ISLAND_VIEW_WIDTH = 372;
const ISLAND_VIEW_HEIGHT = 84;
const WALLPAPER_PRESETS = new Set(['none', 'mist', 'dusk', 'meadow']);
const WALLPAPER_EXT = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const WALLPAPER_MAX_BYTES = 40 * 1024 * 1024;
const PRIVATE_PARTITION = 'adwa-private';
const DEFAULT_BROWSER_DESKTOP = 'adwa-browser.desktop';
const BROWSER_MIMES = [
  'x-scheme-handler/http',
  'x-scheme-handler/https',
  'text/html',
  'application/xhtml+xml'
];
const isWayland = !!(process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland');

if (isWayland) {
  app.commandLine.appendSwitch('ozone-platform', 'wayland');
  app.commandLine.appendSwitch('enable-wayland-ime');
  app.commandLine.appendSwitch('wayland-text-input-version', '3');
  app.commandLine.appendSwitch('enable-features', 'WaylandWindowDecorations,WebRTCPipeWireCapturer');
}
app.commandLine.appendSwitch('touch-events', 'enabled');
app.commandLine.appendSwitch('enable-smooth-scrolling');
app.commandLine.appendSwitch('autoplay-policy', 'user-gesture-required');
// Share renderer processes between tabs of the same site to keep memory use
// lower on phones with many tabs open.
app.commandLine.appendSwitch('process-per-site');

app.setName('Adwa');

// URLs handed to Adwa by the desktop (default browser launch / clicking links).
function extractLaunchUrls(argv = []) {
  const urls = [];
  for (const raw of argv) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (!/^https?:\/\//i.test(value)) continue;
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') urls.push(parsed.href);
    } catch {
      /* not a URL */
    }
  }
  return urls;
}

let pendingLaunchUrls = extractLaunchUrls(process.argv);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine = []) => {
    const urls = extractLaunchUrls(commandLine);
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    if (!urls.length) return;
    if (tabs) openLaunchUrls(urls);
    else pendingLaunchUrls.push(...urls);
  });
}

function openLaunchUrls(urls) {
  if (!tabs || !urls.length) return;
  let reuseNewTab = !!(tabs.active && tabs.active.url === NEWTAB_URL);
  for (const url of urls) {
    if (reuseNewTab && tabs.active) {
      tabs.load(tabs.active, url);
      reuseNewTab = false;
    } else {
      tabs.create({ url, activate: true });
    }
  }
}

let mainWindow = null;
let islandView = null;
let islandOverlayKind = null;
let tabs = null;
let settings = null;
let history = null;
let bookmarks = null;
let sessionStore = null;
let downloadStore = null;
let blocker = null;
let adblockStatus = 'loading';
let privateSession = null;
const downloads = new Map();
let downloadSeq = 1;
let quitting = false;
const wallpaperCache = { key: '', url: '' };
// File inputs are served by Adwa's own mobile picker instead of Electron's
// native GTK dialog, which crashes under Phosh/Wayland. Each entry is one
// page waiting for an answer from the chrome renderer.
const pendingFilePicks = new Map();
let filePickSeq = 1;
// What the last long-press / right-click pointed at, until an action is chosen.
let contextMenuState = null;

const broadcast = (channel, payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
};

// ---- floating island (bottom bar) -----------------------------------------
function layoutIsland() {
  if (!islandView || !mainWindow || mainWindow.isDestroyed()) return;
  if (islandView.webContents.isDestroyed()) return;
  const { width, height } = mainWindow.getContentBounds();
  const w = Math.min(ISLAND_VIEW_WIDTH, Math.max(0, width));
  const h = Math.min(ISLAND_VIEW_HEIGHT, Math.max(0, height));
  try {
    islandView.setBounds({ x: Math.round((width - w) / 2), y: height - h, width: w, height: h });
  } catch {
    /* window closing */
  }
}

// Detach and re-add so the island is last in both the paint order and the
// input hit-test order; a plain addChildView on an existing child left pages
// receiving the touches aimed at the capsule.
function raiseIsland() {
  if (!islandView || !mainWindow || mainWindow.isDestroyed()) return;
  try {
    mainWindow.contentView.removeChildView(islandView);
  } catch {
    /* was not attached yet */
  }
  try {
    mainWindow.contentView.addChildView(islandView);
  } catch {
    /* ignore */
  }
  layoutIsland();
}

function setIslandVisible(visible) {
  if (!islandView || islandView.webContents.isDestroyed()) return;
  try {
    islandView.setVisible(!!visible);
  } catch {
    /* ignore */
  }
}

function islandState() {
  const state = tabs ? tabs.state() : { tabs: [], activeId: null, overlay: false, fullscreen: false };
  const active = state.tabs.find((tab) => tab.id === state.activeId) || null;
  return {
    count: state.tabs.length,
    activeId: state.activeId,
    canGoBack: !!(active && active.canGoBack),
    canGoForward: !!(active && active.canGoForward),
    canHome: !!(active && !active.isNewTab),
    canRead: !!(active && !active.isNewTab && (active.isReader || /^https?:/i.test(active.url))),
    isReader: !!(active && active.isReader),
    private: !!(active && active.private),
    overlay: islandOverlayKind,
    fullscreen: !!state.fullscreen
  };
}

function islandSettings() {
  return {
    accent: settings.get('accent') || 'blue',
    theme: settings.get('theme') || 'auto',
    locale: getUiLocale()
  };
}

function pushIslandState() {
  if (!islandView || islandView.webContents.isDestroyed()) return;
  try {
    islandView.webContents.send('island:state', islandState());
  } catch {
    /* ignore */
  }
}

function pushIslandSettings() {
  if (!islandView || islandView.webContents.isDestroyed()) return;
  try {
    islandView.webContents.send('island:settings', islandSettings());
  } catch {
    /* ignore */
  }
}

// ---- wallpapers for the start page ----------------------------------------
function wallpaperDir() {
  return path.join(userDataPath(), 'wallpapers');
}

function customWallpaperFile() {
  try {
    const name = fs.readdirSync(wallpaperDir()).find((entry) => entry.startsWith('custom.'));
    return name ? path.join(wallpaperDir(), name) : '';
  } catch {
    return '';
  }
}

// Kept small (<= 1440px, JPEG) so shipping it to start pages over IPC stays
// cheap and scrolling the home screen never fights a huge bitmap.
function customWallpaperDataUrl() {
  if (settings?.get('wallpaper') !== 'custom') return '';
  const file = customWallpaperFile();
  if (!file) return '';
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return '';
  }
  const key = `${file}:${stat.mtimeMs}:${stat.size}`;
  if (wallpaperCache.key === key) return wallpaperCache.url;
  try {
    const bytes = fs.readFileSync(file);
    const url = `data:image/jpeg;base64,${bytes.toString('base64')}`;
    wallpaperCache.key = key;
    wallpaperCache.url = url;
    return url;
  } catch {
    return '';
  }
}

function newtabSettings() {
  return {
    accent: settings.get('accent') || 'blue',
    theme: settings.get('theme') || 'auto',
    wallpaper: settings.get('wallpaper') || 'none',
    wallpaperImage: customWallpaperDataUrl()
  };
}

const notifyState = throttle(() => {
  if (!tabs) return;
  broadcast('state', tabs.state());
  pushIslandState();
}, 40);

function userDataPath() {
  return app.getPath('userData');
}

function windowBackground() {
  const theme = settings?.get('theme');
  if (theme === 'oled') return '#000000';
  if (theme === 'graphite') return '#26262b';
  return nativeTheme.shouldUseDarkColors ? '#1e1e1e' : '#fafafa';
}

function applyTheme(value) {
  // "oled" (pure black) and "graphite" (neutral grey) are variants of the dark
  // theme: Chromium still reports a dark colour scheme, the shell adds the
  // variant palette on top of it.
  if (value === 'oled' || value === 'graphite') nativeTheme.themeSource = 'dark';
  else nativeTheme.themeSource = value === 'light' || value === 'dark' ? value : 'system';
}

// Language forced by --lang=, ADWA_LANG or the Settings choice; '' = follow the system.
function languageOverride() {
  const saved = settings?.get('uiLanguage');
  const forced = localeFromArgv() || process.env.ADWA_LANG || saved;
  return forced ? pickLocale([forced]) : '';
}

function createWindow() {
  const localeOverride = languageOverride();
  const primary = screen.getPrimaryDisplay();
  // Fill the work area rather than going fullscreen: Phosh keeps its own top
  // panel on screen, and a fullscreen window is placed underneath it, which
  // cut the address bar in half. ADWA_WINDOWED keeps a small desktop window
  // for development.
  const windowed = !!process.env.ADWA_WINDOWED;
  const area = primary.workArea;
  const width = Math.min(primary.size.width, 560);
  const height = primary.size.height;

  mainWindow = new BrowserWindow({
    width: windowed ? Math.min(width, 460) : area.width,
    height: windowed ? Math.min(height, 920) : area.height,
    x: windowed ? undefined : area.x,
    y: windowed ? undefined : area.y,
    frame: false,
    show: false,
    roundedCorners: false,
    autoHideMenuBar: true,
    backgroundColor: windowBackground(),
    title: 'Adwa',
    webPreferences: {
      preload: CHROME_PRELOAD,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  Menu.setApplicationMenu(null);
  // Ask the compositor to maximise instead of covering the panel. The
  // screenshot harness resizes the surface itself, so leave it alone there.
  if (!windowed && !process.env.ADWA_SHOT) mainWindow.maximize();
  // A saved language override rides along in the URL so the first paint is
  // already translated. Keyboard focus lives in the page view, not the chrome,
  // so an in-place location.replace() would never run: the URL must be right
  // from the start. ready-to-show below waits for the first paint either way.
  mainWindow.loadFile(path.join(RENDERER_DIR, 'index.html'), {
    query: localeOverride ? { langOverride: localeOverride } : {}
  });

  mainWindow.webContents.on('console-message', (event, level, message) => {
    if (level >= 1) console.log('[ui]', message);
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());

  // BrowserWindow#ready-to-show never fires until a first frame is painted, and
  // Chromium skips paint when the window is still hidden. The screenshot
  // harness needs a real, visible surface; wait for the UI to commit instead.
  if (process.env.ADWA_SHOT) {
    mainWindow.webContents.once('dom-ready', () => {
      if (mainWindow.isVisible()) return;
      mainWindow.show();
      runShot();
    });
  }
  mainWindow.once('ready-to-show', () => {
    if (process.env.ADWA_SHOT) {
      mainWindow.show();
      runShot();
      return;
    }
    mainWindow.setOpacity(0);
    mainWindow.show();
    {
      const splash = new BrowserWindow({
        width: windowed ? Math.min(width, 460) : area.width,
        height: windowed ? Math.min(height, 920) : area.height,
        x: windowed ? undefined : area.x,
        y: windowed ? undefined : area.y,
        frame: false,
        show: true,
        roundedCorners: false,
        backgroundColor: windowBackground(),
        title: 'Adwa',
        webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
      });
      splash.loadFile(path.join(RENDERER_DIR, 'splash.html'));
      const close = () => {
        if (!splash.isDestroyed()) splash.destroy();
      };
      // Keep the splash until the shell has painted, with a cap so a window
      // that never paints cannot leave it stranded.
      setTimeout(close, 3000);
      // Fade the shell in under the splash for a soft hand-off. This must not
      // wait for the window's 'show' event: show() is called just above, and a
      // listener attached afterwards could miss it, leaving the window at
      // opacity 0 (invisible, though running) for the whole session.
      setTimeout(() => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        mainWindow.setOpacity(1);
        // Ask the compositor to raise us over whatever launched us.
        mainWindow.moveTop();
        mainWindow.focus();
        setTimeout(close, 220);
      }, 420);
    }
  });
  mainWindow.on('resize', () => {
    tabs?.layout();
    layoutIsland();
  });
  mainWindow.on('closed', () => {
    islandView = null;
    mainWindow = null;
  });
  mainWindow.on('enter-full-screen', () => {
    tabs?.layout();
    layoutIsland();
  });
  mainWindow.on('leave-full-screen', () => {
    tabs?.layout();
    layoutIsland();
  });

  tabs = new TabManager({
    win: mainWindow,
    settings,
    history,
    onState: () => notifyState(),
    onEvent: handleTabEvent,
    onViewAdded: () => raiseIsland(),
    onThumbnail: (dataUrl, tab) => broadcast('overlay-thumb', { src: dataUrl, id: tab?.id })
  });

  // The bottom capsule sits in a tiny transparent WebContentsView above the
  // pages. Pages now reach the bottom edge and are visible around the pill.
  islandView = new WebContentsView({
    webPreferences: {
      preload: ISLAND_PRELOAD,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });
  islandView.setBackgroundColor('#00000000');
  islandView.webContents.on('console-message', (event, level, message) => {
    if (level >= 1) console.log('[island]', message);
  });
  islandView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  islandView.webContents.on('will-navigate', (event) => event.preventDefault());
  mainWindow.contentView.addChildView(islandView);
  layoutIsland();
  islandView.webContents.loadFile(ISLAND_HTML);

  mainWindow.on('close', () => {
    if (!quitting) saveSession();
  });

  restoreOrCreateTabs();
  if (pendingLaunchUrls.length) {
    const urls = pendingLaunchUrls.splice(0);
    openLaunchUrls(urls);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// capturePage rejects with UnknownVizError right after a view is created or
// swapped, before its first frame is committed. Give it a few chances.
async function captureWithRetry(target, attempts = 10) {
  let page = null;
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    // A dying renderer throws instead of returning an empty image; remember
    // the reason so the failure message is not swallowed.
    page = await target.capturePage().catch((err) => {
      lastError = err;
      return null;
    });
    if (page && !page.isEmpty()) return page;
    await sleep(250);
  }
  if (lastError) console.error('capture failed:', lastError.message);
  return null;
}

async function waitForAnimations(wc, timeout) {
  const probe = `(() => {
    const running = document.getAnimations().filter((a) => a.playState === 'running');
    return running.length === 0 ? 0 : Math.min(4000, Math.max(...running.map((a) => a.effect?.getComputedTiming().endTime || 0)) + 100);
  })()`;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const wait = await wc.executeJavaScript(probe).catch(() => 0);
    if (!wait) return;
    await sleep(Math.min(wait, deadline - Date.now()));
  }
}

async function runShot() {
  const target = process.env.ADWA_SHOT;
  const mode = process.env.ADWA_SHOT_MODE || '';
  // Without a compositor (SSH, CI) the window cannot be shown, so pick a
  // phone-sized surface for the shell before anything is measured.
  if (process.env.ADWA_SHOT_VIEWPORT) {
    const [width, height] = process.env.ADWA_SHOT_VIEWPORT.split('x').map(Number);
    if (width > 0 && height > 0) mainWindow.setContentSize(width, height);
  }
  try {
    await sleep(2600);
    if (process.env.ADWA_SHOT_URL && tabs && tabs.active && !process.env.ADWA_SHOT_ERROR) {
      try {
        await tabs.load(tabs.active, process.env.ADWA_SHOT_URL);
      } catch {
        /* error page will show */
      }
      await sleep(3500);
    }
    if (process.env.ADWA_SHOT_URL2 && tabs) {
      // Space-separated: the tab grid needs more than one extra tab.
      for (const url of process.env.ADWA_SHOT_URL2.split(/\s+/).filter(Boolean)) {
        tabs.create({ url, activate: false });
      }
      await sleep(4000);
    }
    if (mode === 'reader') {
      // The reader lives in the page view, which reloads onto reader.html.
      try {
        await tabs.reader();
      } catch {
        /* ignore */
      }
      await sleep(3200);
      if (process.env.ADWA_SHOT_JS) {
        const result = await mainWindow.webContents
          .executeJavaScript(process.env.ADWA_SHOT_JS)
          .catch(() => undefined);
        if (result !== undefined) console.log('SHOTJS', result);
      }
    } else if (mode === 'find') {
      try {
        await mainWindow.webContents.executeJavaScript('openFind()');
        await sleep(500);
        const query = process.env.ADWA_SHOT_FIND || 'the';
        await mainWindow.webContents.executeJavaScript(
          `els.findInput.value = ${JSON.stringify(query)}; runFind(true);`
        );
      } catch {
        /* ignore */
      }
      await sleep(1400);
    } else if (mode) {
      try {
        await mainWindow.webContents.executeJavaScript(
          `(() => {
            const map = {
              omni: openOmni,
              tabs: openTabs,
              menu: openMenu,
              settings: () => openSettings(),
              history: () => openList('history'),
              bookmarks: () => openList('bookmarks'),
              downloads: () => openList('downloads'),
              find: openFind
            };
            const fn = map[${JSON.stringify(mode)}];
            if (fn) fn();
          })()`
        );
        if (process.env.ADWA_SHOT_JS) {
          // executeJavaScript is not subject to the page's CSP, unlike eval.
          const result = await mainWindow.webContents.executeJavaScript(process.env.ADWA_SHOT_JS);
          if (result !== undefined) console.log('SHOTJS', result);
        }
      } catch (err) {
        console.error('shot script failed', err);
      }
      await sleep(1600);
    } else if (process.env.ADWA_SHOT_JS && !process.env.ADWA_SHOT_ERROR) {
      // Run custom setup for the plain start-page shot too. The error page is
      // only attached once the failed tab is shown, so scripts run on the shell
      // would be torn down with the frame.
      try {
        await mainWindow.webContents.executeJavaScript(process.env.ADWA_SHOT_JS);
      } catch (err) {
        console.error('shot script failed', err);
      }
      await sleep(1600);
    }
    if (process.env.ADWA_SHOT_ERROR) {
      // Show the error page on the visible tab: a hidden view never paints.
      tabs.showError(tabs.active, {
        url: process.env.ADWA_SHOT_ERROR,
        code: -105,
        description: 'ERR_NAME_NOT_RESOLVED'
      });
      await sleep(2200);
    }
    if (process.env.ADWA_SHOT_JS_PAGE && tabs && tabs.active) {
      // Probe the page view from the shell: page renderers are sandboxed and
      // cannot be scripted through the shell's own webContents.
      try {
        console.log(
          'SHOTJS',
          await tabs.active.wc.executeJavaScript(process.env.ADWA_SHOT_JS_PAGE)
        );
      } catch (err) {
        console.error('page shot script failed', err);
      }
    }
    // Sheets are DOM in the shell and overlap the page view's area, so the
    // shell has to paint them with the view hidden; everything else (start
    // page, omnibox, reader) is page content and keeps the view visible.
    const sheetMode =
      !!process.env.ADWA_SHOT_MODE && !['omni', 'reader'].includes(process.env.ADWA_SHOT_MODE);
    if (sheetMode && tabs) {
      await tabs.setOverlay(true).catch(() => {});
      await sleep(900);
    }
    // Nothing is on screen in a headless run, so Chromium throttles the shell's
    // animations and a capture catches cards mid-fade. Let them finish first.
    await waitForAnimations(mainWindow.webContents, 2500);
    // The frame after a transform animation ends can still be composited with
    // the old layer offset; give the compositor one more second to settle.
    await sleep(1000);
    if (process.env.ADWA_SHOT_JS_AFTER) {
      try {
        const result = await mainWindow.webContents.executeJavaScript(process.env.ADWA_SHOT_JS_AFTER);
        if (result !== undefined) console.log('SHOTJS', result);
      } catch (err) {
        console.error('after shot script failed', err);
      }
      await sleep(900);
    }
    const chrome = await captureWithRetry(mainWindow.webContents);
    if (!chrome) throw new Error('chrome capture failed');
    fs.writeFileSync(target, chrome.toPNG());
    if (tabs && tabs.active) {
      const page = await captureWithRetry(tabs.active.wc);
      if (page) fs.writeFileSync(target.replace(/\.png$/, '') + '.page.png', page.toPNG());
    }
    const display = screen.getPrimaryDisplay();
    console.log(
      'SHOT',
      JSON.stringify({
        chrome: chrome.getSize(),
        display: {
          size: display.size,
          scaleFactor: display.scaleFactor,
          bounds: display.bounds
        },
        tabBounds: tabs?.bounds()
      })
    );
  } catch (err) {
    console.error('shot failed', err);
  }
  app.exit(0);
}

function restoreOrCreateTabs() {
  let restored = false;
  if (settings.get('restoreTabs')) {
    const saved = sessionStore.get();
    if (Array.isArray(saved.tabs) && saved.tabs.length) {
      for (const entry of saved.tabs) {
        if (entry && isHttp(entry.url)) {
          tabs.create({ url: entry.url, activate: false });
          restored = true;
        }
      }
      if (restored) {
        const active = tabs.list().find((t) => t.url === saved.activeUrl);
        tabs.activate((active || tabs.list()[tabs.list().length - 1]).id, { skipCapture: true });
      }
    }
  }
  if (!restored) {
    // A URL passed on the command line (opening Adwa as the default browser)
    // is loaded straight into the first tab instead of flashing a new tab.
    const first = pendingLaunchUrls.shift();
    tabs.create({ url: first || NEWTAB_URL });
  }
}

function saveSession() {
  if (!tabs) return;
  try {
    sessionStore.replace(tabs.serializeSession());
    sessionStore.flush();
  } catch {
    /* ignore */
  }
}

function handleTabEvent(type, payload) {
  if (type === 'toast') {
    broadcast('toast', payload);
  } else if (type === 'focus-omnibox') {
    broadcast('focus-omnibox');
  } else if (type === 'escape') {
    broadcast('escape');
  } else if (type === 'open-find') {
    broadcast('open-find');
  } else if (type === 'find-result') {
    broadcast('find-result', payload);
  } else if (type === 'fullscreen') {
    broadcast('fullscreen', payload);
    // The floating capsule is hidden together with the bars in fullscreen.
    setIslandVisible(!payload?.value && !tabs?.overlay);
  } else if (type === 'tab-activated') {
    broadcast('tab-activated', payload);
  } else if (type === 'context-menu') {
    const tab = tabs?.tabs.get(Number(payload?.tabId));
    openContextMenu(tab, payload?.params || {}, { fromTouch: false });
  }
}

function setupSession(ses) {
  ses.setPermissionRequestHandler((wc, permission, callback) => {
    const allowed = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock']);
    if (allowed.has(permission)) return callback(true);
    callback(false);
  });
  ses.setPermissionCheckHandler((wc, permission) => {
    const allowed = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock']);
    return allowed.has(permission);
  });

  ses.on('will-download', (event, item) => {
    const id = downloadSeq++;
    const dir = app.getPath('downloads');
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      /* ignore */
    }
    const filename = item.getFilename() || 'download';
    const savePath = uniquePath(dir, filename);
    item.setSavePath(savePath);

    const record = {
      id,
      filename,
      savePath,
      url: item.getURL(),
      totalBytes: item.getTotalBytes(),
      receivedBytes: 0,
      state: 'progressing',
      startedAt: Date.now(),
      doneAt: null,
      kind: IMAGE_FILE.test(filename) ? 'image' : 'file',
      thumb: ''
    };
    downloads.set(id, { item, record });
    item.on('updated', (e, state) => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      record.state = state === 'interrupted' ? 'interrupted' : state === 'progressing' ? 'progressing' : 'done';
      notifyDownloads();
    });
    item.once('done', (e, state) => {
      record.state = state;
      record.receivedBytes = item.getReceivedBytes();
      record.doneAt = Date.now();
      persistDownloads();
      if (state === 'completed' && record.kind === 'image') makeDownloadThumb(record);
      notifyDownloads();
      broadcast('toast', {
        text:
          state === 'completed'
            ? t('download.done', { name: filename })
            : t('download.failed', { name: filename })
      });
    });
    persistDownloads();
    notifyDownloads();
    broadcast('toast', { text: t('download.start', { name: filename }) });
  });
}

const IMAGE_FILE = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const DOWNLOAD_HISTORY_LIMIT = 150;

// Persist the download list (and image thumbnails) so it survives restarts.
function persistDownloads() {
  if (!downloadStore) return;
  const items = [...downloads.values()]
    .map(({ record }) => ({ ...record }))
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, DOWNLOAD_HISTORY_LIMIT);
  downloadStore.replace({ items });
}

function hydrateDownloads() {
  const items = downloadStore ? downloadStore.get('items') : null;
  if (!Array.isArray(items)) return;
  let maxId = 0;
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const id = Number(raw.id) || 0;
    if (!id || downloads.has(id)) continue;
    const state =
      raw.state === 'completed' || raw.state === 'cancelled' || raw.state === 'failed'
        ? raw.state
        : 'failed';
    const record = {
      id,
      filename: String(raw.filename || 'download'),
      savePath: String(raw.savePath || ''),
      url: String(raw.url || ''),
      totalBytes: Number(raw.totalBytes) || 0,
      receivedBytes: Number(raw.receivedBytes) || 0,
      state,
      startedAt: Number(raw.startedAt) || Date.now(),
      doneAt: Number(raw.doneAt) || null,
      kind: raw.kind === 'image' ? 'image' : 'file',
      thumb: typeof raw.thumb === 'string' ? raw.thumb : ''
    };
    downloads.set(id, { item: null, record });
    maxId = Math.max(maxId, id);
  }
  downloadSeq = Math.max(downloadSeq, maxId + 1);
}

function makeDownloadThumb(record) {
  if (!record || record.thumb || !record.savePath) return;
  setImmediate(() => {
    try {
      if (!fs.existsSync(record.savePath)) return;
      const image = nativeImage.createFromPath(record.savePath);
      if (image.isEmpty()) return;
      const size = image.getSize();
      const max = 640;
      const scale = Math.min(1, max / Math.max(size.width || 1, size.height || 1));
      const resized =
        scale < 1
          ? image.resize({
              width: Math.max(1, Math.round(size.width * scale)),
              height: Math.max(1, Math.round(size.height * scale)),
              quality: 'good'
            })
          : image;
      const jpeg = resized.toJPEG(72);
      if (!jpeg.length) return;
      record.thumb = `data:image/jpeg;base64,${jpeg.toString('base64')}`;
      persistDownloads();
      notifyDownloads();
    } catch {
      /* keep the plain file row */
    }
  });
}

function uniquePath(dir, filename) {
  const safe = filename.replace(/[/\\?%*:|"<>]/g, '_');
  let target = path.join(dir, safe);
  const ext = path.extname(safe);
  const base = path.basename(safe, ext);
  let i = 1;
  while (fs.existsSync(target)) {
    target = path.join(dir, `${base} (${i})${ext}`);
    i += 1;
  }
  return target;
}

function serializableDownloads() {
  return [...downloads.values()]
    .map(({ record }) => ({
      ...record,
      sizeLabel: record.totalBytes ? formatBytes(record.totalBytes, unitLabels(), t('bytes.zero')) : '',
      progress: record.totalBytes ? record.receivedBytes / record.totalBytes : 0
    }))
    .sort((a, b) => b.startedAt - a.startedAt);
}

const notifyDownloads = throttle(() => broadcast('downloads', serializableDownloads()), 120);

const adblockRegistered = new WeakSet();

// The blocker's cosmetic-filter IPC handlers are global and it registers them
// again for every session, which Electron refuses. The network listeners are
// global too, so blocking once on the default session covers private tabs as
// well and the blocker is never enabled twice.
function enableBlocking(ses) {
  if (!ses || adblockRegistered.has(ses)) return;
  blocker.enableBlockingInSession(ses);
  adblockRegistered.add(ses);
}

async function initAdblock() {
  try {
    const { ElectronBlocker } = require('@ghostery/adblocker-electron');
    // The cache file keeps the last good lists, so a phone that is offline (or
    // behind a captive portal) still blocks instead of losing its filters.
    const cachePath = path.join(userDataPath(), 'adblock-engine.bin');
    const cache = {
      path: cachePath,
      read: fs.promises.readFile,
      write: fs.promises.writeFile
    };
    try {
      blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, cache);
    } catch (err) {
      if (!fs.existsSync(cachePath)) throw err;
      console.warn('Adblock lists refresh failed, using the cache:', err.message);
      blocker = await ElectronBlocker.fromLists(fetch, [], cache);
    }
    enableBlocking(session.defaultSession);
    adblockStatus = 'ready';
    applyAdblock();
  } catch (err) {
    adblockStatus = 'error';
    console.warn('Adblock init failed:', err.message);
  }
  broadcast('adblock-status', adblockStatus);
}

function applyAdblock() {
  if (!blocker) return;
  const ses = session.defaultSession;
  try {
    if (settings.get('adblock')) enableBlocking(ses);
    else if (blocker.isBlockingEnabled(ses)) {
      blocker.disableBlockingInSession(ses);
      adblockRegistered.delete(ses);
    }
  } catch (err) {
    console.warn('Adblock toggle failed:', err.message);
  }
}

function newtabData(sender) {
  const engine = SEARCH_ENGINES[settings.get('searchEngine')] || SEARCH_ENGINES.duckduckgo;
  return {
    topSites: history.topSites(8).map((s) => ({
      ...s,
      initial: (s.title || s.host || '?').trim().charAt(0).toUpperCase()
    })),
    bookmarks: bookmarks.items.slice(0, 8),
    recent: history.list('', 5),
    searchEngine: engineName(settings.get('searchEngine'), getUiLocale()),
    ...newtabSettings(),
    greeting: greetingText(),
    locale: getUiLocale(),
    language: getUiLocale(),
    private: false
  };
}

function getPreferredLanguages() {
  return app.getPreferredSystemLanguages();
}

function greetingText() {
  const hour = new Date().getHours();
  if (hour < 5) return t('greeting.night');
  if (hour < 12) return t('greeting.morning');
  if (hour < 18) return t('greeting.day');
  return t('greeting.evening');
}

// ---- default browser -------------------------------------------------------
function runCommand(file, args) {
  return new Promise((resolve) => {
    try {
      execFile(file, args, { timeout: 5000 }, (error, stdout) => {
        resolve({ ok: !error, stdout: String(stdout || '').trim(), error: error ? String(error.message || error) : '' });
      });
    } catch (err) {
      resolve({ ok: false, stdout: '', error: String(err) });
    }
  });
}

function desktopId(value) {
  return String(value || '').trim().split('/').pop().toLowerCase();
}

function prettyDesktopName(id) {
  const base = String(id || '').trim().split('/').pop();
  if (!base) return '';
  let name = base.replace(/\.desktop$/i, '');
  if (/^org\.gnome\./i.test(name)) name = name.replace(/^org\.gnome\./i, '');
  name = name.replace(/[-_.]+/g, ' ').trim();
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
}

async function getDefaultBrowserInfo() {
  const http = await runCommand('xdg-mime', ['query', 'default', 'x-scheme-handler/http']);
  const https = await runCommand('xdg-mime', ['query', 'default', 'x-scheme-handler/https']);
  const current = http.stdout || https.stdout || '';
  const isDefault =
    desktopId(http.stdout) === DEFAULT_BROWSER_DESKTOP &&
    (!https.stdout || desktopId(https.stdout) === DEFAULT_BROWSER_DESKTOP);
  return {
    isDefault,
    current,
    currentName: prettyDesktopName(current),
    desktop: DEFAULT_BROWSER_DESKTOP
  };
}

async function setDefaultBrowser() {
  await runCommand('xdg-settings', ['set', 'default-web-browser', DEFAULT_BROWSER_DESKTOP]);
  for (const mime of BROWSER_MIMES) {
    await runCommand('xdg-mime', ['default', DEFAULT_BROWSER_DESKTOP, mime]);
  }
  let info = await getDefaultBrowserInfo();
  if (!info.isDefault) {
    // Some minimal desktops lack a working xdg-mime helper; gio writes the
    // same mimeapps.list database directly.
    for (const mime of BROWSER_MIMES) {
      await runCommand('gio', ['mime', mime, DEFAULT_BROWSER_DESKTOP]);
    }
    info = await getDefaultBrowserInfo();
  }
  return info;
}

function registerIpc() {
  ipcMain.handle('ui:ready', () => {
    broadcast('settings', settings.all());
    broadcast('adblock-status', adblockStatus);
    broadcast('app-info', appInfo());
    return {
      state: tabs.state(),
      settings: settings.all(),
      downloads: serializableDownloads(),
      info: appInfo()
    };
  });

  ipcMain.handle('ui:metrics', (event, metrics) => {
    if (tabs) tabs.setMetrics(metrics || {});
  });

  ipcMain.handle('ui:overlay', async (event, payload) => {
    if (!tabs) return false;
    const open = typeof payload === 'object' && payload ? !!payload.open : !!payload;
    const kind = typeof payload === 'object' && payload ? payload.kind || null : null;
    islandOverlayKind = open ? kind : null;
    await tabs.setOverlay(open);
    raiseIsland();
    setIslandVisible(!tabs.overlay && !tabs.mediaFullscreen);
    pushIslandState();
    return tabs.overlay;
  });

  ipcMain.handle('island:ready', () => ({
    state: islandState(),
    settings: islandSettings()
  }));

  ipcMain.handle('island:overlay', (event, payload = {}) => {
    if (!islandView || event.sender !== islandView.webContents) return false;
    if (payload.kind === 'tabs') broadcast('open-tabs');
    else if (payload.kind === 'menu') broadcast('open-menu');
    return true;
  });

  ipcMain.handle('state:get', () => tabs.state());

  ipcMain.handle('tab:new', (event, payload = {}) => {
    const tab = tabs.create({
      url: payload.url || NEWTAB_URL,
      private: !!payload.private,
      activate: payload.activate !== false
    });
    return tab ? tab.id : null;
  });

  ipcMain.handle('tab:close', (event, id) => {
    tabs.close(Number(id));
  });

  ipcMain.handle('tab:activate', (event, id) => {
    tabs.activate(Number(id));
  });

  ipcMain.handle('tab:navigate', (event, payload = {}) => {
    const url = normalizeInput(payload.url, settings.get('searchEngine'));
    if (url) tabs.navigate(url);
  });

  ipcMain.handle('tab:action', (event, payload = {}) => {
    const action = payload.action;
    if (action === 'back') tabs.goBack();
    else if (action === 'forward') tabs.goForward();
    else if (action === 'reload') tabs.reload();
    else if (action === 'stop') tabs.stop();
    else if (action === 'home') tabs.navigate(tabs.defaultUrl());
    else if (action === 'desktop') tabs.toggleDesktop();
    else if (action === 'reader') tabs.reader();
    else if (action === 'find') tabs.find(payload.text, payload.forward !== false);
    else if (action === 'find-stop') tabs.stopFind();
  });

  ipcMain.handle('tab:thumbnails', () => tabs.thumbnails());

  ipcMain.handle('history:list', (event, payload = {}) => ({
    items: history.list(payload.query || '', payload.limit || 300)
  }));

  ipcMain.handle('history:clear', () => {
    history.clear();
    broadcast('history-changed');
    return true;
  });

  ipcMain.handle('history:remove', (event, url) => {
    history.remove(url);
    broadcast('history-changed');
    return true;
  });

  ipcMain.handle('bookmarks:list', () => ({ items: bookmarks.items }));

  ipcMain.handle('bookmarks:toggle', (event, payload = {}) => {
    const tab = tabs.active;
    const url = payload.url || (tab && isHttp(tab.url) ? tab.url : '');
    if (!url) return false;
    const added = bookmarks.toggle(url, payload.title || tab?.title || prettyUrl(url, { t }), tab?.favicon || '');
    notifyState();
    return added;
  });

  ipcMain.handle('bookmarks:remove', (event, url) => {
    bookmarks.remove(url);
    notifyState();
    return true;
  });

  ipcMain.handle('settings:get', () => settings.all());

  ipcMain.handle('settings:set', (event, payload = {}) => {
    const allowed = new Set([
      'searchEngine',
      'adblock',
      'theme',
      'accent',
      'wallpaper',
      'toolbarPosition',
      'historyEnabled',
      'suggestions',
      'mobileSite',
      'restoreTabs',
      'uiLanguage'
    ]);
    if (!allowed.has(payload.key)) return settings.all();
    if (payload.key === 'wallpaper') {
      const value = payload.value;
      if (!WALLPAPER_PRESETS.has(value) && !(value === 'custom' && customWallpaperFile())) {
        return settings.all();
      }
    }
    if (payload.key === 'toolbarPosition' && payload.value !== 'top' && payload.value !== 'bottom') {
      return settings.all();
    }
    settings.set(payload.key, payload.value);
    if (payload.key === 'theme') {
      applyTheme(payload.value);
      mainWindow?.setBackgroundColor(windowBackground());
    }
    if (payload.key === 'adblock') applyAdblock();
    if (payload.key === 'uiLanguage') {
      setUiLocale(resolveLocale());
    }
    broadcast('settings', settings.all());
    pushIslandSettings();
    tabs?.pushSettings(newtabSettings());
    if (payload.key === 'wallpaper') notifyState();
    return settings.all();
  });

  ipcMain.handle('wallpaper:preview', () => customWallpaperDataUrl());

  ipcMain.handle('wallpaper:choose', async (event) => {
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return { ok: false };
    }
    // Reuse the in-shell mobile file picker (no native GTK dialog on Phosh).
    for (const [id, request] of [...pendingFilePicks]) {
      if (request.wc === event.sender) settleFilePick(id, null);
    }
    const id = filePickSeq++;
    const request = {
      id,
      wc: event.sender,
      tabId: null,
      multiple: false,
      directory: false,
      accept: 'image/*',
      resolve: null,
      onDestroyed: null
    };
    const picked = await new Promise((resolve) => {
      request.resolve = resolve;
      pendingFilePicks.set(id, request);
      request.onDestroyed = () => {
        if (!pendingFilePicks.has(id)) return;
        pendingFilePicks.delete(id);
        resolve(null);
      };
      if (event.sender.isDestroyed()) {
        request.onDestroyed();
        return;
      }
      event.sender.once('destroyed', request.onDestroyed);
      broadcast('file-picker:open', {
        id,
        multiple: false,
        directory: false,
        accept: 'image/*'
      });
    });
    if (!picked || !Array.isArray(picked.files) || !picked.files.length) {
      return { ok: true, picked: false };
    }
    const file = picked.files[0];
    try {
      if (!WALLPAPER_EXT.test(file.name || 'image.jpg')) {
        broadcast('toast', { text: t('wallpaper.unsupported') });
        return { ok: true, picked: false };
      }
      const buffer = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data || []);
      if (!buffer.length || buffer.length > WALLPAPER_MAX_BYTES) {
        broadcast('toast', { text: t('wallpaper.tooLarge') });
        return { ok: true, picked: false };
      }
      const image = nativeImage.createFromBuffer(buffer);
      if (image.isEmpty()) {
        broadcast('toast', { text: t('wallpaper.unsupported') });
        return { ok: true, picked: false };
      }
      const size = image.getSize();
      const scale = Math.min(1, 1440 / Math.max(size.width || 1, size.height || 1));
      const resized =
        scale < 1
          ? image.resize({
              width: Math.max(1, Math.round(size.width * scale)),
              height: Math.max(1, Math.round(size.height * scale)),
              quality: 'good'
            })
          : image;
      const jpeg = resized.toJPEG(84);
      if (!jpeg.length) {
        broadcast('toast', { text: t('wallpaper.unsupported') });
        return { ok: true, picked: false };
      }
      const dir = wallpaperDir();
      fs.mkdirSync(dir, { recursive: true });
      for (const old of fs.readdirSync(dir)) {
        if (old.startsWith('custom.')) {
          try {
            fs.unlinkSync(path.join(dir, old));
          } catch {
            /* ignore */
          }
        }
      }
      // Always stored as JPEG: it keeps the data URL sent to the start page small.
      fs.writeFileSync(path.join(dir, 'custom.jpg'), jpeg);
      wallpaperCache.key = '';
      wallpaperCache.url = '';
      settings.set('wallpaper', 'custom');
      broadcast('settings', settings.all());
      pushIslandSettings();
      tabs?.pushSettings(newtabSettings());
      notifyState();
      return { ok: true, picked: true, settings: settings.all() };
    } catch {
      broadcast('toast', { text: t('wallpaper.unsupported') });
      return { ok: true, picked: false };
    }
  });

  // Remote suggestions are fetched at most once per query and reused for the
  // lifetime of the app, so revisiting a query opens instantly.
  const suggestCache = new Map();

  ipcMain.handle('suggest', async (event, payload = {}) => {
    const query = String(payload.query || '').trim();
    if (!query) return [];
    const results = [];
    const seen = new Set();

    const local = [...bookmarks.items, ...history.entries]
      .filter((e) => {
        const q = query.toLowerCase();
        return (e.url || '').toLowerCase().includes(q) || (e.title || '').toLowerCase().includes(q);
      })
      .slice(0, 5);

    for (const entry of local) {
      if (seen.has(entry.url)) continue;
      seen.add(entry.url);
      results.push({
        type: 'history',
        title: entry.title || prettyUrl(entry.url, { t }),
        url: entry.url
      });
    }

    const engine = SEARCH_ENGINES[settings.get('searchEngine')] || SEARCH_ENGINES.duckduckgo;
    const cacheKey = `${settings.get('searchEngine')}\u0000${query}`;
    if (settings.get('suggestions') && engine.suggest && suggestCache.has(cacheKey)) {
      for (const phrase of suggestCache.get(cacheKey)) {
        const url = searchUrl(phrase, settings.get('searchEngine'));
        if (seen.has(url)) continue;
        seen.add(url);
        results.push({ type: 'search', title: phrase, url });
      }
    } else if (settings.get('suggestions') && engine.suggest) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        const response = await fetch(engine.suggest.replace('%s', encodeURIComponent(query)), {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        clearTimeout(timer);
        if (response.ok) {
          const data = await response.json();
          const phrases = Array.isArray(data)
            ? data.map((item) => (typeof item === 'string' ? item : item.phrase)).filter(Boolean)
            : [];
          if (suggestCache.size > 200) suggestCache.clear();
          suggestCache.set(cacheKey, phrases);
          for (const phrase of phrases.slice(0, 6)) {
            const url = searchUrl(phrase, settings.get('searchEngine'));
            if (seen.has(url)) continue;
            seen.add(url);
            results.push({ type: 'search', title: phrase, url });
          }
        }
      } catch {
        /* offline — local results are enough */
      }
    }

    const direct = normalizeInput(query, settings.get('searchEngine'));
    if (direct) {
      const isUrl = isHttp(direct) && !direct.includes('/search?') && !direct.includes('/?q=');
      results.unshift({
        type: isUrl ? 'url' : 'search',
        title: isUrl ? direct : t('suggest.search', { query }),
        url: direct,
        primary: true
      });
    }
    return results.slice(0, 9);
  });

  ipcMain.handle('downloads:list', () => serializableDownloads());

  ipcMain.handle('downloads:action', async (event, payload = {}) => {
    const entry = downloads.get(Number(payload.id));
    if (!entry) return false;
    const { item, record } = entry;
    if (payload.action === 'cancel') {
      if (item) item.cancel();
    } else if (payload.action === 'pause') {
      if (item) item.pause();
    } else if (payload.action === 'resume') {
      if (item && item.canResume()) item.resume();
    } else if (payload.action === 'open') {
      const error = await shell.openPath(record.savePath);
      if (error) broadcast('toast', { text: t('download.failed', { name: record.filename }) });
    } else if (payload.action === 'show') {
      shell.showItemInFolder(record.savePath);
    } else if (payload.action === 'clear') {
      downloads.delete(Number(payload.id));
      persistDownloads();
      notifyDownloads();
    }
    return true;
  });

  ipcMain.handle('newtab:data', (event) => {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!senderUrl.includes('/newtab.html')) return null;
    return newtabData(event.sender);
  });

  ipcMain.handle('newtab:search', (event, payload = {}) => {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!senderUrl.includes('/newtab.html')) return;
    const url = normalizeInput(payload.query, settings.get('searchEngine'));
    if (url) tabs.navigate(url);
  });

  ipcMain.handle('page:navigate', (event, payload = {}) => {
    const url = normalizeInput(payload.url, settings.get('searchEngine'));
    if (!url) return;
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (tab) tabs.load(tab, url);
    else tabs.navigate(url);
  });

  ipcMain.handle('page:new-tab', (event, payload = {}) => {
    const url = normalizeInput(payload.url, settings.get('searchEngine'));
    tabs.create({ url: url || NEWTAB_URL, activate: payload.activate !== false });
  });

  ipcMain.handle('reader:get', (event, id) => {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!senderUrl.includes('/reader.html')) return null;
    return tabs.getReader(id);
  });

  ipcMain.handle('reader:open-original', (event, payload = {}) => {
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (!tab) return;
    if (payload.url && isHttp(payload.url)) tabs.load(tab, payload.url);
    else tab.wc.navigationHistory.goBack();
  });

  ipcMain.handle('error:get', (event, id) => {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!senderUrl.includes('/error.html')) return null;
    return tabs.getError(id);
  });

  ipcMain.handle('error:retry', (event, payload = {}) => {
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (tab && payload.url) tabs.load(tab, payload.url);
  });

  ipcMain.handle('error:home', (event) => {
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (tab) tabs.load(tab, NEWTAB_URL);
  });

  ipcMain.handle('app:info', () => appInfo());

  ipcMain.handle('browser:default', (event) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return null;
    return getDefaultBrowserInfo();
  });

  ipcMain.handle('browser:set-default', async (event) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return null;
    const info = await setDefaultBrowser();
    if (info.isDefault) broadcast('toast', { text: t('toast.defaultBrowserSet') });
    else broadcast('toast', { text: t('toast.defaultBrowserFailed') });
    return info;
  });

  ipcMain.handle('app:open-external', (event, url) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  ipcMain.handle('app:quit', () => {
    app.quit();
  });

  // ---- file picker -------------------------------------------------------
  const settleFilePick = (id, value) => {
    const request = pendingFilePicks.get(id);
    if (!request) return;
    pendingFilePicks.delete(id);
    try {
      request.wc.removeListener('destroyed', request.onDestroyed);
    } catch {
      /* already gone */
    }
    request.resolve(value);
  };

  const pendingFor = (id) => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const request = pendingFilePicks.get(Number(id));
    if (!request) return null;
    return request;
  };

  ipcMain.handle('page:pick-files', (event, payload = {}) => {
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (!tab) return null;
    // A page can only have one open picker; clicking again replaces it.
    for (const [id, request] of [...pendingFilePicks]) {
      if (request.wc === event.sender) settleFilePick(id, null);
    }
    const id = filePickSeq++;
    const request = {
      id,
      wc: event.sender,
      tabId: tab.id,
      multiple: !!payload.multiple,
      directory: !!payload.directory,
      accept: String(payload.accept || ''),
      resolve: null,
      onDestroyed: null
    };
    return new Promise((resolve) => {
      request.resolve = resolve;
      pendingFilePicks.set(id, request);
      request.onDestroyed = () => {
        if (!pendingFilePicks.has(id)) return;
        pendingFilePicks.delete(id);
        resolve(null);
        broadcast('file-picker:close', { id });
      };
      if (event.sender.isDestroyed()) {
        request.onDestroyed();
        return;
      }
      event.sender.once('destroyed', request.onDestroyed);
      broadcast('file-picker:open', {
        id,
        multiple: request.multiple,
        directory: request.directory,
        accept: request.accept
      });
    });
  });

  ipcMain.handle('files:list', (event, payload = {}) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return null;
    const request = pendingFor(payload.id);
    if (!request) return null;
    return filePicker.listDirectory(payload.path || '', request.accept, request.directory);
  });

  ipcMain.handle('files:pick', async (event, payload = {}) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return { error: 'denied' };
    const request = pendingFor(payload.id);
    if (!request) return { error: 'gone' };
    const paths = Array.isArray(payload.paths) ? payload.paths.filter((p) => typeof p === 'string') : [];
    if (!paths.length) return { error: 'empty' };
    if (!request.multiple && !request.directory && paths.length > 1) paths.length = 1;
    let result;
    try {
      result = await filePicker.readFiles(paths, { directory: request.directory });
    } catch {
      result = { error: 'unreadable' };
    }
    if (!pendingFor(payload.id)) return { error: 'gone' };
    if (result.error) {
      broadcast('toast', { text: t(result.error === 'tooLarge' ? 'files.tooLarge' : 'files.unreadable') });
      return { error: result.error };
    }
    settleFilePick(payload.id, { files: result.files });
    return { ok: true, count: result.files.length };
  });

  ipcMain.handle('files:cancel', (event, payload = {}) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return false;
    if (pendingFor(payload.id)) settleFilePick(Number(payload.id), null);
    return true;
  });

  // Touch long-press arrives from the page preload with the element it found.
  ipcMain.on('page:context', (event, payload = {}) => {
    if (!tabs) return;
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (!tab) return;
    openContextMenu(tab, payload, { fromTouch: true });
  });

  ipcMain.handle('context:action', async (event, payload = {}) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return false;
    const ctx = contextMenuState;
    if (!ctx) return false;
    contextMenuState = null;
    const tab = tabs.tabs.get(ctx.tabId);
    if (!tab || tab.wc.isDestroyed()) return false;
    const p = ctx.params;
    const action = String(payload.action || '');

    if (action === 'open-link' && p.linkURL) {
      if (/^(mailto|tel|sms):/i.test(p.linkURL)) shell.openExternal(p.linkURL).catch(() => {});
      else tabs.create({ url: p.linkURL, activate: true });
    } else if (action === 'copy-link' && p.linkURL) {
      clipboard.writeText(p.linkURL);
      broadcast('toast', { text: t('toast.linkCopied') });
    } else if (action === 'open-image' && p.srcURL) {
      tabs.create({ url: p.srcURL, activate: true });
    } else if (action === 'open-media' && p.srcURL) {
      tabs.create({ url: p.srcURL, activate: true });
    } else if (action === 'save-image' && p.srcURL) {
      try {
        tab.wc.downloadURL(p.srcURL);
      } catch {
        broadcast('toast', { text: t('download.failed', { name: t('context.image') }) });
      }
    } else if (action === 'save-media' && p.srcURL) {
      try {
        tab.wc.downloadURL(p.srcURL);
      } catch {
        broadcast('toast', { text: t('download.failed', { name: t('context.media') }) });
      }
    } else if (action === 'copy-image' && p.srcURL) {
      let copied = false;
      try {
        const response = await tab.wc.session.fetch(p.srcURL, { credentials: 'include' });
        if (response.ok) {
          const image = nativeImage.createFromBuffer(Buffer.from(await response.arrayBuffer()));
          if (!image.isEmpty()) {
            clipboard.writeImage(image);
            copied = true;
          }
        }
      } catch {
        /* fall back to the browser's hit-test copy */
      }
      if (!copied) {
        try {
          tab.wc.copyImageAt(Math.round(p.x), Math.round(p.y));
          copied = true;
        } catch {
          copied = false;
        }
      }
      if (copied) broadcast('toast', { text: t('toast.imageCopied') });
    } else if (action === 'copy-text' && p.selectionText) {
      clipboard.writeText(p.selectionText);
      broadcast('toast', { text: t('toast.textCopied') });
    } else if (action === 'search-text' && p.selectionText) {
      tabs.create({ url: searchUrl(p.selectionText, settings.get('searchEngine')), activate: true });
    } else if (action === 'paste') {
      tab.wc.paste();
    } else if (action === 'select-all') {
      tab.wc.selectAll();
    } else if (action === 'back') {
      tabs.goBack();
    } else if (action === 'forward') {
      tabs.goForward();
    } else if (action === 'reload') {
      tab.wc.reload();
    } else if (action === 'find') {
      tabs.active === tab ? broadcast('open-find') : null;
    }
    return true;
  });

  // Gestures arrive from the page preload of whichever tab was swiped.
  ipcMain.on('page:gesture', (event, payload = {}) => {
    if (!tabs) return;
    const tab = tabs.list().find((t) => t.wc === event.sender);
    if (!tab) return;
    if (payload.type === 'back') tabs.goBack();
    else if (payload.type === 'forward') tabs.goForward();
    else if (payload.type === 'reload') tab.wc.reload();
  });
}

function normalizeContextParams(raw = {}) {
  const mediaType = String(raw.mediaType || '').toLowerCase();
  return {
    x: Number(raw.x) || 0,
    y: Number(raw.y) || 0,
    linkURL: typeof raw.linkURL === 'string' ? raw.linkURL : '',
    srcURL: typeof raw.srcURL === 'string' ? raw.srcURL : '',
    mediaType: ['image', 'video', 'audio', 'canvas'].includes(mediaType) ? mediaType : '',
    selectionText:
      typeof raw.selectionText === 'string' ? raw.selectionText.trim().slice(0, 1200) : '',
    isEditable: !!raw.isEditable,
    pageURL: typeof raw.pageURL === 'string' ? raw.pageURL : ''
  };
}

function hasContextActions(p) {
  return !!(p.linkURL || p.srcURL || p.selectionText || p.isEditable);
}

function openContextMenu(tab, rawParams, { fromTouch = false } = {}) {
  if (!tab || !tabs) return;
  const params = normalizeContextParams(rawParams);
  const now = Date.now();
  if (contextMenuState && contextMenuState.tabId === tab.id && now - contextMenuState.at < 800) {
    return;
  }
  const actionable = hasContextActions(params);
  if (!actionable && fromTouch) return;
  contextMenuState = { tabId: tab.id, params, at: now };
  broadcast('context:open', { ...params, mouse: !fromTouch, generic: !actionable });
}

function appInfo() {
  return {
    name: 'Adwa',
    version: app.getVersion(),
    locale: getUiLocale(),
    languages: getPreferredLanguages(),
    languageNames: LANGUAGE_NAMES,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    adblock: adblockStatus,
    ua: process.versions.chrome
  };
}

app.whenReady().then(() => {
  setUiLocale(resolveLocale());
  // Translate Chromium's own UI (dialogs, menus) to the same language.
  app.commandLine.appendSwitch('lang', getUiLocale());
  settings = new Settings(userDataPath());
  if (process.env.ADWA_THEME) settings.set('theme', process.env.ADWA_THEME);
  history = new History(userDataPath());
  bookmarks = new Bookmarks(userDataPath());
  sessionStore = new JsonStore(path.join(userDataPath(), 'session.json'), { tabs: [], activeUrl: null });
  downloadStore = new JsonStore(path.join(userDataPath(), 'downloads.json'), { items: [] });
  hydrateDownloads();

  nativeTheme.themeSource = 'system';
  applyTheme(settings.get('theme') || 'auto');
  nativeTheme.on('updated', () => {
    mainWindow?.setBackgroundColor(windowBackground());
    broadcast('theme-changed', nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
  });

  privateSession = session.fromPartition(PRIVATE_PARTITION);
  setupSession(session.defaultSession);
  setupSession(privateSession);

  registerIpc();
  createWindow();
  initAdblock();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  quitting = true;
  saveSession();
  try {
    settings.store.flush();
    history.store.flush();
    bookmarks.store.flush();
    downloadStore?.flush();
  } catch {
    /* ignore */
  }
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});
