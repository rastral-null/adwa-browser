'use strict';

// Locales Adwa ships translations for. The UI falls back to English for any
// other system language, so new translations only need to be added here and
// in renderer/i18n.js (chrome) and main/i18n.js (main process).
const SUPPORTED = ['en', 'ru'];

const LANGUAGE_NAMES = {
  en: 'English',
  ru: 'Русский'
};

// Search engines keep their own brand names, but a few have regional names.
const ENGINE_NAMES = {
  yandex: { en: 'Yandex', ru: 'Яндекс' }
};

const BCP47 = { en: 'en-US', ru: 'ru-RU' };

/**
 * Picks the best supported locale out of a list of BCP 47 tags.
 * `['de-DE', 'ru-RU']` -> 'ru'; anything unknown -> 'en'.
 */
function pickLocale(candidates = []) {
  for (const raw of candidates) {
    if (!raw) continue;
    const tag = String(raw).replace('_', '-').toLowerCase();
    const base = tag.split('-')[0];
    if (SUPPORTED.includes(base)) return base;
  }
  return 'en';
}

function localeFromArgv(argv = process.argv) {
  // `--lang=xx` is honoured by Chromium; mirror it for our own strings.
  const arg = argv.find((a) => a.startsWith('--lang='));
  return arg ? arg.slice('--lang='.length) : '';
}

function engineName(key, locale) {
  const entry = ENGINE_NAMES[key];
  return (entry && (entry[locale] || entry.en)) || key;
}

module.exports = {
  SUPPORTED,
  LANGUAGE_NAMES,
  BCP47,
  pickLocale,
  localeFromArgv,
  engineName
};
