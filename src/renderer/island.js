'use strict';

const api = window.adwa;

const LABELS = {
  en: { back: 'Back', forward: 'Forward', tabs: 'Tabs', menu: 'Menu', controls: 'Browser controls' },
  ru: { back: 'Назад', forward: 'Вперёд', tabs: 'Вкладки', menu: 'Меню', controls: 'Управление браузером' }
};

const els = {
  island: document.getElementById('island'),
  back: document.getElementById('backBtn'),
  backIcon: document.getElementById('backIcon'),
  forward: document.getElementById('forwardBtn'),
  forwardIcon: document.getElementById('forwardIcon'),
  tabs: document.getElementById('tabsBtn'),
  tabsIcon: document.getElementById('tabsIcon'),
  count: document.getElementById('tabCount'),
  menu: document.getElementById('menuBtn'),
  menuIcon: document.getElementById('menuIcon')
};

let locale = 'en';
let state = { count: 0, canGoBack: false, canGoForward: false, overlay: false };

function applyLabels() {
  const l = LABELS[locale] || LABELS.en;
  els.island.setAttribute('aria-label', l.controls);
  els.back.setAttribute('aria-label', l.back);
  els.forward.setAttribute('aria-label', l.forward);
  els.tabs.setAttribute('aria-label', l.tabs);
  els.menu.setAttribute('aria-label', l.menu);
}

function applySettings(next = {}) {
  locale = next.locale === 'ru' ? 'ru' : 'en';
  document.documentElement.dataset.accent = next.accent || 'blue';
  document.documentElement.classList.toggle('oled', next.theme === 'oled');
  applyLabels();
}

function applyState(next = {}) {
  state = { ...state, ...next };
  els.back.disabled = !state.canGoBack;
  els.forward.disabled = !state.canGoForward;
  els.tabs.classList.toggle('active', state.overlay === 'tabs');
  els.menu.classList.toggle('active', !!state.overlay && state.overlay !== 'tabs');
  const showCount = state.count > 1;
  els.count.textContent = showCount ? String(state.count) : '';
  els.count.hidden = !showCount;
}

function bind() {
  els.backIcon.innerHTML = window.icon('back');
  els.forwardIcon.innerHTML = window.icon('forward');
  els.tabsIcon.innerHTML = window.icon('tabs');
  els.menuIcon.innerHTML = window.icon('menu');

  els.back.addEventListener('click', () => api.invoke('tab:action', { action: 'back' }));
  els.forward.addEventListener('click', () => api.invoke('tab:action', { action: 'forward' }));
  els.tabs.addEventListener('click', () => api.invoke('island:overlay', { kind: 'tabs' }));
  els.menu.addEventListener('click', () => api.invoke('island:overlay', { kind: 'menu' }));

  api.on('island:state', applyState);
  api.on('island:settings', applySettings);
}

async function init() {
  bind();
  try {
    const data = await api.invoke('island:ready');
    if (data) {
      applySettings(data.settings || {});
      applyState(data.state || {});
    }
  } catch {
    /* keep defaults */
  }
}

document.addEventListener('DOMContentLoaded', init);
