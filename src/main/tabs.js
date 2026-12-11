'use strict';

const path = require('path');
const { randomUUID } = require('crypto');
const { pathToFileURL } = require('url');
const { WebContentsView, Menu, shell, clipboard } = require('electron');
const {
  MOBILE_UA,
  DESKTOP_UA,
  hostOf,
  isHttp,
  prettyUrl
} = require('./util');

const { t: tr, unitLabels } = require('./messages');
const { pickLocale } = require('./i18n');

const RENDERER_DIR = path.join(__dirname, '..', 'renderer');
const PAGE_PRELOAD = path.join(__dirname, '..', 'preload', 'page.js');
const NEWTAB_PATH = path.join(RENDERER_DIR, 'newtab.html');
const NEWTAB_URL = pathToFileURL(NEWTAB_PATH).href;
const READER_PATH = path.join(RENDERER_DIR, 'reader.html');
const ERROR_PATH = path.join(RENDERER_DIR, 'error.html');
const PRIVATE_PARTITION = 'adwa-private';

// Locale of the app UI, decided once in main.js from the system languages.
let uiLocale = 'en';

function setUiLocale(locale) {
  uiLocale = pickLocale([locale]);
}

const t = (key, params) => tr(uiLocale, key, params);

// Query string for internal pages: they translate themselves with it.
function localeQuery(extra = {}) {
  return { ...extra, lang: uiLocale };
}

class TabManager {
  constructor(options) {
    this.win = options.win;
    this.settings = options.settings;
    this.history = options.history;
    this.onState = options.onState;
    this.onEvent = options.onEvent;
    this.onThumbnail = options.onThumbnail;

    this.tabs = new Map();
    this.order = [];
    this.activeId = null;
    this.overlay = false;
    this.metrics = { top: 56, bottom: 64 };
    this.mediaFullscreen = false;
    this.readerStore = new Map();
    this.errorStore = new Map();
    this.nextId = 1;
    this.maxTabs = 30;
  }

  get active() {
    return this.activeId ? this.tabs.get(this.activeId) : null;
  }

  get webContents() {
    return this.active?.wc || null;
  }

  list() {
    return this.order.map((id) => this.tabs.get(id)).filter(Boolean);
  }

  defaultUrl() {
    const homepage = this.settings.get('homepage');
    if (homepage && isHttp(homepage)) return homepage;
    return NEWTAB_URL;
  }

  create({ url = NEWTAB_URL, private: isPrivate = false, activate = true, desktop = null } = {}) {
    if (this.order.length >= this.maxTabs) {
      this.onEvent('toast', { text: t('tab.tooMany') });
      return null;
    }

    const view = new WebContentsView({
      webPreferences: {
        preload: PAGE_PRELOAD,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webviewTag: false,
        spellcheck: true,
        backgroundThrottling: false,
        ...(isPrivate ? { partition: PRIVATE_PARTITION } : {})
      }
    });
    // Internal pages are light-only; an opaque white base avoids a black
    // flash before their first frame commits.
    view.setBackgroundColor('#ffffffff');

    const wc = view.webContents;
    const tab = {
      id: this.nextId++,
      private: isPrivate,
      view,
      wc,
      title: '',
      url: '',
      favicon: '',
      loading: false,
      canGoBack: false,
      canGoForward: false,
      media: false,
      desktop: desktop === null ? this.settings.get('mobileSite') === false : desktop,
      thumbnail: '',
      findText: ''
    };

    this.tabs.set(tab.id, tab);
    this.order.push(tab.id);
    this.win.contentView.addChildView(view);
    this.applyUa(tab);
    this.wire(tab);
    this.layout();

    if (activate) {
      this.activate(tab.id, { skipCapture: true });
    }

    this.load(tab, url);
    this.emitState();
    return tab;
  }

  async load(tab, url) {
    if (!url || url === NEWTAB_URL || url === 'adwa:newtab') {
      tab.title = t('tab.new');
      tab.url = NEWTAB_URL;
      tab.favicon = '';
      try {
        await tab.wc.loadFile(NEWTAB_PATH, { query: localeQuery() });
      } catch (err) {
        console.error('newtab load failed', err);
      }
      return;
    }
    tab.loading = true;
    this.emitState();
    try {
      await tab.wc.loadURL(url);
    } catch {
      // did-fail-load handles user-visible errors
    }
  }

  applyUa(tab) {
    try {
      tab.wc.setUserAgent(tab.desktop ? DESKTOP_UA : MOBILE_UA);
    } catch {
      /* destroyed */
    }
  }

  wire(tab) {
    const { wc } = tab;

    const changed = () => this.emitState();

    wc.on('did-start-loading', () => {
      tab.loading = true;
      changed();
    });
    wc.on('did-stop-loading', () => {
      tab.loading = false;
      this.syncNav(tab);
      changed();
      if (tab.id === this.activeId) this.capture(tab);
    });
    wc.on('did-start-navigation', (event, details) => {
      const url = details.url;
      const inPage = details.isInPlace;
      const isMainFrame = details.isMainFrame;
      if (!isMainFrame) return;
      if (!inPage && !url.startsWith('file://')) tab.errorShown = false;
      tab.loading = true;
      changed();
    });
    wc.on('did-navigate', (event, url) => {
      if (url.startsWith('file://') && url.includes('/error.html')) {
        // Keep the failed address in the omnibox, not the internal page.
        return;
      }
      tab.errorShown = false;
      tab.url = url;
      tab.title = '';
      if (!tab.private && this.settings.get('historyEnabled')) {
        this.history.add(url, '');
      }
      this.syncNav(tab);
      changed();
    });
    wc.on('did-navigate-in-page', (event, url, isMainFrame) => {
      if (!isMainFrame) return;
      tab.url = url;
      if (!tab.private && this.settings.get('historyEnabled')) {
        this.history.add(url, tab.title);
      }
      this.syncNav(tab);
      changed();
    });
    wc.on('page-title-updated', (event, title) => {
      tab.title = title;
      if (!tab.private && isHttp(tab.url)) this.history.updateTitle(tab.url, title);
      changed();
    });
    wc.on('page-favicon-updated', (event, favicons) => {
      if (favicons && favicons.length) {
        tab.favicon = favicons[favicons.length - 1];
        if (!tab.private && isHttp(tab.url)) this.history.updateFavicon(tab.url, tab.favicon);
        changed();
      }
    });
    wc.on('media-started-playing', () => {
      tab.media = true;
      changed();
    });
    wc.on('media-paused', () => {
      tab.media = false;
      changed();
    });

    wc.on('did-fail-load', (event, code, description, validatedURL, isMainFrame) => {
      if (!isMainFrame || code === -3 || tab.errorShown) return;
      if (!isHttp(validatedURL)) return;
      tab.errorShown = true;
      this.showError(tab, { url: validatedURL, code, description });
    });

    wc.on('render-process-gone', (event, details) => {
      this.showError(tab, {
        url: tab.url,
        code: 0,
        description: details.reason === 'killed' ? t('tab.killed') : t('tab.crashed')
      });
    });

    wc.on('enter-html-full-screen', () => {
      this.mediaFullscreen = true;
      this.onEvent('fullscreen', { value: true });
      this.layout();
    });
    wc.on('leave-html-full-screen', () => {
      this.mediaFullscreen = false;
      this.onEvent('fullscreen', { value: false });
      this.layout();
    });

    wc.on('found-in-page', (event, result) => {
      if (tab.id !== this.activeId) return;
      this.onEvent('find-result', {
        matches: result.matches,
        active: result.activeMatchOrdinal,
        final: result.finalUpdate
      });
    });

    wc.on('before-input-event', (event, input) => {
      const key = (input.key || '').toLowerCase();
      const ctrl = input.control || input.meta;
      if (ctrl && key === 'l') {
        event.preventDefault();
        this.onEvent('focus-omnibox');
      } else if (ctrl && key === 't') {
        event.preventDefault();
        this.create();
      } else if (ctrl && key === 'w') {
        event.preventDefault();
        this.close(tab.id);
      } else if ((ctrl && key === 'r') || key === 'f5') {
        event.preventDefault();
        tab.wc.reload();
      } else if (key === 'escape') {
        this.onEvent('escape');
      } else if (input.alt && key === 'left') {
        event.preventDefault();
        this.goBack();
      } else if (input.alt && key === 'right') {
        event.preventDefault();
        this.goForward();
      }
    });

    wc.on('context-menu', (event, params) => {
      this.showContextMenu(tab, params);
    });

    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (url && /^(https?|file):/i.test(url)) {
        this.create({ url, background: disposition === 'background-tab', activate: disposition !== 'background-tab' });
      } else if (url) {
        shell.openExternal(url).catch(() => {});
      }
      return { action: 'deny' };
    });

    wc.on('will-navigate', (event, url) => {
      if (/^(mailto|tel|sms):/i.test(url)) {
        event.preventDefault();
        shell.openExternal(url).catch(() => {});
      }
    });

    wc.on('will-attach-webview', (event) => event.preventDefault());

    wc.on('page-title-updated', () => this.maybeCapture(tab));
  }

  maybeCapture(tab) {
    if (tab.id !== this.activeId || this.overlay) return;
    clearTimeout(tab.captureTimer);
    tab.captureTimer = setTimeout(() => this.capture(tab), 900);
  }

  async capture(tab) {
    if (!tab || tab.wc.isDestroyed() || !tab.wc.getURL()) return '';
    try {
      const image = await tab.wc.capturePage();
      if (image.isEmpty()) return tab.thumbnail;
      const resized = image.resize({ width: 320, quality: 'good' });
      tab.thumbnail = 'data:image/jpeg;base64,' + resized.toJPEG(62).toString('base64');
    } catch {
      /* ignore */
    }
    return tab.thumbnail;
  }

  syncNav(tab) {
    try {
      tab.canGoBack = tab.wc.navigationHistory.canGoBack();
      tab.canGoForward = tab.wc.navigationHistory.canGoForward();
    } catch {
      tab.canGoBack = false;
      tab.canGoForward = false;
    }
  }

  activate(id, { skipCapture = false } = {}) {
    const tab = this.tabs.get(id);
    if (!tab || this.activeId === id) {
      if (tab) this.onEvent('tab-activated', { id });
      return;
    }
    const previous = this.active;
    if (previous && !skipCapture) this.capture(previous);
    this.activeId = id;
    this.syncNav(tab);
    this.updateVisibility();
    this.layout();
    if (!this.overlay) tab.wc.focus();
    this.emitState();
    this.onEvent('tab-activated', { id });
  }

  close(id) {
    const tab = this.tabs.get(id);
    if (!tab) return;
    const index = this.order.indexOf(id);
    this.order = this.order.filter((x) => x !== id);
    this.tabs.delete(id);
    try {
      this.win.contentView.removeChildView(tab.view);
      tab.wc.close();
    } catch {
      /* ignore */
    }

    if (this.activeId === id) {
      this.activeId = null;
      const nextId = this.order[index] || this.order[index - 1] || null;
      if (nextId) {
        this.activate(nextId, { skipCapture: true });
      } else {
        this.create();
      }
    }
    this.emitState();
  }

  closeOthers(keepId) {
    for (const id of [...this.order]) {
      if (id !== keepId) this.close(id);
    }
  }

  closeAll() {
    for (const id of [...this.order]) this.close(id);
  }

  setMetrics(metrics) {
    this.metrics = {
      top: Math.max(0, Number(metrics.top) || 0),
      bottom: Math.max(0, Number(metrics.bottom) || 0),
      status: Math.max(0, Number(metrics.status) || 0)
    };
    this.layout();
  }

  async setOverlay(open) {
    if (this.overlay === open) return;
    this.overlay = open;
    if (open) {
      this.updateVisibility();
      if (this.active) {
        this.onThumbnail(this.active.thumbnail, this.active);
        this.capture(this.active).then((thumb) => {
          if (thumb && this.overlay) this.onThumbnail(thumb, this.active);
        });
      }
    } else {
      this.updateVisibility();
      this.layout();
      if (this.active) this.active.wc.focus();
    }
    this.emitState();
  }

  updateVisibility() {
    for (const tab of this.list()) {
      const visible = !this.overlay && tab.id === this.activeId;
      try {
        if (typeof tab.view.setVisible === 'function') {
          tab.view.setVisible(visible);
        } else if (visible) {
          tab.view.setBounds(this.bounds());
        } else {
          tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
        }
      } catch {
        /* ignore */
      }
    }
  }

  bounds() {
    const { width, height } = this.win.getContentBounds();
    const hideBars = this.mediaFullscreen;
    // The window does not own the Phosh status bar, so the page never starts at y=0.
    const inset = Math.max(0, Math.round(this.metrics.status || 0));
    const top = hideBars ? inset : Math.max(this.metrics.top, inset);
    const bottom = hideBars ? 0 : this.metrics.bottom;
    return {
      x: 0,
      y: Math.round(top),
      width: Math.round(width),
      height: Math.max(0, Math.round(height - top - bottom))
    };
  }

  layout() {
    if (this.overlay) return;
    const bounds = this.bounds();
    for (const tab of this.list()) {
      try {
        tab.view.setBounds(bounds);
      } catch {
        /* ignore */
      }
    }
  }

  navigate(url) {
    const tab = this.active || this.create();
    if (!tab) return;
    this.load(tab, url);
  }

  goBack() {
    const tab = this.active;
    if (tab && tab.wc.navigationHistory.canGoBack()) tab.wc.navigationHistory.goBack();
  }

  goForward() {
    const tab = this.active;
    if (tab && tab.wc.navigationHistory.canGoForward()) tab.wc.navigationHistory.goForward();
  }

  reload() {
    const tab = this.active;
    if (!tab) return;
    if (tab.loading) tab.wc.stop();
    else tab.wc.reload();
  }

  stop() {
    this.active?.wc.stop();
  }

  toggleDesktop() {
    const tab = this.active;
    if (!tab) return;
    tab.desktop = !tab.desktop;
    this.applyUa(tab);
    tab.wc.reload();
    this.onEvent('toast', {
      text: tab.desktop ? t('desktop.on') : t('desktop.off')
    });
    this.emitState();
  }

  find(text, forward = true) {
    const tab = this.active;
    if (!tab) return;
    tab.findText = text;
    if (!text) {
      tab.wc.stopFindInPage('clearSelection');
      return;
    }
    tab.wc.findInPage(text, { forward, findNext: true });
  }

  stopFind() {
    const tab = this.active;
    if (!tab) return;
    tab.findText = '';
    tab.wc.stopFindInPage('clearSelection');
  }

  async reader() {
    const tab = this.active;
    if (!tab || !isHttp(tab.url)) return;
    let article = null;
    this.onEvent('toast', { text: t('reader.loading') });
    if (tab.url.startsWith('file://') && tab.url.includes('/reader.html')) {
      // Already in reader mode: the tab keeps the original address.
      if (tab.originalUrl) tab.url = tab.originalUrl;
    }
    try {
      const source = require('fs').readFileSync(
        require.resolve('@mozilla/readability/Readability.js'),
        'utf8'
      );
      // Readability ships as a CommonJS bundle that only assigns to
      // `module.exports`, so give it one and read the class back afterwards.
      // It has to run as its own script: inside the extractor's function body
      // its top-level `return` would be a syntax error.
      // The statement value (the class) cannot cross the bridge, so end the
      // script with `void` to hand back nothing.
      await tab.wc.executeJavaScript(
        `${source}\n;window.__adwaReadability = Readability; void 0;`
      );
      const result = await tab.wc.executeJavaScript(
        `(function () {
          try {
            const R = window.__adwaReadability;
            if (!R) return { error: 'no-readability' };
            const article = new R(document.cloneNode(true)).parse();
            if (!article) return null;
            const div = document.createElement('div');
            div.innerHTML = article.content || '';
            const base = document.baseURI;
            div.querySelectorAll('[src]').forEach((el) => {
              try { el.setAttribute('src', new URL(el.getAttribute('src'), base).href); } catch (e) {}
            });
            div.querySelectorAll('[href]').forEach((el) => {
              try { el.setAttribute('href', new URL(el.getAttribute('href'), base).href); } catch (e) {}
            });
            div.querySelectorAll('script,style,iframe,noscript').forEach((el) => el.remove());
            return {
              title: article.title || document.title,
              byline: article.byline || '',
              siteName: article.siteName || '',
              excerpt: article.excerpt || '',
              content: div.innerHTML,
              url: location.href
            };
          } catch (e) {
            return { error: String(e) };
          }
        })()`,
        true
      );
      if (result && !result.error && result.content) article = result;
    } catch (err) {
      console.error('reader failed', err);
    }

    if (!article) {
      this.onEvent('toast', { text: t('reader.failed') });
      return;
    }

    const id = randomUUID();
    this.readerStore.set(id, article);
    setTimeout(() => this.readerStore.delete(id), 30 * 60 * 1000);
    tab.title = article.title || tab.title;
    const current = tab.wc.getURL();
    if (current.startsWith('file://') && current.includes('/reader.html')) {
      // Already in reader mode: swap the article in place.
      await tab.wc.executeJavaScript(
        `window.dispatchEvent(new CustomEvent('adwa:reader', { detail: ${JSON.stringify(id)} }))`
      ).catch(() => {});
      return;
    }
    tab.originalUrl = tab.url;
    tab.url = article.url || tab.url;
    await tab.wc.loadFile(READER_PATH, { query: localeQuery({ id }) });
    this.emitState();
  }

  showError(tab, info) {
    const id = randomUUID();
    this.errorStore.set(id, info);
    setTimeout(() => this.errorStore.delete(id), 10 * 60 * 1000);
    if (info && info.url) {
      tab.title = hostOf(info.url) || t('error.title');
      tab.url = info.url;
    }
    tab.errorUrl = info && info.url ? info.url : '';
    tab.wc
      .loadFile(ERROR_PATH, { query: localeQuery({ id }) })
      .then(() => {
        tab.errorUrl = '';
        this.emitState();
      })
      .catch(() => {});
  }

  getReader(id) {
    return this.readerStore.get(id) || null;
  }

  getError(id) {
    return this.errorStore.get(id) || null;
  }

  async thumbnails() {
    const result = {};
    for (const tab of this.list()) {
      if (!tab.thumbnail || tab.id === this.activeId) {
        await this.capture(tab).catch(() => {});
      }
      result[tab.id] = tab.thumbnail || '';
    }
    return result;
  }

  showContextMenu(tab, params) {
    const items = [];
    const add = (item) => items.push(item);
    const sep = () => items.push({ type: 'separator' });

    if (params.linkURL) {
      add({
        label: t('menu.openNewTab'),
        click: () => this.create({ url: params.linkURL, activate: true })
      });
      add({
        label: t('menu.copyLink'),
        click: () => clipboard.writeText(params.linkURL)
      });
      sep();
    }
    if (params.mediaType === 'image' && params.srcURL) {
      add({ label: t('menu.openImage'), click: () => this.create({ url: params.srcURL }) });
      add({ label: t('menu.copyImage'), click: () => tab.wc.copyImageAt(params.x, params.y) });
      add({
        label: t('menu.saveImage'),
        click: () => tab.wc.downloadURL(params.srcURL)
      });
      sep();
    }
    if (params.selectionText) {
      add({ label: t('menu.copy'), role: 'copy' });
      add({
        label: t('menu.searchWeb'),
        click: () => {
          const { searchUrl } = require('./util');
          this.create({ url: searchUrl(params.selectionText, this.settings.get('searchEngine')) });
        }
      });
      sep();
    }
    if (params.isEditable) {
      add({ label: t('menu.paste'), role: 'paste' });
      add({ label: t('menu.selectAll'), role: 'selectAll' });
      sep();
    }
    add({ label: t('menu.back'), enabled: tab.canGoBack, click: () => this.goBack() });
    add({ label: t('menu.forward'), enabled: tab.canGoForward, click: () => this.goForward() });
    add({ label: t('menu.reload'), click: () => tab.wc.reload() });
    sep();
    add({ label: t('menu.find'), click: () => this.onEvent('open-find') });

    Menu.buildFromTemplate(items).popup({ window: this.win });
  }

  serializeSession() {
    return {
      tabs: this.list()
        .filter((t) => !t.private && isHttp(t.url))
        .map((t) => ({ url: t.url, title: t.title }))
        .slice(0, 12),
      activeUrl: this.active && !this.active.private && isHttp(this.active.url) ? this.active.url : null
    };
  }

  emitState() {
    this.onState(this.state());
  }

  state() {
    return {
      activeId: this.activeId,
      overlay: this.overlay,
      fullscreen: this.mediaFullscreen,
      tabs: this.list().map((tab) => ({
        id: tab.id,
        title: tab.title || prettyUrl(tab.url, { t }) || t('tab.new'),
        url: tab.url,
        displayUrl: prettyUrl(tab.url, { t }),
        favicon: tab.favicon,
        private: tab.private,
        loading: tab.loading,
        canGoBack: tab.canGoBack,
        canGoForward: tab.canGoForward,
        media: tab.media,
        desktop: tab.desktop,
        isNewTab: tab.url === NEWTAB_URL || tab.url.startsWith('file://') && tab.url.includes('/newtab.html'),
        isReader: tab.url.startsWith('file://') && tab.url.includes('/reader.html'),
        originalUrl: tab.originalUrl || null,
        host: hostOf(tab.url)
      }))
    };
  }
}

module.exports = {
  TabManager,
  NEWTAB_URL,
  NEWTAB_PATH,
  READER_PATH,
  ERROR_PATH,
  setUiLocale,
  getUiLocale: () => uiLocale,
  t,
  localeQuery,
  unitLabels: () => unitLabels(uiLocale)
};
