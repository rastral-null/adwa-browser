'use strict';

const api = window.adwa;
const i18n = window.AdwaI18n;
const t = (key, params) => i18n.t(key, params);
const params = new URLSearchParams(location.search);
const articleId = params.get('id');

const els = {
  progress: document.getElementById('progressFill'),
  head: document.getElementById('head'),
  site: document.getElementById('site'),
  title: document.getElementById('title'),
  meta: document.getElementById('meta'),
  content: document.getElementById('content'),
  foot: document.getElementById('foot'),
  original: document.getElementById('original'),
  error: document.getElementById('error'),
  errorIcon: document.getElementById('errorIcon'),
  originalError: document.getElementById('originalError')
};

let article = null;

const BAD_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'link',
  'meta',
  'base',
  'svg',
  'canvas',
  'noscript'
];

function sanitize(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  doc.querySelectorAll(BAD_TAGS.join(',')).forEach((el) => el.remove());

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  const elements = [];
  while (walker.nextNode()) elements.push(walker.currentNode);

  for (const el of elements) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value || '';
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        name === 'formaction' ||
        name === 'style' ||
        name === 'class' ||
        name === 'id'
      ) {
        el.removeAttribute(attr.name);
      } else if ((name === 'href' || name === 'src') && /^\s*(javascript|vbscript|data:text\/html)/i.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'IMG') {
      el.removeAttribute('srcset');
      el.removeAttribute('sizes');
      el.removeAttribute('width');
      el.removeAttribute('height');
      el.setAttribute('loading', 'lazy');
      el.setAttribute('decoding', 'async');
    }
    if (el.tagName === 'A') {
      el.setAttribute('rel', 'noopener noreferrer');
    }
    if (el.tagName === 'VIDEO' || el.tagName === 'AUDIO') {
      el.setAttribute('playsinline', '');
    }
  }
  return doc.body.innerHTML;
}

function estimateMinutes(html) {
  const text = new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent || '';
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

function wireLinks(root) {
  root.querySelectorAll('a[href]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const url = link.getAttribute('href');
      if (!url || url.startsWith('#')) return;
      api.open(url);
    });
  });
}

function render() {
  document.title = article.title || t('reader.mode');
  els.site.textContent = article.siteName || hostOf(article.url) || t('reader.site');
  els.title.textContent = article.title || '';
  els.meta.innerHTML = [
    article.byline ? `<span>${esc(article.byline)}</span>` : '',
    `<span>${esc(t('reader.readingTime', { minutes: estimateMinutes(article.content) }))}</span>`
  ]
    .filter(Boolean)
    .join('');

  els.content.innerHTML = sanitize(article.content);
  wireLinks(els.content);
  els.head.hidden = false;
  els.foot.hidden = false;
  els.error.hidden = true;
  els.original.onclick = () => api.openOriginal(article.url);
  els.originalError.onclick = () => api.openOriginal(article.url);
}

function showError() {
  i18n.apply();
  els.errorIcon.innerHTML = window.icon('book');
  els.head.hidden = true;
  els.content.innerHTML = '';
  els.foot.hidden = true;
  els.error.hidden = false;
  els.originalError.onclick = () => api.openOriginal();
}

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

function onScroll() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
  els.progress.style.width = `${ratio * 100}%`;
}

async function loadArticle(id) {
  if (!id) {
    showError();
    return;
  }
  try {
    article = await api.getArticle(id);
  } catch {
    article = null;
  }
  if (!article || !article.content) {
    showError();
    return;
  }
  render();
  window.scrollTo({ top: 0 });
  onScroll();
}

async function init() {
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('adwa:reader', (event) => loadArticle(event.detail));
  onScroll();
  await loadArticle(articleId);
}

document.addEventListener('DOMContentLoaded', init);
