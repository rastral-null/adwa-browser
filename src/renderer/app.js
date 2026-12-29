'use strict';

const api = window.adwa;
const i18n = window.AdwaI18n;
const t = (key, params) => i18n.t(key, params);

const ENGINES = {
  duckduckgo: 'DuckDuckGo',
  google: 'Google',
  yandex: 'Yandex',
  bing: 'Bing',
  startpage: 'Startpage'
};

// Search engines keep their brand names; a few have a local spelling.
const ENGINE_LOCAL_NAMES = { yandex: { ru: 'Яндекс' } };

// Accent presets shared with the start page stylesheet. Keep the keys in sync
// with the [data-accent] rules in app.css and newtab.css.
const ACCENTS = [
  { key: 'blue', color: '#3584e4' },
  { key: 'purple', color: '#9141ac' },
  { key: 'green', color: '#2ec27e' },
  { key: 'orange', color: '#e66100' },
  { key: 'pink', color: '#d56199' },
  { key: 'teal', color: '#00a3ad' }
];

const state = {
  tabs: [],
  activeId: null,
  settings: {},
  downloads: [],
  adblock: 'loading',
  info: null,
  overlay: null,
  listKind: null,
  filePicker: null,
  context: null,
  findOpen: false,
  pageBox: { top: 0, bottom: 0 },
  thumbs: {},
  suggestions: [],
  selectedSuggestion: -1,
  bookmarks: [],
  bookmarkedActive: false,
  backdrop: '',
  customWallpaper: '',
  pickingWallpaper: false,
  defaultBrowser: null,
  toastTimer: null,
  measureRaf: null
};

const els = {};

function $(selector) {
  return document.querySelector(selector);
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function activeTab() {
  return state.tabs.find((tab) => tab.id === state.activeId) || state.tabs[0] || null;
}

function isHttpUrl(url) {
  return /^https?:\/\//i.test(url || '');
}

function prettyUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    // Show readable paths ("/wiki/Браузер"), not percent-encoded soup.
    const path = (() => {
      try {
        return decodeURI(u.pathname);
      } catch {
        return u.pathname;
      }
    })();
    const search = (() => {
      try {
        return decodeURI(u.search);
      } catch {
        return u.search;
      }
    })();
    return u.hostname.replace(/^www\./, '') + (path === '/' ? '' : path) + search;
  } catch {
    return '';
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const formatTime = (timestamp) => i18n.formatTime(timestamp);
const formatBytes = (bytes) => i18n.formatBytes(bytes);

function setMetaTheme() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const oled = state.settings.theme === 'oled';
  const graphite = state.settings.theme === 'graphite';
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.setAttribute(
    'content',
    oled ? '#000000' : graphite ? '#26262b' : dark ? '#1e1e1e' : '#fafafa'
  );
}

function applyAppearance() {
  const accent = ACCENTS.some((item) => item.key === state.settings.accent)
    ? state.settings.accent
    : 'blue';
  document.documentElement.dataset.accent = accent;
  document.documentElement.classList.toggle(
    'oled',
    state.settings.theme === 'oled'
  );
  document.documentElement.classList.toggle(
    'graphite',
    state.settings.theme === 'graphite'
  );
  document.body.classList.toggle('toolbar-bottom', state.settings.toolbarPosition === 'bottom');
  setMetaTheme();
}

function cacheEls() {
  els.topbar = $('#topbar');
  els.omnibox = $('#omnibox');
  els.omniIcon = $('#omniIcon');
  els.omniTitle = $('#omniTitle');
  els.omniHost = $('#omniHost');
  els.omniBadge = $('#omniBadge');
  els.reloadBtn = $('#reloadBtn');
  els.bottombar = $('#bottombar');
  els.tabCount = $('#tabCount');
  els.tabsBtn = $('#tabsBtn');
  els.menuBtn = $('#menuBtn');
  els.backBtn = document.querySelector('[data-nav="back"]');
  els.forwardBtn = document.querySelector('[data-nav="forward"]');
  els.findbar = $('#findbar');
  els.findIcon = $('#findIcon');
  els.findInput = $('#findInput');
  els.findCount = $('#findCount');
  els.findPrev = $('#findPrev');
  els.findNext = $('#findNext');
  els.findClose = $('#findClose');
  els.backdrop = $('#backdrop');
  els.backdropImage = $('#backdropImage');
  els.sheetLayer = $('#sheetLayer');
  els.scrim = $('.sheet-scrim');
  els.omniSheet = $('#omniSheet');
  els.omniInput = $('#omniInput');
  els.omniClear = $('#omniClear');
  els.omniCancel = $('#omniCancel');
  els.omniEditIcon = $('#omniEditIcon');
  els.suggestions = $('#suggestions');
  els.engineChip = $('#engineChip');
  els.engineName = $('#engineName');
  els.tabsSheet = $('#tabsSheet');
  els.tabsGrid = $('#tabsGrid');
  els.tabsMeta = $('#tabsMeta');
  els.tabsPager = $('#tabsPager');
  els.newTabBtn = $('#newTabBtn');
  els.newPrivateBtn = $('#newPrivateBtn');
  els.menuSheet = $('#menuSheet');
  els.menuList = $('#menuList');
  els.menuTitle = $('#menuTitle');
  els.menuHost = $('#menuHost');
  els.menuFavicon = $('#menuFavicon');
  els.menuClose = $('#menuClose');
  els.listSheet = $('#listSheet');
  els.listTitle = $('#listTitle');
  els.listBack = $('#listBack');
  els.listAction = $('#listAction');
  els.listSearchWrap = $('#listSearchWrap');
  els.listSearch = $('#listSearch');
  els.listContent = $('#listContent');
  els.settingsSheet = $('#settingsSheet');
  els.settingsBack = $('#settingsBack');
  els.settingsContent = $('#settingsContent');
  els.ctxIcon = $('#ctxIcon');
  els.ctxTitle = $('#ctxTitle');
  els.ctxSub = $('#ctxSub');
  els.ctxList = $('#ctxList');
  els.contextSheet = $('#contextSheet');
  els.filesSheet = $('#filesSheet');
  els.filesBack = $('#filesBack');
  els.filesTitle = $('#filesTitle');
  els.filesPath = $('#filesPath');
  els.filesCancel = $('#filesCancel');
  els.filesPlaces = $('#filesPlaces');
  els.filesContent = $('#filesContent');
  els.filesFooter = $('#filesFooter');
  els.filesPick = $('#filesPick');
  els.toast = $('#toast');
}

function bindStatic() {
  i18n.apply();
  els.findIcon.innerHTML = icon('search');
  els.findPrev.innerHTML = icon('back');
  els.findNext.innerHTML = icon('forward');
  els.findClose.innerHTML = icon('close');
  els.reloadBtn.innerHTML = icon('reload');
  els.omniIcon.innerHTML = icon('search');
  els.omniClear.innerHTML = icon('close');
  els.omniEditIcon.innerHTML = icon('search');
  els.tabsBtn.querySelector('.bar-icon').innerHTML = icon('tabs');
  els.menuBtn.querySelector('.bar-icon').innerHTML = icon('menu');
  els.backBtn.querySelector('.bar-icon').innerHTML = icon('back');
  els.forwardBtn.querySelector('.bar-icon').innerHTML = icon('forward');
  els.newTabBtn.querySelector('.btn-icon').innerHTML = icon('plus');
  els.newPrivateBtn.querySelector('.btn-icon').innerHTML = icon('private');
  els.listBack.innerHTML = icon('back');
  els.settingsBack.innerHTML = icon('back');
  els.menuClose.innerHTML = icon('close');
  els.listSearchWrap.querySelector('.list-search-icon').innerHTML = icon('search');
  els.filesBack.innerHTML = icon('back');

  els.omnibox.addEventListener('click', () => openOmni());
  els.omnibox.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openOmni();
    }
  });
  els.reloadBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const tab = activeTab();
    api.invoke('tab:action', { action: tab && tab.loading ? 'stop' : 'reload' });
  });
  els.backBtn.addEventListener('click', () => api.invoke('tab:action', { action: 'back' }));
  els.forwardBtn.addEventListener('click', () => api.invoke('tab:action', { action: 'forward' }));
  els.tabsBtn.addEventListener('click', () => openTabs());
  els.menuBtn.addEventListener('click', () => openMenu());

  els.findInput.addEventListener('input', () => runFind(false));
  els.findInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runFind(!event.shiftKey);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeFind();
    }
  });
  els.findPrev.addEventListener('click', () => runFind(false));
  els.findNext.addEventListener('click', () => runFind(true));
  els.findClose.addEventListener('click', () => closeFind());

  els.omniCancel.addEventListener('click', () => closeOverlay());
  els.omniClear.addEventListener('click', () => {
    els.omniInput.value = '';
    els.omniInput.focus();
    updateOmniClear();
    loadSuggestions('');
  });
  els.omniInput.addEventListener('input', () => {
    updateOmniClear();
    debouncedSuggest(els.omniInput.value);
  });
  els.omniInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const selected = state.suggestions[state.selectedSuggestion];
      submitOmni(selected && selected.url ? selected.url : els.omniInput.value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay();
    }
  });
  els.suggestions.addEventListener('click', (event) => {
    const row = event.target.closest('.suggestion');
    if (!row) return;
    const item = state.suggestions[Number(row.dataset.index)];
    if (item) submitOmni(item.url);
  });

  els.scrim.addEventListener('click', () => closeOverlay());

  els.newTabBtn.addEventListener('click', async () => {
    await closeOverlay();
    api.invoke('tab:new', {});
  });
  els.newPrivateBtn.addEventListener('click', async () => {
    await closeOverlay();
    api.invoke('tab:new', { private: true });
  });

  els.tabsGrid.addEventListener('click', async (event) => {
    const closeBtn = event.target.closest('[data-close-tab]');
    if (closeBtn) {
      event.stopPropagation();
      const id = Number(closeBtn.dataset.closeTab);
      await api.invoke('tab:close', id);
      renderTabsGrid();
      return;
    }
    const card = event.target.closest('[data-tab-id]');
    if (!card) return;
    await closeOverlay();
    api.invoke('tab:activate', Number(card.dataset.tabId));
  });
  els.tabsGrid.addEventListener(
    'scroll',
    () => {
      if (state.tabsScrollRaf) return;
      state.tabsScrollRaf = requestAnimationFrame(() => {
        state.tabsScrollRaf = null;
        const width = els.tabsGrid.clientWidth || 1;
        const count = els.tabsGrid.querySelectorAll('.tabs-page').length || 1;
        const page = Math.max(0, Math.min(count - 1, Math.round(els.tabsGrid.scrollLeft / width)));
        updateTabsPager(page);
      });
    },
    { passive: true }
  );
  els.tabsPager.addEventListener('click', (event) => {
    const dot = event.target.closest('[data-tabs-page-dot]');
    if (!dot) return;
    const page = Number(dot.dataset.tabsPageDot);
    const width = els.tabsGrid.clientWidth || 1;
    updateTabsPager(page);
    els.tabsGrid.scrollTo({ left: page * width, behavior: 'smooth' });
  });

  els.menuList.addEventListener('click', (event) => {
    const item = event.target.closest('[data-action]');
    if (!item) return;
    handleMenuAction(item.dataset.action);
  });

  els.listBack.addEventListener('click', () => openMenu());
  els.listAction.addEventListener('click', () => handleListAction());
  els.listSearch.addEventListener('input', () => renderList());
  els.listContent.addEventListener('click', (event) => handleListClick(event));

  els.ctxList.addEventListener('click', (event) => {
    const item = event.target.closest('[data-action]');
    if (!item) return;
    handleContextAction(item.dataset.action);
  });

  els.filesBack.addEventListener('click', () => {
    if (state.filePicker && state.filePicker.parent) loadFilesDir(state.filePicker.parent);
    else closeOverlay();
  });
  els.filesCancel.addEventListener('click', () => closeOverlay());
  els.filesPlaces.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-path]');
    if (chip) loadFilesDir(chip.dataset.path);
  });
  els.filesContent.addEventListener('click', (event) => handleFilesClick(event));
  els.filesPick.addEventListener('click', () => pickFilesFromSheet());

  els.settingsBack.addEventListener('click', () => openMenu());
  els.settingsContent.addEventListener('click', (event) => {
    const sw = event.target.closest('.switch');
    if (sw) {
      const key = sw.dataset.key;
      const value = !sw.classList.contains('on');
      sw.classList.toggle('on', value);
      sw.setAttribute('aria-checked', String(value));
      api.invoke('settings:set', { key, value });
      return;
    }
    const themeBtn = event.target.closest('[data-theme-value]');
    if (themeBtn) {
      api.invoke('settings:set', { key: 'theme', value: themeBtn.dataset.themeValue });
      return;
    }
    const accentBtn = event.target.closest('[data-accent-value]');
    if (accentBtn) {
      api.invoke('settings:set', { key: 'accent', value: accentBtn.dataset.accentValue });
      return;
    }
    const wpBtn = event.target.closest('[data-wallpaper-value]');
    if (wpBtn) {
      api.invoke('settings:set', { key: 'wallpaper', value: wpBtn.dataset.wallpaperValue });
      return;
    }
    if (event.target.closest('[data-wallpaper-pick]')) {
      chooseWallpaper();
      return;
    }
    const toolbarBtn = event.target.closest('[data-toolbar-position]');
    if (toolbarBtn) {
      api.invoke('settings:set', {
        key: 'toolbarPosition',
        value: toolbarBtn.dataset.toolbarPosition
      });
      return;
    }
    const defaultBtn = event.target.closest('[data-set-default-browser]');
    if (defaultBtn) {
      defaultBtn.disabled = true;
      api
        .invoke('browser:set-default')
        .then((info) => {
          if (info) state.defaultBrowser = info;
          if (state.overlay === 'settings') renderSettings();
        })
        .catch(() => {
          if (state.overlay === 'settings') renderSettings();
        });
    }
  });
  els.settingsContent.addEventListener('change', (event) => {
    const select = event.target.closest('[data-key]');
    if (select && select.tagName === 'SELECT') {
      api.invoke('settings:set', { key: select.dataset.key, value: select.value });
      // Switching the interface language reloads the chrome, so keep the
      // settings sheet open across that reload.
      if (select.dataset.key === 'uiLanguage') {
        sessionStorage.setItem('adwa:reopen', 'settings');
      }
    }
  });

  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (!img || img.tagName !== 'IMG') return;
      img.style.display = 'none';
      const box = img.closest('.menu-head-icon, .list-favicon');
      if (box) box.classList.remove('has-img');
    },
    true
  );
  document.addEventListener('dragover', (event) => event.preventDefault());
  document.addEventListener('drop', (event) => event.preventDefault());
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (state.overlay) closeOverlay();
      else if (state.findOpen) closeFind();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      openOmni();
    }
  });

  window.addEventListener('resize', () => measure());
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => measure());
    ro.observe(els.topbar);
    ro.observe(els.bottombar);
    ro.observe(els.findbar);
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', setMetaTheme);
}

function subscribe() {
  api.on('state', (next) => {
    state.tabs = next.tabs;
    state.activeId = next.activeId;
    if (next.overlay === false && state.overlay) {
      // main closed the overlay from its side
      hideOverlayUi();
    }
    renderChrome();
    if (state.overlay === 'tabs') renderTabsGrid();
    if (state.overlay === 'list') renderList();
    if (state.overlay === 'menu') renderMenu();
  });

  api.on('settings', (next) => {
    state.settings = next || {};
    const forced = state.settings.uiLanguage;
    if (forced && forced !== i18n.locale) {
      // The interface language changed: reload the chrome in the new locale.
      // The chrome itself has no focused input (focus lives in the page view),
      // so this runs reliably; the settings sheet reopens after the reload.
      const url = new URL(location.href);
      url.searchParams.set('langOverride', forced);
      sessionStorage.setItem('adwa:reopen', 'settings');
      location.replace(url.href);
      return;
    }
    applyAppearance();
    renderChrome();
    measure();
    if (state.overlay === 'settings') renderSettings();
  });

  api.on('overlay-thumb', (payload = {}) => {
    if (!payload.src) return;
    if (payload.id) state.thumbs[payload.id] = payload.src;
    if (payload.id === state.activeId) {
      state.backdrop = payload.src;
      if (state.overlay) setBackdrop(payload.src);
    }
  });

  api.on('toast', (payload = {}) => showToast(payload.text || ''));
  api.on('downloads', (items) => {
    state.downloads = items || [];
    if (state.overlay === 'list' && state.listKind === 'downloads') renderList();
  });
  api.on('adblock-status', (status) => {
    state.adblock = status;
    if (state.overlay === 'settings') renderSettings();
  });
  api.on('app-info', (info) => {
    state.info = info;
  });
  api.on('find-result', (result = {}) => {
    if (!state.findOpen) return;
    els.findCount.textContent = result.matches ? `${result.active}/${result.matches}` : '0/0';
  });
  api.on('open-find', () => openFind());
  // Requests from the floating island view that lives above the pages.
  api.on('open-tabs', () => {
    if (state.overlay === 'tabs') closeOverlay();
    else openTabs();
  });
  api.on('open-menu', () => {
    if (state.overlay === 'menu') closeOverlay();
    else openMenu();
  });
  api.on('focus-omnibox', () => openOmni());
  api.on('escape', () => {
    if (state.overlay) closeOverlay();
    else if (state.findOpen) closeFind();
  });
  api.on('fullscreen', ({ value }) => {
    document.body.classList.toggle('immersive', !!value);
    measure();
  });
  api.on('tab-activated', () => {
    if (state.overlay === 'tabs') renderTabsGrid();
  });
  api.on('history-changed', () => {
    if (state.overlay === 'list' && state.listKind === 'history') renderList();
  });
  api.on('file-picker:open', (payload) => openFilePicker(payload));
  api.on('context:open', (payload) => openContextSheet(payload));
  api.on('file-picker:close', (payload = {}) => {
    if (state.filePicker && state.filePicker.id === payload.id) {
      state.filePicker = null;
      closeOverlay();
    }
  });
  api.on('theme-changed', setMetaTheme);
}

async function init() {
  cacheEls();
  bindStatic();
  subscribe();
  setMetaTheme();
  applySettings();
  measure();

  try {
    const data = await api.invoke('ui:ready');
    if (data) {
      state.tabs = data.state.tabs;
      state.activeId = data.state.activeId;
      state.settings = data.settings || {};
      state.downloads = data.downloads || [];
      state.info = data.info;
      // An explicit language override (--lang=xx or ADWA_LANG) is relayed by
      // the main process; normally the system language already matches.
      // The main process already opened this window in the saved language
      // (see createWindow), so only a mismatch after a settings change needs
      // a reload, and that path is handled by the 'settings' event below.
      applySettings();
      renderChrome();
      measure();
      // A language switch reloads the chrome; restore what was open.
      if (sessionStorage.getItem('adwa:reopen') === 'settings') {
        sessionStorage.removeItem('adwa:reopen');
        openSettings();
      }
    }
  } catch (err) {
    console.error('init failed', err);
  }
}

function applySettings() {
  applyAppearance();
  renderChrome();
  if (state.overlay === 'settings') renderSettings();
}

/* ------------------------------------------------------------------ chrome */

function renderChrome() {
  const tab = activeTab();
  state.activeId = tab ? tab.id : null;

  els.backBtn.disabled = !tab || !tab.canGoBack;
  els.forwardBtn.disabled = !tab || !tab.canGoForward;
  const showCount = state.tabs.length > 1;
  els.tabCount.textContent = showCount ? String(state.tabs.length) : '';
  els.tabCount.hidden = !showCount;
  els.tabsBtn.classList.toggle('active', state.overlay === 'tabs');
  els.menuBtn.classList.toggle('active', !!state.overlay && state.overlay !== 'tabs');

  const isNew = !tab || tab.isNewTab;
  els.omnibox.classList.toggle('private', !!tab && tab.private);

  if (tab && tab.private) {
    els.omniIcon.innerHTML = icon('mask');
    els.omniIcon.className = 'omnibox-icon private';
  } else if (isNew) {
    els.omniIcon.innerHTML = icon('search');
    els.omniIcon.className = 'omnibox-icon';
  } else if (tab && tab.url.startsWith('https://')) {
    els.omniIcon.innerHTML = icon('lock');
    els.omniIcon.className = 'omnibox-icon locked';
  } else if (tab && tab.url.startsWith('http://')) {
    els.omniIcon.innerHTML = icon('globe');
    els.omniIcon.className = 'omnibox-icon insecure';
  } else if (tab && tab.isReader) {
    els.omniIcon.innerHTML = icon('book');
    els.omniIcon.className = 'omnibox-icon';
  } else {
    els.omniIcon.innerHTML = icon('globe');
    els.omniIcon.className = 'omnibox-icon';
  }

  if (isNew) {
    els.omniTitle.textContent = t('chrome.searchOrAddress');
    els.omniTitle.classList.add('placeholder');
  } else if (tab.isReader) {
    els.omniTitle.textContent = hostOf(tab.originalUrl || tab.url) || t('reader.mode');
    els.omniTitle.classList.remove('placeholder');
  } else {
    els.omniTitle.textContent = tab.displayUrl || tab.title || t('chrome.page');
    els.omniTitle.classList.remove('placeholder');
  }

  els.reloadBtn.innerHTML = tab && tab.loading ? icon('stop') : icon('reload');
  els.reloadBtn.setAttribute('aria-label', tab && tab.loading ? t('chrome.stop') : t('chrome.reload'));

  if (tab && tab.media) {
    els.omniBadge.hidden = false;
    els.omniBadge.textContent = '♪';
  } else {
    els.omniBadge.hidden = true;
  }
}

function statusInset() {
  if (document.body.classList.contains('toolbar-bottom')) return 0;
  const top = els.topbar.getBoundingClientRect().top;
  return top > 0 ? top : 0;
}

function measure() {
  if (state.measureRaf) return;
  state.measureRaf = requestAnimationFrame(() => {
    state.measureRaf = null;
    const bottomMode = document.body.classList.contains('toolbar-bottom');
    const topbarRect = els.topbar.getBoundingClientRect();
    const topbarHeight = topbarRect.height;
    els.findbar.style.top = bottomMode ? '0px' : `${topbarHeight}px`;
    const findHeight =
      state.findOpen && !els.findbar.hidden ? els.findbar.getBoundingClientRect().height : 0;
    let top;
    let bottom;
    if (bottomMode) {
      // Page runs from the very top down to the bottom address bar.
      top = findHeight;
      bottom = Math.max(0, window.innerHeight - topbarRect.top);
    } else {
      top = topbarHeight + findHeight;
      bottom = window.innerHeight - els.bottombar.getBoundingClientRect().top;
    }
    state.pageBox = { top, bottom };
    api.invoke('ui:metrics', { top, bottom, status: statusInset() });
  });
}

/* ------------------------------------------------------------------ overlay */

function setBackdrop(src) {
  if (!src) return;
  els.backdropImage.src = src;
  els.backdropImage.style.display = '';
}

async function showOverlayUi() {
  setBackdrop(state.thumbs[state.activeId] || state.backdrop);
  els.backdrop.hidden = false;
  els.sheetLayer.hidden = false;
  measure();
}

async function openOverlay(kind, render) {
  if (!state.overlay) {
    await api.invoke('ui:overlay', { open: true, kind });
  }
  state.overlay = kind;
  await showOverlayUi();
  hideSheets();
  const sheet = {
    omni: els.omniSheet,
    tabs: els.tabsSheet,
    menu: els.menuSheet,
    list: els.listSheet,
    settings: els.settingsSheet,
    files: els.filesSheet,
    context: els.contextSheet
  }[kind];
  if (sheet) {
    sheet.hidden = false;
    // Sheets are modal dialogs for assistive technology, like every other
    // browser's menu: the page behind them is inert while one is open.
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('role', 'dialog');
  }
  // Restart the entrance animation on every open, including sheet switches.
  els.sheetLayer.classList.remove('closing');
  els.backdrop.classList.remove('closing');
  renderChrome();
  if (render) await render();
}

function hideSheets() {
  els.omniSheet.hidden = true;
  els.tabsSheet.hidden = true;
  els.menuSheet.hidden = true;
  els.listSheet.hidden = true;
  els.settingsSheet.hidden = true;
  els.filesSheet.hidden = true;
  els.contextSheet.hidden = true;
}

function hideOverlayUi() {
  state.overlay = null;
  state.filePicker = null;
  state.context = null;
  hideSheets();
  els.sheetLayer.hidden = true;
  els.backdrop.hidden = true;
  els.omniInput.blur?.();
  els.findInput.blur?.();
  renderChrome();
  measure();
}

const OVERLAY_EXIT_MS = 210;

async function closeOverlay() {
  if (!state.overlay) return;
  const kind = state.overlay;
  // Freeze input immediately, then let the sheet slide out over the page
  // before the views are un-hidden.
  const activePicker = state.filePicker;
  state.filePicker = null;
  if (kind === 'files' && activePicker) {
    api.invoke('files:cancel', { id: activePicker.id }).catch(() => {});
  }
  state.overlay = null;
  els.sheetLayer.classList.add('closing');
  els.backdrop.classList.add('closing');
  els.omniInput.blur?.();
  renderChrome();
  await new Promise((r) => setTimeout(r, OVERLAY_EXIT_MS));
  els.sheetLayer.classList.remove('closing');
  els.backdrop.classList.remove('closing');
  hideSheets();
  els.sheetLayer.hidden = true;
  els.backdrop.hidden = true;
  els.findInput.blur?.();
  measure();
  await api.invoke('ui:overlay', { open: false });
  return kind;
}

/* ------------------------------------------------------------------ omnibox */

let suggestTimer = null;

function debouncedSuggest(value) {
  clearTimeout(suggestTimer);
  suggestTimer = setTimeout(() => loadSuggestions(value), 130);
}

function updateOmniClear() {
  els.omniClear.style.visibility = els.omniInput.value ? 'visible' : 'hidden';
}

function engineName() {
  const key = state.settings.searchEngine;
  return ENGINE_LOCAL_NAMES[key]?.[i18n.locale] || ENGINES[key] || ENGINES.duckduckgo;
}

async function openOmni() {
  if (state.overlay === 'omni') return;
  if (state.findOpen) closeFind();
  const tab = activeTab();
  await openOverlay('omni');
  els.engineChip.innerHTML = `${icon('search')}<span>${esc(engineName())}</span>`;
  // Show the readable address, not the percent-encoded one: tapping the bar
  // and getting `%D0%91…` is unreadable on a phone. Typing still works, since
  // only a bare host/path is pre-filled.
  const value = tab && isHttpUrl(tab.url) ? prettyUrl(tab.url) : '';
  els.omniInput.value = value;
  updateOmniClear();
  loadSuggestions('');
  // Focus synchronously: a delayed focus races with the window regaining
  // keyboard focus and leaves the field empty. The OSK follows the focus.
  els.omniInput.focus();
  if (value) {
    // Select the whole address but show its start: `select()` alone scrolls the
    // field to the caret, so a long URL opened mid-string and looked broken.
    els.omniInput.setSelectionRange(0, value.length);
    els.omniInput.scrollLeft = 0;
  }
}

async function loadSuggestions(query) {
  const value = String(query || '').trim();
  if (!value) {
    state.suggestions = [];
    state.selectedSuggestion = -1;
    try {
      const data = await api.invoke('history:list', { limit: 6 });
      renderSuggestions(
        (data.items || []).map((item) => ({
          type: 'history',
          title: item.title || prettyUrl(item.url),
          url: item.url
        })),
        ''
      );
    } catch {
      renderSuggestions([], '');
    }
    return;
  }

  try {
    const results = await api.invoke('suggest', { query: value });
    if (els.omniInput.value.trim() !== value) return;
    renderSuggestions(results || [], value);
  } catch {
    renderSuggestions([], value);
  }
}

function renderSuggestions(items, query) {
  state.suggestions = items;
  if (!items.length) {
    els.suggestions.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon('search')}</div>
        <div class="empty-title">${query ? t('omni.noResults') : t('omni.empty')}</div>
        <div class="empty-text">${query ? t('omni.noResultsHint') : t('omni.emptyHint')}</div>
      </div>`;
    return;
  }
  const rows = [];
  els.suggestions.innerHTML =
    (!query ? `<div class="section-label">${esc(t('omni.recent'))}</div>` : '') +
    items
      .map((item, index) => {
        const iconName =
          item.type === 'url' ? 'globe' : item.type === 'search' ? 'search' : 'history';
        const iconClass = item.type === 'url' ? 'url' : item.type === 'search' ? 'search' : '';
        const sub =
          item.type === 'history' || item.type === 'url'
            ? prettyUrl(item.url) || item.url
            : t('omni.webSearch');
        // Remote autocomplete often repeats the typed query; keep only the
        // "search for it" row in that case instead of echoing it back.
        const title = String(item.title || '');
        const echoes = query && title.trim().toLowerCase() === query.toLowerCase();
        if (echoes && !item.primary) return '';
        rows.push(item);
        return `
        <button class="suggestion ${item.primary ? 'primary' : ''}" type="button" data-index="${rows.length - 1}">
          <span class="suggestion-icon ${iconClass}">${icon(iconName)}</span>
          <span class="suggestion-text">
            <span class="suggestion-title">${esc(title)}</span>
            <span class="suggestion-url">${esc(sub)}</span>
          </span>
          <span class="suggestion-go">${icon('chevronRight')}</span>
        </button>`;
      })
      .join('');
  // data-index refers to the visible rows, not to the raw result list.
  state.suggestions = rows;
  state.selectedSuggestion = -1;
}

async function submitOmni(value) {
  const url = String(value || '').trim();
  if (!url) return;
  els.omniInput.blur();
  await closeOverlay();
  api.invoke('tab:navigate', { url });
}

/* ------------------------------------------------------------------ tabs */

async function openTabs() {
  await openOverlay('tabs', async () => {
    els.tabsGrid.scrollLeft = 0;
    renderTabsGrid(true);
    try {
      const thumbs = await api.invoke('tab:thumbnails');
      state.thumbs = { ...state.thumbs, ...(thumbs || {}) };
      renderTabsGrid();
    } catch {
      /* ignore */
    }
  });
}

const TABS_PER_PAGE = 4;

function tabsCard(item) {
  const thumb = state.thumbs[item.id];
  const letter = esc((item.host || item.title || 'A').trim().charAt(0).toUpperCase() || 'A');
  return `
      <button class="tab-card ${item.id === state.activeId ? 'active' : ''} ${item.private ? 'private' : ''}" type="button" data-tab-id="${item.id}">
        <span class="tab-frame">
          ${thumb ? `<img class="tab-thumb" src="${thumb}" alt="" />` : `<span class="tab-fallback">${item.private ? icon('mask', 'fallback-mask') : letter}</span>`}
          ${item.private ? `<span class="tab-private-badge">${icon('mask')}${esc(t('tabs.privateBadge'))}</span>` : ''}
          <span class="tab-top">
            ${item.id === state.activeId ? `<span class="tab-check" aria-label="${esc(t('tabs.current'))}">${icon('check')}</span>` : ''}
            <span class="tab-close" data-close-tab="${item.id}" role="button" aria-label="${esc(t('tabs.close'))}">${icon('close')}</span>
          </span>
        </span>
        <span class="tab-card-bar">
          <span class="tab-card-text">
            <span class="tab-card-title">${esc(item.title)}</span>
            <span class="tab-card-host">${esc(item.host || '')}</span>
          </span>
        </span>
      </button>`;
}

function updateTabsPager(page) {
  const dots = els.tabsPager.querySelectorAll('.tabs-dot');
  dots.forEach((dot, index) => {
    const on = index === page;
    dot.classList.toggle('active', on);
    dot.setAttribute('aria-current', on ? 'true' : 'false');
  });
  const label = els.tabsPager.querySelector('.tabs-page-label');
  if (label) label.textContent = `${page + 1} / ${Math.max(1, dots.length)}`;
}

function renderTabsGrid(preferActive = false) {
  const tab = activeTab();
  if (tab) state.backdrop = state.thumbs[tab.id] || state.backdrop;
  els.tabsMeta.textContent = t('tabs.count', { count: state.tabs.length });
  if (!state.tabs.length) {
    els.tabsGrid.innerHTML = '';
    els.tabsPager.hidden = true;
    els.tabsPager.innerHTML = '';
    return;
  }
  const previousWidth = els.tabsGrid.clientWidth;
  const hadPages = els.tabsGrid.querySelectorAll('.tabs-page').length > 0;
  const previousPage =
    hadPages && previousWidth > 0 ? Math.round(els.tabsGrid.scrollLeft / previousWidth) : null;

  // Newest first, like every other tab switcher; four cards per page so many
  // tabs become pages to flip through instead of one ever-shrinking grid.
  const ordered = state.tabs.slice().reverse();
  const pages = [];
  for (let i = 0; i < ordered.length; i += TABS_PER_PAGE) {
    pages.push(ordered.slice(i, i + TABS_PER_PAGE));
  }
  els.tabsGrid.innerHTML = pages
    .map(
      (page, index) =>
        `<div class="tabs-page" data-tabs-page="${index}">${page.map(tabsCard).join('')}</div>`
    )
    .join('');

  if (pages.length > 1) {
    els.tabsPager.hidden = false;
    els.tabsPager.innerHTML = `
      <div class="tabs-dots" role="tablist" aria-label="${esc(t('tabs.title'))}">
        ${pages
          .map(
            (_, index) =>
              `<button class="tabs-dot" type="button" role="tab" data-tabs-page-dot="${index}" aria-label="${index + 1}"></button>`
          )
          .join('')}
      </div>
      <span class="tabs-page-label"></span>`;
  } else {
    els.tabsPager.hidden = true;
    els.tabsPager.innerHTML = '';
  }

  const activeIndex = ordered.findIndex((item) => item.id === state.activeId);
  const activePage = activeIndex >= 0 ? Math.floor(activeIndex / TABS_PER_PAGE) : 0;
  const targetPage =
    preferActive || previousPage == null
      ? Math.max(0, Math.min(pages.length - 1, activePage))
      : Math.max(0, Math.min(pages.length - 1, previousPage));

  requestAnimationFrame(() => {
    const width = els.tabsGrid.clientWidth || 1;
    els.tabsGrid.scrollLeft = targetPage * width;
    updateTabsPager(targetPage);
  });
}

/* ------------------------------------------------------------------ menu */

function menuItem(action, iconName, label, options = {}) {
  const check = options.checked ? `<span class="mi-check">${icon('check')}</span>` : '';
  const hint = options.hint ? `<span class="mi-hint">${esc(options.hint)}</span>` : '';
  return `<button class="menu-item ${options.destructive ? 'destructive' : ''}" type="button" data-action="${action}">
    <span class="mi-icon">${icon(iconName)}</span>
    <span class="mi-label">${esc(label)}</span>
    ${hint}${check}
  </button>`;
}

async function openMenu() {
  try {
    const data = await api.invoke('bookmarks:list');
    state.bookmarks = data.items || [];
  } catch {
    state.bookmarks = [];
  }
  await openOverlay('menu', () => renderMenu());
}

function renderMenu() {
  const tab = activeTab();
  const bookmarked = !!(tab && state.bookmarks.some((b) => b.url === tab.url));
  state.bookmarkedActive = bookmarked;

  els.menuTitle.textContent = tab ? tab.title || t('menu.newTab') : t('menu.newTab');
  els.menuHost.textContent = tab
    ? tab.private
      ? t('menu.privateTab')
      : tab.isNewTab
        ? ''
        : tab.host || tab.displayUrl || ''
    : '';

  if (tab && !tab.isNewTab) {
    if (tab.favicon) {
      els.menuFavicon.innerHTML = `<span class="favicon-letter">${esc((tab.host || tab.title || 'A').trim().charAt(0).toUpperCase())}</span><img src="${esc(tab.favicon)}" alt="" />`;
      els.menuFavicon.classList.add('has-img');
      els.menuFavicon.classList.remove('brand');
    } else {
      els.menuFavicon.classList.remove('has-img', 'brand');
      els.menuFavicon.textContent = (tab.host || tab.title || 'A').trim().charAt(0).toUpperCase();
    }
  } else {
    els.menuFavicon.classList.remove('has-img');
    els.menuFavicon.classList.add('brand');
    els.menuFavicon.textContent = 'A';
  }

  const activeDownloads = state.downloads.filter((d) => d.state === 'progressing').length;
  const rows = [];

  rows.push(menuItem('new-tab', 'plus', t('menu.newTab')));
  rows.push(menuItem('new-private', 'private', t('menu.newPrivate')));
  rows.push('<div class="menu-sep"></div>');

  if (tab && isHttpUrl(tab.url)) {
    rows.push(
      menuItem(
        'bookmark',
        bookmarked ? 'bookmark-filled' : 'bookmark',
        bookmarked ? t('menu.removeBookmark') : t('menu.addBookmark')
      )
    );
  }
  rows.push(menuItem('history', 'history', t('menu.history')));
  rows.push(menuItem('bookmarks', 'bookmark', t('menu.bookmarks')));
  rows.push(
    menuItem('downloads', 'download', t('menu.downloads'), {
      hint: activeDownloads ? String(activeDownloads) : ''
    })
  );
  rows.push('<div class="menu-sep"></div>');

  if (tab && !tab.isNewTab) {
    rows.push(menuItem('find', 'find', t('menu.find')));
    rows.push(menuItem('desktop', 'desktop', tab.desktop ? t('menu.mobile') : t('menu.desktop')));
    if (isHttpUrl(tab.url)) rows.push(menuItem('reader', 'book', t('menu.reader')));
    rows.push(menuItem('reload', 'refresh', t('menu.reload')));
    rows.push('<div class="menu-sep"></div>');
  }

  rows.push(menuItem('settings', 'settings', t('menu.settings')));
  rows.push(menuItem('about', 'info', t('menu.about')));

  if (state.tabs.length > 1) {
    rows.push('<div class="menu-sep"></div>');
    rows.push(menuItem('close-tab', 'trash', t('menu.closeTab'), { destructive: true }));
  }

  els.menuList.innerHTML = rows.join('');
}

async function handleMenuAction(action) {
  const tab = activeTab();
  switch (action) {
    case 'new-tab':
      await closeOverlay();
      api.invoke('tab:new', {});
      break;
    case 'new-private':
      await closeOverlay();
      api.invoke('tab:new', { private: true });
      break;
    case 'bookmark': {
      const added = await api.invoke('bookmarks:toggle', {
        url: tab?.url,
        title: tab?.title
      });
      showToast(added ? t('toast.bookmarkAdded') : t('toast.bookmarkRemoved'));
      try {
        const data = await api.invoke('bookmarks:list');
        state.bookmarks = data.items || [];
      } catch {
        /* ignore */
      }
      renderMenu();
      break;
    }
    case 'history':
      await closeOverlay();
      openList('history');
      break;
    case 'bookmarks':
      await closeOverlay();
      openList('bookmarks');
      break;
    case 'downloads':
      await closeOverlay();
      openList('downloads');
      break;
    case 'find':
      await closeOverlay();
      openFind();
      break;
    case 'desktop':
      await closeOverlay();
      api.invoke('tab:action', { action: 'desktop' });
      break;
    case 'reader':
      await closeOverlay();
      showToast(t('toast.readerLoading'));
      api.invoke('tab:action', { action: 'reader' });
      break;
    case 'reload':
      await closeOverlay();
      api.invoke('tab:action', { action: 'reload' });
      break;
    case 'settings':
      openSettings();
      break;
    case 'about':
      openSettings(true);
      break;
    case 'close-tab':
      await closeOverlay();
      if (tab) api.invoke('tab:close', tab.id);
      break;
    default:
      break;
  }
}

/* ------------------------------------------------------------------ list sheets */

async function openList(kind) {
  state.listKind = kind;
  await openOverlay('list', async () => {
    els.listTitle.textContent = t(`list.${kind}`);
    els.listAction.hidden = kind !== 'history';
    els.listAction.textContent = t('list.clear');
    els.listSearchWrap.hidden = kind === 'downloads';
    els.listSearch.value = '';
    els.listSearch.placeholder =
      kind === 'history' ? t('list.searchHistory') : t('list.searchBookmarks');
    await renderList();
  });
}

async function renderList() {
  const kind = state.listKind;
  if (!kind) return;
  if (kind === 'downloads') {
    renderDownloads();
    return;
  }
  let items = [];
  if (kind === 'history') {
    const data = await api.invoke('history:list', { query: els.listSearch.value.trim(), limit: 300 });
    items = data.items || [];
  } else {
    if (!state.bookmarks.length) {
      try {
        const data = await api.invoke('bookmarks:list');
        state.bookmarks = data.items || [];
      } catch {
        state.bookmarks = [];
      }
    }
    const query = els.listSearch.value.trim().toLowerCase();
    items = state.bookmarks.filter(
      (b) =>
        !query ||
        (b.title || '').toLowerCase().includes(query) ||
        (b.url || '').toLowerCase().includes(query)
    );
  }

  if (!items.length) {
    const emptyIcon = kind === 'history' ? 'history' : 'bookmark';
    const title = kind === 'history' ? t('list.historyEmpty') : t('list.bookmarksEmpty');
    const text =
      kind === 'history' ? t('list.historyEmptyHint') : t('list.bookmarksEmptyHint');
    els.listContent.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon(emptyIcon)}</div>
        <div class="empty-title">${title}</div>
        <div class="empty-text">${text}</div>
      </div>`;
    return;
  }

  els.listContent.innerHTML = items
    .map((item) => {
      const host = hostOf(item.url);
      const favicon = item.favicon
        ? `<span class="favicon-letter">${esc((host || 'A').charAt(0).toUpperCase() || 'A')}</span><img src="${esc(item.favicon)}" alt="" />`
        : esc((host || 'A').charAt(0).toUpperCase() || 'A');
      const sub =
        kind === 'history' && item.time
          ? `${host} · ${formatTime(item.time)}`
          : host || prettyUrl(item.url);
      return `
      <button class="list-row" type="button" data-url="${esc(item.url)}">
        <span class="list-favicon ${item.favicon ? 'has-img' : ''}">${favicon}</span>
        <span class="list-text">
          <span class="list-title">${esc(item.title || prettyUrl(item.url))}</span>
          <span class="list-sub">${esc(sub)}</span>
        </span>
        ${
          kind === 'bookmarks'
            ? `<span class="list-action danger" data-remove-bookmark="${esc(item.url)}" role="button" aria-label="${esc(t('list.removeBookmark'))}">${icon('trash')}</span>`
            : ''
        }
      </button>`;
    })
    .join('');
}

function renderDownloads() {
  const items = state.downloads;
  if (!items.length) {
    els.listContent.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon('download')}</div>
        <div class="empty-title">${esc(t('list.downloadsEmpty'))}</div>
        <div class="empty-text">${esc(t('list.downloadsEmptyHint'))}</div>
      </div>`;
    return;
  }

  els.listContent.innerHTML = items
    .map((item) => {
      const running = item.state === 'progressing';
      const done = item.state === 'completed';
      const size = item.totalBytes
        ? t('download.of', { received: formatBytes(item.receivedBytes), total: formatBytes(item.totalBytes) })
        : formatBytes(item.receivedBytes);
      const status = running
        ? t('download.progress', { percent: Math.round((item.progress || 0) * 100) })
        : done
          ? t('download.done', { size: formatBytes(item.totalBytes || item.receivedBytes) })
          : item.state === 'cancelled'
            ? t('download.cancelled')
            : t('download.failed');
      if (done && item.kind === 'image' && item.thumb) {
        // Photos get a large preview card, like Chrome's downloads screen.
        return `
      <div class="download-card" data-download-id="${item.id}">
        <button class="download-preview" type="button" data-download-id="${item.id}" data-download-action="open" aria-label="${esc(t('download.open'))}">
          <img src="${esc(item.thumb)}" alt="" loading="lazy" />
        </button>
        <div class="download-card-info">
          <span class="list-text">
            <span class="list-title">${esc(item.filename)}</span>
            <span class="list-sub">${esc(status)}</span>
          </span>
          <span class="list-action" data-download-id="${item.id}" data-download-action="open" role="button" aria-label="${esc(t('download.open'))}">${icon('external')}</span>
        </div>
      </div>`;
      }
      const sub = running || item.state === 'cancelled' ? `${status} · ${size}` : status;
      const action = running
        ? `<span class="list-action danger" data-download-id="${item.id}" data-download-action="cancel" role="button" aria-label="${esc(t('download.cancel'))}">${icon('close')}</span>`
        : done
          ? `<span class="list-action" data-download-id="${item.id}" data-download-action="open" role="button" aria-label="${esc(t('download.open'))}">${icon('external')}</span>`
          : `<span class="list-action" data-download-id="${item.id}" data-download-action="clear" role="button" aria-label="${esc(t('download.remove'))}">${icon('trash')}</span>`;
      const iconName = done ? (item.kind === 'image' ? 'image' : 'archive') : 'download';
      return `
      <div class="list-row" data-download-id="${item.id}">
        <span class="list-favicon">${icon(iconName)}</span>
        <span class="list-text">
          <span class="list-title">${esc(item.filename)}</span>
          <span class="list-sub">${esc(sub)}</span>
          ${running ? `<span class="download-progress"><span style="width:${Math.round((item.progress || 0) * 100)}%"></span></span>` : ''}
        </span>
        ${action}
      </div>`;
    })
    .join('');
}

async function handleListClick(event) {
  const downloadAction = event.target.closest('[data-download-action]');
  if (downloadAction) {
    event.stopPropagation();
    await api.invoke('downloads:action', {
      id: Number(downloadAction.dataset.downloadId),
      action: downloadAction.dataset.downloadAction
    });
    api.invoke('downloads:list').then((items) => {
      state.downloads = items;
      renderDownloads();
    });
    return;
  }

  const removeBookmark = event.target.closest('[data-remove-bookmark]');
  if (removeBookmark) {
    event.stopPropagation();
    await api.invoke('bookmarks:remove', removeBookmark.dataset.removeBookmark);
    const data = await api.invoke('bookmarks:list');
    state.bookmarks = data.items || [];
    renderList();
    return;
  }

  const row = event.target.closest('[data-url]');
  if (row) {
    await closeOverlay();
    api.invoke('tab:navigate', { url: row.dataset.url });
  }
}

async function handleListAction() {
  if (state.listKind === 'history') {
    await api.invoke('history:clear');
    renderList();
    showToast(t('toast.historyCleared'));
  }
}

/* ------------------------------------------------------------------ settings */

async function chooseWallpaper() {
  if (state.pickingWallpaper) return;
  state.pickingWallpaper = true;
  try {
    const result = await api.invoke('wallpaper:choose');
    if (result && result.picked) {
      state.customWallpaper = await api.invoke('wallpaper:preview').catch(() => '');
    }
  } catch {
    /* keep the current wallpaper */
  }
  state.pickingWallpaper = false;
  // The in-shell file picker replaced the Settings sheet; slide it back in
  // once the picker has finished closing so the new preview is visible.
  setTimeout(() => {
    if (!state.overlay) openSettings().catch(() => {});
  }, OVERLAY_EXIT_MS + 90);
}

async function openSettings(scrollAbout = false) {
  state.customWallpaper = await api.invoke('wallpaper:preview').catch(() => '');
  state.defaultBrowser = await api.invoke('browser:default').catch(() => null);
  await openOverlay('settings', async () => {
    renderSettings();
    if (scrollAbout) {
      requestAnimationFrame(() => {
        els.settingsContent.scrollTop = els.settingsContent.scrollHeight;
      });
    }
  });
}

function toggleRow(key, title, sub, value) {
  return `
    <div class="settings-row">
      <div class="settings-row-text">
        <div class="settings-row-title">${esc(title)}</div>
        ${sub ? `<div class="settings-row-sub">${esc(sub)}</div>` : ''}
      </div>
      <button class="switch ${value ? 'on' : ''}" type="button" role="switch" aria-checked="${value}" data-key="${key}"></button>
    </div>`;
}

function wallpaperCard(key, current) {
  const selected = current === key;
  const label = t(`wallpaper.${key}`);
  const hasCustom = key === 'custom' && !!state.customWallpaper;
  // With no saved photo yet the custom swatch opens the picker directly;
  // once a photo exists, tapping it just switches back to that photo.
  const attr = key === 'custom' && !hasCustom ? 'data-wallpaper-pick' : `data-wallpaper-value="${key}"`;
  const preview = hasCustom
    ? ` style="background-image: url('${state.customWallpaper}')"`
    : '';
  const glyph =
    key === 'custom' && !hasCustom ? `<span class="wp-glyph">${icon('image')}</span>` : '';
  return `<button
    type="button"
    class="wp-option ${selected ? 'selected' : ''}"
    ${attr}
    role="radio"
    aria-checked="${selected}"
    aria-label="${esc(label)}"
  >
    <span class="wp-swatch wp-${key}"${preview}>${glyph}<span class="wp-check">${icon('check')}</span></span>
    <span class="wp-name">${esc(label)}</span>
  </button>`;
}

function renderSettings() {
  const s = state.settings || {};
  // The ready state needs no caption: the row title already says what it does.
  const adblockSub =
    state.adblock === 'error'
      ? t('settings.adblockError')
      : state.adblock === 'loading'
        ? t('settings.adblockLoading')
        : t('settings.adblockHint');
  const theme = s.theme || 'auto';

  const engineOptions = Object.entries(ENGINES)
    .map(
      ([key, name]) =>
        `<option value="${key}" ${key === s.searchEngine ? 'selected' : ''}>${esc(
          ENGINE_LOCAL_NAMES[key]?.[i18n.locale] || name
        )}</option>`
    )
    .join('');

  const languageOptions = [
    `<option value="" ${!s.uiLanguage ? 'selected' : ''}>${esc(t('settings.languageSystem'))}</option>`,
    ...Object.entries(state.info?.languageNames || { en: 'English', ru: 'Русский' }).map(
      ([code, name]) =>
        `<option value="${code}" ${code === s.uiLanguage ? 'selected' : ''}>${esc(name)}</option>`
    )
  ].join('');

  els.settingsContent.innerHTML = `
    <div class="settings-group-label">${esc(t('settings.search'))}</div>
    <div class="settings-group">
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.engine'))}</div>
          <div class="settings-row-sub">${esc(t('settings.engineHint'))}</div>
        </div>
        <select class="settings-select" data-key="searchEngine">${engineOptions}</select>
      </div>
    </div>

    <div class="settings-group-label">${esc(t('settings.privacy'))}</div>
    <div class="settings-group">
      ${toggleRow('adblock', t('settings.adblock'), adblockSub, !!s.adblock)}
      ${toggleRow('suggestions', t('settings.suggestions'), t('settings.suggestionsHint'), !!s.suggestions)}
      ${toggleRow('historyEnabled', t('settings.history'), t('settings.historyHint'), !!s.historyEnabled)}
    </div>

    <div class="settings-group-label">${esc(t('settings.appearance'))}</div>
    <div class="settings-group">
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.theme'))}</div>
          <div class="settings-row-sub">${esc(t('settings.themeHint'))}</div>
        </div>
        <div class="segmented theme-segmented">
          <button type="button" data-theme-value="auto" class="${theme === 'auto' ? 'selected' : ''}" aria-label="${esc(t('settings.themeAuto'))}" title="${esc(t('settings.themeAuto'))}">${icon('auto')}</button>
          <button type="button" data-theme-value="light" class="${theme === 'light' ? 'selected' : ''}" aria-label="${esc(t('settings.themeLight'))}" title="${esc(t('settings.themeLight'))}">${icon('sun')}</button>
          <button type="button" data-theme-value="dark" class="${theme === 'dark' ? 'selected' : ''}" aria-label="${esc(t('settings.themeDark'))}" title="${esc(t('settings.themeDark'))}">${icon('moon')}</button>
          <button type="button" data-theme-value="oled" class="${theme === 'oled' ? 'selected' : ''}" aria-label="${esc(t('settings.themeOled'))}" title="${esc(t('settings.themeOled'))}">${icon('dot')}</button>
          <button type="button" data-theme-value="graphite" class="${theme === 'graphite' ? 'selected' : ''}" aria-label="${esc(t('settings.themeGraphite'))}" title="${esc(t('settings.themeGraphite'))}">${icon('layers')}</button>
        </div>
      </div>
      <div class="settings-row accent-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.accent'))}</div>
          <div class="settings-row-sub">${esc(t('settings.accentHint'))}</div>
        </div>
        <div class="accent-picker" role="radiogroup" aria-label="${esc(t('settings.accent'))}">
          ${ACCENTS.map(
            (item) => `<button
              type="button"
              class="accent-dot ${(s.accent || 'blue') === item.key ? 'selected' : ''}"
              data-accent-value="${item.key}"
              style="--swatch: ${item.color}"
              role="radio"
              aria-checked="${(s.accent || 'blue') === item.key}"
              aria-label="${esc(t(`settings.accent.${item.key}`))}"
              title="${esc(t(`settings.accent.${item.key}`))}"
            ></button>`
          ).join('')}
        </div>
      </div>
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.toolbarPosition'))}</div>
          <div class="settings-row-sub">${esc(t('settings.toolbarPositionHint'))}</div>
        </div>
        <div class="segmented toolbar-segmented" role="radiogroup" aria-label="${esc(t('settings.toolbarPosition'))}">
          <button type="button" data-toolbar-position="top" class="${(s.toolbarPosition || 'top') === 'top' ? 'selected' : ''}" role="radio" aria-checked="${(s.toolbarPosition || 'top') === 'top'}">${esc(t('settings.toolbarTop'))}</button>
          <button type="button" data-toolbar-position="bottom" class="${s.toolbarPosition === 'bottom' ? 'selected' : ''}" role="radio" aria-checked="${s.toolbarPosition === 'bottom'}">${esc(t('settings.toolbarBottom'))}</button>
        </div>
      </div>
    </div>

    <div class="settings-group-label">${esc(t('settings.wallpaper'))}</div>
    <div class="settings-group wallpaper-group">
      <div class="settings-row wallpaper-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.wallpaper'))}</div>
          <div class="settings-row-sub">${esc(t('settings.wallpaperHint'))}</div>
        </div>
      </div>
      <div class="wallpaper-grid" role="radiogroup" aria-label="${esc(t('settings.wallpaper'))}">
        ${wallpaperCard('none', s.wallpaper || 'none')}
        ${wallpaperCard('mist', s.wallpaper || 'none')}
        ${wallpaperCard('dusk', s.wallpaper || 'none')}
        ${wallpaperCard('meadow', s.wallpaper || 'none')}
        ${wallpaperCard('custom', s.wallpaper || 'none')}
      </div>
      <div class="wallpaper-actions">
        <button class="wallpaper-choose" type="button" data-wallpaper-pick>
          ${icon('image')}
          <span>${esc(t(state.customWallpaper ? 'wallpaper.change' : 'wallpaper.choose'))}</span>
        </button>
      </div>
    </div>

    <div class="settings-group-label">${esc(t('settings.behavior'))}</div>
    <div class="settings-group">
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.defaultBrowser'))}</div>
          <div class="settings-row-sub">${esc(
            state.defaultBrowser?.isDefault
              ? t('settings.defaultBrowserIsDefault')
              : state.defaultBrowser?.currentName
                ? t('settings.defaultBrowserCurrent', { name: state.defaultBrowser.currentName })
                : t('settings.defaultBrowserNone')
          )}</div>
        </div>
        ${
          state.defaultBrowser?.isDefault
            ? `<span class="default-browser-check" aria-hidden="true">${icon('check')}</span>`
            : `<button class="text-btn" type="button" data-set-default-browser>${esc(t('settings.defaultBrowserSet'))}</button>`
        }
      </div>
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">${esc(t('settings.language'))}</div>
          <div class="settings-row-sub">${esc(t('settings.languageHint'))}</div>
        </div>
        <select class="settings-select" data-key="uiLanguage">${languageOptions}</select>
      </div>
    </div>
    <div class="settings-group">
      ${toggleRow('mobileSite', t('settings.mobileSite'), t('settings.mobileSiteHint'), s.mobileSite !== false)}
      ${toggleRow('restoreTabs', t('settings.restoreTabs'), t('settings.restoreTabsHint'), s.restoreTabs !== false)}
    </div>

    <div class="settings-group-label">${esc(t('settings.about'))}</div>
    <div class="about-card">
      <div class="about-logo">A</div>
      <div>
        <div class="about-name">Adwa ${esc(state.info?.version || '')}</div>
        <div class="about-meta">
          Chromium ${esc(state.info?.chrome || api.versions.chrome)} · Electron ${esc(state.info?.electron || api.versions.electron)}<br />
          ${esc(state.info?.arch || '')} · ${esc(t('settings.aboutPlatform'))}
        </div>
      </div>
    </div>
    <div class="about-note">${esc(t('settings.aboutNote'))}</div>
  `;
}

/* ------------------------------------------------------------------ files */

function prettyPath(path, places = []) {
  if (!path) return '';
  const home = places.find((p) => p.id === 'home');
  if (home && home.path && (path === home.path || path.startsWith(`${home.path}/`))) {
    return `~${path.slice(home.path.length) || '/'}`;
  }
  return path;
}

function fileIconName(entry) {
  if (entry.dir) return 'folder';
  return (
    {
      image: 'image',
      video: 'video',
      audio: 'audio',
      archive: 'archive',
      doc: 'file',
      text: 'file'
    }[entry.kind] || 'file'
  );
}

/* ------------------------------------------------------- context actions */

function contextRow(action, iconName, label, options = {}) {
  const extra = options.image ? `<img src="${esc(options.image)}" alt="" />` : icon(iconName);
  return `<button class="menu-item ${options.destructive ? 'destructive' : ''}" type="button" data-action="${action}">
    <span class="mi-icon">${extra}</span>
    <span class="mi-label">${esc(label)}</span>
  </button>`;
}

function truncate(text, max) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

async function openContextSheet(params = {}) {
  if (!params) return;
  state.context = params;
  await openOverlay('context', () => renderContextSheet(params));
}

function renderContextSheet(p) {
  const tab = activeTab();
  const host = p.pageURL ? hostOf(p.pageURL) : tab?.host || '';
  const isMedia = p.mediaType === 'video' || p.mediaType === 'audio';
  const isImage = p.mediaType === 'image';
  const rows = [];

  if (isImage && p.srcURL) {
    els.ctxIcon.innerHTML = `<img src="${esc(p.srcURL)}" alt="" />`;
    els.ctxIcon.classList.add('has-img', 'thumb');
    els.ctxTitle.textContent = t('context.image');
    els.ctxSub.textContent = host;
    rows.push(contextRow('open-image', 'external', t('context.openImage')));
    rows.push(contextRow('save-image', 'save', t('context.saveImage')));
    rows.push(contextRow('copy-image', 'copy', t('context.copyImage')));
  } else if (isMedia && p.srcURL) {
    els.ctxIcon.classList.remove('has-img', 'thumb');
    els.ctxIcon.innerHTML = icon(isMedia && p.mediaType === 'video' ? 'video' : 'audio');
    els.ctxTitle.textContent = p.mediaType === 'video' ? t('context.video') : t('context.audio');
    els.ctxSub.textContent = host;
    rows.push(contextRow('open-media', 'external', t('context.openLink')));
    rows.push(contextRow('save-media', 'save', t('context.saveMedia')));
  } else if (p.linkURL) {
    els.ctxIcon.classList.remove('has-img', 'thumb');
    els.ctxIcon.innerHTML = icon('external');
    els.ctxTitle.textContent = hostOf(p.linkURL) || truncate(p.linkURL, 40);
    els.ctxSub.textContent = truncate(p.linkURL, 64);
    rows.push(contextRow('open-link', 'external', t('context.openLink')));
    rows.push(contextRow('copy-link', 'copy', t('context.copyLink')));
  } else if (p.selectionText) {
    els.ctxIcon.classList.remove('has-img', 'thumb');
    els.ctxIcon.innerHTML = icon('copy');
    els.ctxTitle.textContent = truncate(p.selectionText, 44);
    els.ctxSub.textContent = host;
    rows.push(contextRow('copy-text', 'copy', t('context.copy')));
    rows.push(contextRow('search-text', 'search', t('context.searchWeb')));
  } else {
    els.ctxIcon.classList.remove('has-img', 'thumb');
    els.ctxIcon.innerHTML = icon('file');
    els.ctxTitle.textContent = t('context.editable');
    els.ctxSub.textContent = host;
    rows.push(contextRow('paste', 'paste', t('context.paste')));
    rows.push(contextRow('select-all', 'selectAll', t('context.selectAll')));
  }

  if (isImage && p.linkURL) {
    rows.push('<div class="menu-sep"></div>');
    rows.push(contextRow('open-link', 'external', t('context.openLink')));
    rows.push(contextRow('copy-link', 'copy', t('context.copyLink')));
  }

  if (p.mouse && !p.linkURL && !p.srcURL && !p.selectionText && !p.isEditable) {
    rows.push(contextRow('back', 'back', t('nav.back')));
    rows.push(contextRow('forward', 'forward', t('nav.forward')));
    rows.push(contextRow('reload', 'refresh', t('menu.reload')));
    rows.push('<div class="menu-sep"></div>');
    rows.push(contextRow('find', 'find', t('menu.find')));
  }

  els.ctxList.innerHTML = rows.join('');
}

async function handleContextAction(action) {
  const request = api.invoke('context:action', { action }).catch(() => {});
  await closeOverlay();
  await request;
}

/* ----------------------------------------------------------- file picker */

async function openFilePicker(payload = {}) {
  if (!payload.id) return;
  const picker = {
    id: payload.id,
    multiple: !!payload.multiple,
    directory: !!payload.directory,
    accept: payload.accept || '',
    path: '',
    parent: '',
    places: [],
    entries: [],
    selected: new Set(),
    truncated: false
  };
  state.filePicker = picker;
  const title = picker.directory
    ? t('files.titleFolder')
    : picker.multiple
      ? t('files.titleMultiple')
      : t('files.title');
  await openOverlay('files', async () => {
    if (state.filePicker !== picker) return;
    els.filesTitle.textContent = title;
    els.filesPath.textContent = '';
    els.filesPlaces.hidden = true;
    els.filesPlaces.innerHTML = '';
    els.filesFooter.hidden = true;
    els.filesContent.scrollTop = 0;
    els.filesContent.innerHTML = `<div class="empty-state"><div class="empty-title">${esc(t('files.loading'))}</div></div>`;
    await loadFilesDir('');
  });
}

async function loadFilesDir(target) {
  const picker = state.filePicker;
  if (!picker) return;
  let data = null;
  try {
    data = await api.invoke('files:list', { id: picker.id, path: target || '' });
  } catch {
    data = null;
  }
  if (state.filePicker !== picker) return;
  if (!data) {
    state.filePicker = null;
    closeOverlay();
    return;
  }
  picker.path = data.path;
  picker.parent = data.parent;
  picker.places = data.places || [];
  picker.entries = data.entries || [];
  picker.truncated = !!data.truncated;
  picker.selected = new Set();
  renderFilesSheet();
}

function renderFilesSheet() {
  const picker = state.filePicker;
  if (!picker) return;
  els.filesTitle.textContent = picker.directory
    ? t('files.titleFolder')
    : picker.multiple
      ? t('files.titleMultiple')
      : t('files.title');
  els.filesPath.textContent = prettyPath(picker.path, picker.places);

  let activePlace = null;
  for (const place of picker.places) {
    if (picker.path === place.path || picker.path.startsWith(`${place.path}/`)) {
      if (!activePlace || place.path.length > activePlace.path.length) activePlace = place;
    }
  }
  els.filesPlaces.hidden = !picker.places.length;
  els.filesPlaces.innerHTML = picker.places
    .map(
      (place) => `
      <button class="files-place ${activePlace && activePlace.id === place.id ? 'active' : ''}" type="button" data-path="${esc(place.path)}">
        ${esc(t(`files.place.${place.id}`))}
      </button>`
    )
    .join('');

  if (!picker.entries.length) {
    const top = els.filesContent.scrollTop;
    els.filesContent.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon('folder')}</div>
        <div class="empty-title">${esc(t('files.empty'))}</div>
        <div class="empty-text">${esc(t('files.emptyHint'))}</div>
      </div>`;
    els.filesContent.scrollTop = top;
  } else {
    els.filesContent.innerHTML =
      picker.entries
        .map((entry, index) => {
          const selected = !entry.dir && picker.selected.has(entry.path);
          const trail = entry.dir
            ? `<span class="file-trail">${icon('chevronRight')}</span>`
            : picker.multiple
              ? `<span class="file-check ${selected ? 'on' : ''}">${selected ? icon('check') : ''}</span>`
              : '';
          return `
        <button class="list-row file-row ${entry.dir ? 'is-dir' : ''} ${!entry.dir && !entry.ok ? 'not-accepted' : ''} ${selected ? 'selected' : ''}" type="button" data-index="${index}">
          <span class="file-icon file-icon-${esc(entry.kind)}">${icon(fileIconName(entry))}</span>
          <span class="list-text">
            <span class="list-title">${esc(entry.name)}</span>
            <span class="list-sub">${entry.dir ? esc(t('files.folder')) : esc(formatBytes(entry.size))}</span>
          </span>
          ${trail}
        </button>`;
        })
        .join('') +
      (picker.truncated
        ? `<div class="files-note">${esc(t('files.truncated'))}</div>`
        : '');
  }
  els.filesContent.scrollTop = 0;
  updateFilesFooter();
}

function updateFilesFooter() {
  const picker = state.filePicker;
  if (!picker) return;
  if (picker.directory) {
    els.filesFooter.hidden = false;
    els.filesPick.disabled = false;
    els.filesPick.textContent = t('files.selectFolder');
    return;
  }
  if (picker.multiple) {
    const count = picker.selected.size;
    els.filesFooter.hidden = false;
    els.filesPick.disabled = !count;
    els.filesPick.textContent = count ? t('files.openCount', { count }) : t('files.open');
    return;
  }
  els.filesFooter.hidden = true;
}

function handleFilesClick(event) {
  const row = event.target.closest('.file-row');
  const picker = state.filePicker;
  if (!row || !picker) return;
  const entry = picker.entries[Number(row.dataset.index)];
  if (!entry) return;
  if (entry.dir) {
    loadFilesDir(entry.path);
    return;
  }
  if (picker.directory) return;
  if (!picker.multiple) {
    pickFilesFromSheet([entry.path]);
    return;
  }
  const nowSelected = !picker.selected.has(entry.path);
  if (nowSelected) picker.selected.add(entry.path);
  else picker.selected.delete(entry.path);
  row.classList.toggle('selected', nowSelected);
  const check = row.querySelector('.file-check');
  if (check) {
    check.classList.toggle('on', nowSelected);
    check.innerHTML = nowSelected ? icon('check') : '';
  }
  updateFilesFooter();
}

async function pickFilesFromSheet(explicitPaths) {
  const picker = state.filePicker;
  if (!picker) return;
  let paths = explicitPaths;
  if (!paths) {
    if (picker.directory) paths = [picker.path];
    else if (picker.multiple) {
      paths = picker.entries
        .filter((entry) => !entry.dir && picker.selected.has(entry.path))
        .map((entry) => entry.path);
    } else return;
  }
  if (!paths.length) return;
  els.filesPick.disabled = true;
  let result = null;
  try {
    result = await api.invoke('files:pick', { id: picker.id, paths });
  } catch {
    result = null;
  }
  if (state.filePicker !== picker) return;
  if (result && result.ok) {
    state.filePicker = null;
    await closeOverlay();
    return;
  }
  if (result && (result.error === 'gone' || result.error === 'denied' || result.error === 'empty')) {
    state.filePicker = null;
    closeOverlay();
    return;
  }
  // "too large" / "unreadable": main already sent a toast, keep the sheet open.
  els.filesPick.disabled = false;
  updateFilesFooter();
}

/* ------------------------------------------------------------------ find */

function openFind() {
  if (state.findOpen) {
    els.findInput.focus();
    return;
  }
  if (state.overlay) closeOverlay();
  state.findOpen = true;
  els.findbar.hidden = false;
  els.findCount.textContent = '0/0';
  measure();
  els.findInput.focus();
}

function closeFind() {
  if (!state.findOpen) return;
  state.findOpen = false;
  els.findbar.hidden = true;
  els.findInput.value = '';
  els.findCount.textContent = '';
  api.invoke('tab:action', { action: 'find-stop' });
  measure();
}

function runFind(forward) {
  const text = els.findInput.value.trim();
  if (!text) {
    api.invoke('tab:action', { action: 'find-stop' });
    els.findCount.textContent = '';
    return;
  }
  api.invoke('tab:action', { action: 'find', text, forward });
}

/* ------------------------------------------------------------------ toast */

function showToast(text) {
  if (!text) return;
  els.toast.textContent = text;
  els.toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2600);
}

document.addEventListener('DOMContentLoaded', init);
