'use strict';

const api = window.adwa;
const i18n = window.AdwaI18n;
const t = (key, params) => i18n.t(key, params);
const params = new URLSearchParams(location.search);
const errorId = params.get('id');

const els = {
  artIcon: document.getElementById('artIcon'),
  description: document.getElementById('description'),
  urlBox: document.getElementById('urlBox'),
  urlValue: document.getElementById('urlValue'),
  retry: document.getElementById('retry'),
  home: document.getElementById('home'),
  code: document.getElementById('code')
};

const CODES = ['-105', '-106', '-102', '-118', '-7', '-109', '-21', '-324'];

let info = null;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function describe(info) {
  const generic = t('error.generic');
  if (!info) return generic;
  if (CODES.includes(String(info.code))) return t(`error.${info.code}`);
  const text = String(info.description || '');
  if (/DNS|NAME_NOT_RESOLVED/i.test(text)) return t('error.-105');
  if (/INTERNET_DISCONNECTED/i.test(text)) return t('error.-106');
  if (/CONNECTION_REFUSED/i.test(text)) return t('error.-102');
  if (/TIMED_OUT/i.test(text)) return t('error.-118');
  if (/CERT/i.test(text)) return t('error.cert');
  return generic;
}

function render() {
  i18n.apply();
  els.artIcon.innerHTML = window.icon('globe');
  els.description.textContent = describe(info);
  if (info && info.url) {
    els.urlBox.hidden = false;
    els.urlValue.textContent = info.url;
  }
  if (info) {
    const parts = [];
    if (info.description) parts.push(info.description);
    if (info.code) parts.push(String(info.code));
    els.code.textContent = parts.join(' · ');
  }
}

async function init() {
  try {
    info = await api.getError(errorId);
  } catch {
    info = null;
  }
  render();

  els.retry.addEventListener('click', () => {
    if (info && info.url) api.retry(info.url);
  });
  els.home.addEventListener('click', () => api.home());
}

document.addEventListener('DOMContentLoaded', () => {
  // Reveal only once the stylesheet is applied (see error.css). `styleSheets`
  // lists the <link> as soon as it is parsed, before it has loaded, so ask the
  // sheet itself whether it carries rules.
  const reveal = () => document.documentElement.classList.add('ready');
  const sheet = document.querySelector('link[rel="stylesheet"]');
  if (sheet && sheet.sheet && sheet.sheet.cssRules.length) reveal();
  else window.addEventListener('load', reveal, { once: true });
  init();
});
