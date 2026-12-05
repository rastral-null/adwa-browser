'use strict';

const api = window.adwa;

const ENGINES = {
  duckduckgo: 'DuckDuckGo',
  google: 'Google',
  yandex: 'Яндекс',
  bing: 'Bing',
  startpage: 'Startpage'
};

const state = {
  tabs: [],
  activeId: null,
  settings: {},
  downloads: [],
  adblock: 'loading',
  info: null,
  overlay: null,
  listKind: null,
  findOpen: false,
  thumbs: {},
  suggestions: [],
  selectedSuggestion: -1,
  bookmarks: [],
  bookmarkedActive: false,
  backdrop: '',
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

function plural(n, one, few, many) {
  const value = Math.abs(n) % 100;
  const last = value % 10;
  if (value > 10 && value < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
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
    return u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname) + u.search;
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

function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Сегодня, ${time}`;
  if (isYesterday) return `Вчера, ${time}`;
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function formatBytes(bytes) {
  if (!bytes) return '';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

function setMetaTheme() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', dark ? '#1e1e1e' : '#fafafa');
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
  els.toast = $('#toast');
}

function bindStatic() {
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

  els.menuList.addEventListener('click', (event) => {
    const item = event.target.closest('[data-action]');
    if (!item) return;
    handleMenuAction(item.dataset.action);
  });

  els.listBack.addEventListener('click', () => openMenu());
  els.listAction.addEventListener('click', () => handleListAction());
  els.listSearch.addEventListener('input', () => renderList());
  els.listContent.addEventListener('click', (event) => handleListClick(event));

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
    }
  });
  els.settingsContent.addEventListener('change', (event) => {
    const select = event.target.closest('[data-key]');
    if (select && select.tagName === 'SELECT') {
      api.invoke('settings:set', { key: select.dataset.key, value: select.value });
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
    renderChrome();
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
      applySettings();
      renderChrome();
      measure();
    }
  } catch (err) {
    console.error('init failed', err);
  }
}

function applySettings() {
  renderChrome();
  setMetaTheme();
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
    els.omniTitle.textContent = 'Поиск или адрес';
    els.omniTitle.classList.add('placeholder');
  } else if (tab.isReader) {
    els.omniTitle.textContent = hostOf(tab.originalUrl || tab.url) || 'Режим чтения';
    els.omniTitle.classList.remove('placeholder');
  } else {
    els.omniTitle.textContent = tab.displayUrl || tab.title || 'Страница';
    els.omniTitle.classList.remove('placeholder');
  }

  els.reloadBtn.innerHTML = tab && tab.loading ? icon('stop') : icon('reload');
  els.reloadBtn.setAttribute('aria-label', tab && tab.loading ? 'Остановить' : 'Обновить');

  if (tab && tab.media) {
    els.omniBadge.hidden = false;
    els.omniBadge.textContent = '♪';
  } else {
    els.omniBadge.hidden = true;
  }
}

function statusInset() {
  const top = els.topbar.getBoundingClientRect().top;
  return top > 0 ? top : 0;
}

function measure() {
  if (state.measureRaf) return;
  state.measureRaf = requestAnimationFrame(() => {
    state.measureRaf = null;
    const topbarHeight = els.topbar.getBoundingClientRect().height;
    els.findbar.style.top = `${topbarHeight}px`;
    let top = topbarHeight;
    if (state.findOpen && !els.findbar.hidden) {
      top += els.findbar.getBoundingClientRect().height;
    }
    const bottom = window.innerHeight - els.bottombar.getBoundingClientRect().top;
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
    await api.invoke('ui:overlay', true);
  }
  state.overlay = kind;
  await showOverlayUi();
  hideSheets();
  const sheet = {
    omni: els.omniSheet,
    tabs: els.tabsSheet,
    menu: els.menuSheet,
    list: els.listSheet,
    settings: els.settingsSheet
  }[kind];
  if (sheet) sheet.hidden = false;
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
}

function hideOverlayUi() {
  state.overlay = null;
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
  await api.invoke('ui:overlay', false);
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
  return ENGINES[state.settings.searchEngine] || ENGINES.duckduckgo;
}

async function openOmni() {
  if (state.overlay === 'omni') return;
  if (state.findOpen) closeFind();
  const tab = activeTab();
  await openOverlay('omni');
  els.engineChip.innerHTML = `${icon('search')}<span>${esc(engineName())}</span>`;
  const value = tab && isHttpUrl(tab.url) ? tab.url : '';
  els.omniInput.value = value;
  updateOmniClear();
  loadSuggestions('');
  // Focus synchronously: a delayed focus races with the window regaining
  // keyboard focus and leaves the field empty. The OSK follows the focus.
  els.omniInput.focus();
  if (value) els.omniInput.select();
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
        <div class="empty-title">${query ? 'Ничего не найдено' : 'Введите запрос или адрес'}</div>
        <div class="empty-text">${query ? 'Проверьте написание или нажмите Enter' : 'Например, gnome.org или «погода»'}</div>
      </div>`;
    return;
  }
  const rows = [];
  els.suggestions.innerHTML =
    (!query ? '<div class="section-label">Недавние</div>' : '') +
    items
      .map((item, index) => {
        const iconName =
          item.type === 'url' ? 'globe' : item.type === 'search' ? 'search' : 'history';
        const iconClass = item.type === 'url' ? 'url' : item.type === 'search' ? 'search' : '';
        const sub =
          item.type === 'history' || item.type === 'url' ? prettyUrl(item.url) || item.url : 'Поиск в интернете';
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
    renderTabsGrid();
    try {
      const thumbs = await api.invoke('tab:thumbnails');
      state.thumbs = { ...state.thumbs, ...(thumbs || {}) };
      renderTabsGrid();
    } catch {
      /* ignore */
    }
  });
}

function renderTabsGrid() {
  const tab = activeTab();
  if (tab) state.backdrop = state.thumbs[tab.id] || state.backdrop;
  els.tabsMeta.textContent = `${state.tabs.length} ${plural(state.tabs.length, 'вкладка', 'вкладки', 'вкладок')}`;
  if (!state.tabs.length) {
    els.tabsGrid.innerHTML = '';
    return;
  }
  els.tabsGrid.innerHTML = state.tabs
    .map((t, index) => {
      const thumb = state.thumbs[t.id];
      const letter = esc((t.host || t.title || 'A').trim().charAt(0).toUpperCase() || 'A');
      return `
      <button class="tab-card ${t.id === state.activeId ? 'active' : ''} ${t.private ? 'private' : ''}" type="button" data-tab-id="${t.id}" style="animation-delay: ${Math.min(index, 8) * 34}ms">
        <span class="tab-frame">
          ${thumb ? `<img class="tab-thumb" src="${thumb}" alt="" />` : `<span class="tab-fallback">${t.private ? icon('mask', 'fallback-mask') : letter}</span>`}
          ${t.private ? `<span class="tab-private-badge">${icon('mask')}Приватная</span>` : ''}
          <span class="tab-top">
            ${t.id === state.activeId ? `<span class="tab-check" aria-label="Текущая вкладка">${icon('check')}</span>` : ''}
            <span class="tab-close" data-close-tab="${t.id}" role="button" aria-label="Закрыть вкладку">${icon('close')}</span>
          </span>
        </span>
        <span class="tab-card-bar">
          <span class="tab-card-text">
            <span class="tab-card-title">${esc(t.title)}</span>
            <span class="tab-card-host">${esc(t.host || t.displayUrl || '')}</span>
          </span>
        </span>
      </button>`;
    })
    .join('');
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

  els.menuTitle.textContent = tab ? tab.title || 'Новая вкладка' : 'Новая вкладка';
  els.menuHost.textContent = tab
    ? tab.private
      ? 'Приватная вкладка'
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

  rows.push(menuItem('new-tab', 'plus', 'Новая вкладка'));
  rows.push(menuItem('new-private', 'private', 'Приватная вкладка'));
  rows.push('<div class="menu-sep"></div>');

  if (tab && isHttpUrl(tab.url)) {
    rows.push(
      menuItem(
        'bookmark',
        bookmarked ? 'bookmark-filled' : 'bookmark',
        bookmarked ? 'Удалить из закладок' : 'Добавить в закладки'
      )
    );
  }
  rows.push(menuItem('history', 'history', 'История'));
  rows.push(menuItem('bookmarks', 'bookmark', 'Закладки'));
  rows.push(
    menuItem('downloads', 'download', 'Загрузки', {
      hint: activeDownloads ? String(activeDownloads) : ''
    })
  );
  rows.push('<div class="menu-sep"></div>');

  if (tab && !tab.isNewTab) {
    rows.push(menuItem('find', 'find', 'Найти на странице'));
    rows.push(
      menuItem('desktop', 'desktop', tab.desktop ? 'Мобильная версия' : 'Версия для ПК')
    );
    if (isHttpUrl(tab.url)) rows.push(menuItem('reader', 'book', 'Режим чтения'));
    rows.push(menuItem('reload', 'refresh', 'Обновить страницу'));
    rows.push('<div class="menu-sep"></div>');
  }

  rows.push(menuItem('settings', 'settings', 'Настройки'));
  rows.push(menuItem('about', 'info', 'О браузере'));

  if (state.tabs.length > 1) {
    rows.push('<div class="menu-sep"></div>');
    rows.push(menuItem('close-tab', 'trash', 'Закрыть вкладку', { destructive: true }));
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
      showToast(added ? 'Добавлено в закладки' : 'Удалено из закладок');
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
      showToast('Готовим режим чтения…');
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
    els.listTitle.textContent =
      kind === 'history' ? 'История' : kind === 'bookmarks' ? 'Закладки' : 'Загрузки';
    els.listAction.hidden = kind !== 'history';
    els.listAction.textContent = 'Очистить';
    els.listSearchWrap.hidden = kind === 'downloads';
    els.listSearch.value = '';
    els.listSearch.placeholder = kind === 'history' ? 'Поиск в истории' : 'Поиск в закладках';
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
    const title = kind === 'history' ? 'История пуста' : 'Закладок пока нет';
    const text =
      kind === 'history'
        ? 'Посещённые страницы появятся здесь'
        : 'Добавляйте страницы через меню браузера';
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
            ? `<span class="list-action danger" data-remove-bookmark="${esc(item.url)}" role="button" aria-label="Удалить закладку">${icon('trash')}</span>`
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
        <div class="empty-title">Нет загрузок</div>
        <div class="empty-text">Файлы, скачанные из браузера, появятся здесь</div>
      </div>`;
    return;
  }

  els.listContent.innerHTML = items
    .map((item) => {
      const running = item.state === 'progressing';
      const done = item.state === 'completed';
      const size = item.totalBytes
        ? `${formatBytes(item.receivedBytes)} из ${formatBytes(item.totalBytes)}`
        : formatBytes(item.receivedBytes);
      const status = running
        ? `Загрузка · ${Math.round((item.progress || 0) * 100)}%`
        : done
          ? `Готово · ${formatBytes(item.totalBytes || item.receivedBytes)}`
          : item.state === 'cancelled'
            ? 'Отменено'
            : 'Ошибка загрузки';
      const action = running
        ? `<span class="list-action danger" data-download-id="${item.id}" data-download-action="cancel" role="button" aria-label="Отменить">${icon('close')}</span>`
        : done
          ? `<span class="list-action" data-download-id="${item.id}" data-download-action="open" role="button" aria-label="Открыть">${icon('external')}</span>`
          : `<span class="list-action" data-download-id="${item.id}" data-download-action="clear" role="button" aria-label="Удалить">${icon('trash')}</span>`;
      return `
      <div class="list-row" data-download-id="${item.id}">
        <span class="list-favicon">${icon(done ? 'archive' : 'download')}</span>
        <span class="list-text">
          <span class="list-title">${esc(item.filename)}</span>
          <span class="list-sub">${esc(status)} · ${esc(size)}</span>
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
    showToast('История очищена');
  }
}

/* ------------------------------------------------------------------ settings */

async function openSettings(scrollAbout = false) {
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

function renderSettings() {
  const s = state.settings || {};
  const adblockSub =
    state.adblock === 'error'
      ? 'Не удалось загрузить фильтры'
      : state.adblock === 'loading'
        ? 'Загружаем списки фильтров…'
        : 'Блокировать рекламу и трекеры';
  const theme = s.theme || 'auto';

  const engineOptions = Object.entries(ENGINES)
    .map(
      ([key, name]) =>
        `<option value="${key}" ${key === s.searchEngine ? 'selected' : ''}>${esc(name)}</option>`
    )
    .join('');

  els.settingsContent.innerHTML = `
    <div class="settings-group-label">Поиск</div>
    <div class="settings-group">
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">Поисковая система</div>
          <div class="settings-row-sub">Используется для запросов из адресной строки</div>
        </div>
        <select class="settings-select" data-key="searchEngine">${engineOptions}</select>
      </div>
    </div>

    <div class="settings-group-label">Приватность</div>
    <div class="settings-group">
      ${toggleRow('adblock', 'Блокировка рекламы', adblockSub, !!s.adblock)}
      ${toggleRow('suggestions', 'Подсказки поиска', 'Запросы в интернете при наборе', !!s.suggestions)}
      ${toggleRow('historyEnabled', 'История посещений', 'Сохранять просмотренные страницы', !!s.historyEnabled)}
    </div>

    <div class="settings-group-label">Оформление</div>
    <div class="settings-group">
      <div class="settings-row">
        <div class="settings-row-text">
          <div class="settings-row-title">Тема</div>
          <div class="settings-row-sub">Следовать системе или выбрать вручную</div>
        </div>
        <div class="segmented">
          <button type="button" data-theme-value="auto" class="${theme === 'auto' ? 'selected' : ''}" aria-label="Как в системе">${icon('auto')}</button>
          <button type="button" data-theme-value="light" class="${theme === 'light' ? 'selected' : ''}" aria-label="Светлая">${icon('sun')}</button>
          <button type="button" data-theme-value="dark" class="${theme === 'dark' ? 'selected' : ''}" aria-label="Тёмная">${icon('moon')}</button>
        </div>
      </div>
    </div>

    <div class="settings-group-label">Поведение</div>
    <div class="settings-group">
      ${toggleRow('mobileSite', 'Мобильные сайты', 'Открывать мобильные версии страниц', s.mobileSite !== false)}
      ${toggleRow('restoreTabs', 'Восстанавливать вкладки', 'Открывать прошлую сессию при запуске', s.restoreTabs !== false)}
    </div>

    <div class="settings-group-label">О браузере</div>
    <div class="about-card">
      <div class="about-logo">A</div>
      <div>
        <div class="about-name">Adwa ${esc(state.info?.version || '')}</div>
        <div class="about-meta">
          Chromium ${esc(state.info?.chrome || api.versions.chrome)} · Electron ${esc(state.info?.electron || api.versions.electron)}<br />
          ${esc(state.info?.arch || '')} · для Adwaita и GNOME Mobile
        </div>
      </div>
    </div>
    <div class="about-note">
      Adwa использует открытый движок Chromium и нарисован под мобильный Linux:
      жесты от краёв экрана, крупные элементы, поддержка Phosh и тёмной темы.
    </div>
  `;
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
