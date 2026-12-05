'use strict';

const api = window.adwa;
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

const MESSAGES = {
  '-105': 'Не удалось найти сайт. Проверьте адрес — возможно, в нём опечатка.',
  '-106': 'Нет подключения к интернету. Проверьте Wi-Fi или мобильную сеть.',
  '-102': 'Сайт отклонил подключение. Возможно, он временно недоступен.',
  '-118': 'Превышено время ожидания. Сайт слишком долго не отвечает.',
  '-7': 'Не удалось установить соединение с сайтом.',
  '-109': 'Не удалось найти адрес сервера.',
  '-21': 'Соединение было неожиданно закрыто.',
  '-324': 'Сайт вернул пустой ответ.'
};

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
  if (!info) return 'Проверьте адрес и подключение к интернету.';
  if (MESSAGES[String(info.code)]) return MESSAGES[String(info.code)];
  const text = String(info.description || '');
  if (/DNS|NAME_NOT_RESOLVED/i.test(text)) return MESSAGES['-105'];
  if (/INTERNET_DISCONNECTED/i.test(text)) return MESSAGES['-106'];
  if (/CONNECTION_REFUSED/i.test(text)) return MESSAGES['-102'];
  if (/TIMED_OUT/i.test(text)) return MESSAGES['-118'];
  if (/CERT/i.test(text)) return 'Проблема с сертификатом безопасности сайта.';
  return 'Проверьте адрес и подключение к интернету.';
}

function render() {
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

document.addEventListener('DOMContentLoaded', init);
