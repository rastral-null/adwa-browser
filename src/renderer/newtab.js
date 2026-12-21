'use strict';

const api = window.adwa;
const i18n = window.AdwaI18n;
const t = (key, params) => i18n.t(key, params);

const els = {
  greeting: document.getElementById('greeting'),
  clock: document.getElementById('clock'),
  date: document.getElementById('date'),
  searchBox: document.getElementById('searchBox'),
  input: document.getElementById('q'),
  go: document.getElementById('go'),
  engineFoot: document.getElementById('engineFoot'),
  quickSection: document.getElementById('quickSection'),
  quickGrid: document.getElementById('quickGrid'),
  recentSection: document.getElementById('recentSection'),
  recentList: document.getElementById('recentList'),
  emptyHint: document.getElementById('emptyHint'),
  emptyIcon: document.getElementById('emptyIcon')
};

let data = null;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function colorClass(host) {
  let hash = 0;
  for (let i = 0; i < host.length; i += 1) hash = (hash * 31 + host.charCodeAt(i)) >>> 0;
  return `tile-${hash % 6}`;
}

function setClock() {
  const now = new Date();
  els.clock.textContent = now.toLocaleTimeString(i18n.bcp47, {
    hour: '2-digit',
    minute: '2-digit'
  });
  if (els.date) {
    els.date.textContent = now.toLocaleDateString(i18n.bcp47, {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  }
}

function applyWallpaper(next = {}) {
  const root = document.documentElement;
  const wp = next.wallpaper || 'none';
  if (wp === 'custom') {
    if (next.wallpaperImage) {
      root.style.setProperty('--wallpaper-image', `url("${next.wallpaperImage}")`);
    }
    // A missing photo (for example after the data folder was cleared) falls
    // back to the plain start page instead of an empty dark canvas.
    root.dataset.wallpaper = root.style.getPropertyValue('--wallpaper-image') ? 'custom' : 'none';
    return;
  }
  root.dataset.wallpaper = wp;
  root.style.removeProperty('--wallpaper-image');
}

function readyForSearch() {
  els.go.classList.toggle('ready', !!els.input.value.trim());
}

function submit() {
  const value = els.input.value.trim();
  if (!value) return;
  els.input.blur();
  api.search(value);
}

function renderQuick(items) {
  if (!items.length) {
    els.quickSection.hidden = true;
    return;
  }
  els.quickSection.hidden = false;
  els.quickGrid.innerHTML = items
    .map((item, index) => {
      const host = hostOf(item.url) || item.host || '';
      const letter = esc((item.title || host || '?').trim().charAt(0).toUpperCase() || '?');
      const label = esc(item.title || host || prettyHost(host));
      const img = item.favicon
        ? `<img src="${esc(item.favicon)}" alt="" data-fallback />`
        : '';
      return `
        <button class="quick" type="button" data-quick="${index}">
          <span class="quick-tile ${colorClass(host)} ${img ? 'has-img' : ''}">${img}<span class="quick-letter">${letter}</span></span>
          <span class="quick-label">${label}</span>
        </button>`;
    })
    .join('');
  els.quickGrid.querySelectorAll('[data-quick]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items[Number(button.dataset.quick)];
      if (item) api.open(item.url);
    });
  });
  wireImages(els.quickGrid);
}

function prettyHost(host) {
  return host || t('newtab.site');
}

function renderRecent(items) {
  if (!items.length) {
    els.recentSection.hidden = true;
    return;
  }
  els.recentSection.hidden = false;
  els.recentList.innerHTML = items
    .map((item, index) => {
      const host = hostOf(item.url);
      const letter = esc((item.title || host || '?').trim().charAt(0).toUpperCase() || '?');
      const img = item.favicon
        ? `<img src="${esc(item.favicon)}" alt="" data-fallback />`
        : '';
      return `
        <button class="recent" type="button" data-recent="${index}">
          <span class="recent-icon ${img ? 'has-img' : ''}">${img}<span class="recent-letter">${letter}</span></span>
          <span class="recent-text">
            <span class="recent-title">${esc(item.title || prettyHost(host))}</span>
            <span class="recent-host">${esc(host || item.url)}</span>
          </span>
          <span class="recent-go">${window.icon('chevronRight')}</span>
        </button>`;
    })
    .join('');
  els.recentList.querySelectorAll('[data-recent]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = items[Number(button.dataset.recent)];
      if (item) api.open(item.url);
    });
  });
  wireImages(els.recentList);
}

function wireImages(root) {
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    const hide = () => {
      img.style.display = 'none';
      const tile = img.closest('.quick-tile, .recent-icon');
      if (tile) tile.classList.remove('has-img');
    };
    img.addEventListener('error', hide);
    if (img.complete && img.naturalWidth === 0) hide();
  });
}

async function load() {
  setClock();
  els.emptyIcon.innerHTML = window.icon('search');
  els.input.addEventListener('input', readyForSearch);
  els.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  els.go.addEventListener('click', submit);
  document.getElementById('searchIcon').innerHTML = window.icon('search');
  els.go.innerHTML = window.icon('forward');

  try {
    data = await api.getData();
  } catch {
    data = null;
  }
  // Translate the static markup even when the page data failed to load,
  // otherwise the start page keeps its English defaults. The engine name is
  // part of the hint template, so it has to be filled in first: apply() would
  // otherwise write the raw `{engine}` placeholder into the page.
  if (data && data.searchEngine) {
    document.documentElement.dataset.engine = data.searchEngine;
  }
  i18n.apply();
  if (!data) return;

  // Follow the accent and OLED choices from Settings on the start page too.
  document.documentElement.dataset.accent = data.accent || 'blue';
  document.documentElement.classList.toggle('oled', data.theme === 'oled');
  applyWallpaper(data);
  setClock();

  if (data.greeting) els.greeting.textContent = data.greeting;
  els.engineFoot.textContent = 'Chromium';

  const topSites = (data.topSites || []).slice();
  const recent = data.recent || [];

  // Start from destinations the user saved if there is little navigation history.
  if (topSites.length < 4 && Array.isArray(data.bookmarks)) {
    const seen = new Set(topSites.map((item) => item.url));
    for (const bookmark of data.bookmarks) {
      if (topSites.length >= 8) break;
      if (!bookmark || !bookmark.url || seen.has(bookmark.url)) continue;
      seen.add(bookmark.url);
      topSites.push({ url: bookmark.url, title: bookmark.title, favicon: bookmark.favicon });
    }
  }

  renderQuick(topSites);
  renderRecent(recent);
  els.emptyHint.hidden = topSites.length > 0 || recent.length > 0;

  if (typeof api.onSettings === 'function') {
    api.onSettings((next) => {
      if (next.accent) document.documentElement.dataset.accent = next.accent;
      if (next.theme) document.documentElement.classList.toggle('oled', next.theme === 'oled');
      applyWallpaper(next);
    });
  }
}

setInterval(setClock, 30000);
document.addEventListener('DOMContentLoaded', load);
