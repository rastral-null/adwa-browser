'use strict';

const SEARCH_ENGINES = {
  duckduckgo: {
    name: 'DuckDuckGo',
    url: 'https://duckduckgo.com/?q=%s',
    suggest: 'https://duckduckgo.com/ac/?type=list&q=%s'
  },
  google: {
    name: 'Google',
    url: 'https://www.google.com/search?q=%s',
    suggest: null
  },
  yandex: {
    name: 'Yandex',
    url: 'https://yandex.ru/search/?text=%s',
    suggest: null
  },
  bing: {
    name: 'Bing',
    url: 'https://www.bing.com/search?q=%s',
    suggest: null
  },
  startpage: {
    name: 'Startpage',
    url: 'https://www.startpage.com/sp/search?query=%s',
    suggest: null
  }
};

const CHROMIUM_MAJOR = process.versions.chrome.split('.')[0];

const MOBILE_UA =
  `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) ` +
  `Chrome/${CHROMIUM_MAJOR}.0.0.0 Mobile Safari/537.36`;

const DESKTOP_UA =
  `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ` +
  `Chrome/${CHROMIUM_MAJOR}.0.0.0 Safari/537.36`;

function isProbablyUrl(input) {
  const value = input.trim();
  if (!value) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return true;
  if (/^(about|data|file|mailto|tel):/i.test(value)) return true;

  // localhost:3000, 192.168.1.1, 10.0.0.1:8080, [::1]:8080
  if (/^(localhost|\[[0-9a-f:]+\])(:\d+)?(\/.*)?$/i.test(value)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(value)) return true;

  // A domain needs a dot and no spaces: example.com, sub.example.co.uk/path
  if (!/\s/.test(value) && /^[^\s/]+\.[^\s/]{2,}/.test(value)) return true;
  return false;
}

function normalizeInput(input, engine = 'duckduckgo') {
  const value = String(input || '').trim();
  if (!value) return null;
  if (isProbablyUrl(value)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
    return 'https://' + value;
  }
  return searchUrl(value, engine);
}

function searchUrl(query, engine = 'duckduckgo') {
  const selected = SEARCH_ENGINES[engine] || SEARCH_ENGINES.duckduckgo;
  return selected.url.replace('%s', encodeURIComponent(query));
}

function prettyUrl(url, { t = (key) => key } = {}) {
  if (!url) return '';
  if (url.startsWith('file://')) {
    if (url.includes('/newtab.html')) return '';
    if (url.includes('/reader.html')) return t('reader.title');
    if (url.includes('/error.html')) return t('error.title');
    return t('page.local');
  }
  try {
    const u = new URL(url);
    if (u.protocol === 'about:') return u.href;
    let host = u.hostname.replace(/^www\./, '');
    const path = u.pathname === '/' ? '' : u.pathname;
    return host + path + u.search;
  } catch {
    return url;
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function isHttp(url) {
  return /^https?:\/\//i.test(url || '');
}

function formatBytes(bytes, units = ['B', 'KB', 'MB', 'GB'], zero = '0 B') {
  if (!Number.isFinite(bytes) || bytes <= 0) return zero;
  units = units && units.length === 4 ? units : ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

function throttle(fn, wait = 60) {
  let last = 0;
  let timer = null;
  let lastArgs = null;
  return (...args) => {
    lastArgs = args;
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      last = now;
      fn(...lastArgs);
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        last = Date.now();
        fn(...lastArgs);
      }, remaining);
    }
  };
}

module.exports = {
  SEARCH_ENGINES,
  MOBILE_UA,
  DESKTOP_UA,
  isProbablyUrl,
  normalizeInput,
  searchUrl,
  prettyUrl,
  hostOf,
  isHttp,
  formatBytes,
  throttle
};
