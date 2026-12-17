'use strict';

const { LANGUAGE_NAMES } = require('./i18n');

// Main-process strings: toasts, context menus, page titles and greetings.
// `{name}` placeholders are filled by t(locale, key, params).
const MESSAGES = {
  en: {
    'download.done': 'Downloaded: {name}',
    'download.failed': 'Download failed: {name}',
    'download.start': 'Downloading: {name}',
    'greeting.night': 'Good night',
    'greeting.morning': 'Good morning',
    'greeting.day': 'Good afternoon',
    'greeting.evening': 'Good evening',
    'tab.new': 'New tab',
    'tab.tooMany': 'Too many tabs',
    'tab.crashed': 'The page crashed',
    'tab.killed': 'The page was stopped',
    'suggest.search': 'Search for “{query}”',
    'reader.loading': 'Preparing reader mode…',
    'reader.failed': "Couldn't open reader mode",
    'reader.title': 'Reader mode',
    'error.title': 'Error',
    'page.local': 'Local page',
    'desktop.on': 'Desktop site',
    'desktop.off': 'Mobile site',
    'menu.openNewTab': 'Open in new tab',
    'menu.copyLink': 'Copy link',
    'menu.openImage': 'Open image',
    'menu.copyImage': 'Copy image',
    'menu.saveImage': 'Save image',
    'menu.copy': 'Copy',
    'menu.searchWeb': 'Search the web',
    'menu.paste': 'Paste',
    'menu.selectAll': 'Select all',
    'menu.back': 'Back',
    'menu.forward': 'Forward',
    'menu.reload': 'Reload',
    'menu.find': 'Find in page',
    'unit.byte': 'B',
    'unit.kb': 'KB',
    'unit.mb': 'MB',
    'unit.gb': 'GB',
    'bytes.zero': '0 B',
    'files.tooLarge': 'File is too large to attach',
    'files.unreadable': 'Couldn’t read the file',
    'toast.linkCopied': 'Link copied',
    'toast.imageCopied': 'Image copied',
    'toast.textCopied': 'Copied',
    'context.image': 'Image',
    'context.media': 'Media'
  },
  ru: {
    'download.done': 'Скачано: {name}',
    'download.failed': 'Загрузка не удалась: {name}',
    'download.start': 'Загрузка: {name}',
    'greeting.night': 'Доброй ночи',
    'greeting.morning': 'Доброе утро',
    'greeting.day': 'Добрый день',
    'greeting.evening': 'Добрый вечер',
    'tab.new': 'Новая вкладка',
    'tab.tooMany': 'Слишком много вкладок',
    'tab.crashed': 'Процесс страницы упал',
    'tab.killed': 'Страница остановлена',
    'suggest.search': 'Искать «{query}»',
    'reader.loading': 'Готовим режим чтения…',
    'reader.failed': 'Не удалось открыть режим чтения',
    'reader.title': 'Режим чтения',
    'error.title': 'Ошибка',
    'page.local': 'Локальная страница',
    'desktop.on': 'Версия для компьютера',
    'desktop.off': 'Мобильная версия',
    'menu.openNewTab': 'Открыть в новой вкладке',
    'menu.copyLink': 'Копировать ссылку',
    'menu.openImage': 'Открыть изображение',
    'menu.copyImage': 'Скопировать изображение',
    'menu.saveImage': 'Сохранить изображение',
    'menu.copy': 'Копировать',
    'menu.searchWeb': 'Искать в интернете',
    'menu.paste': 'Вставить',
    'menu.selectAll': 'Выделить всё',
    'menu.back': 'Назад',
    'menu.forward': 'Вперёд',
    'menu.reload': 'Обновить',
    'menu.find': 'Найти на странице',
    'unit.byte': 'Б',
    'unit.kb': 'КБ',
    'unit.mb': 'МБ',
    'unit.gb': 'ГБ',
    'bytes.zero': '0 Б',
    'files.tooLarge': 'Файл слишком большой для вложения',
    'files.unreadable': 'Не удалось прочитать файл',
    'toast.linkCopied': 'Ссылка скопирована',
    'toast.imageCopied': 'Изображение скопировано',
    'toast.textCopied': 'Скопировано',
    'context.image': 'Изображение',
    'context.media': 'Медиафайл'
  }
};

// Copy shown in the OS language switcher / menus.
const LANGUAGE_LABELS = Object.fromEntries(
  Object.entries(LANGUAGE_NAMES).map(([code, name]) => [code, name])
);

function t(locale, key, params = {}) {
  const table = MESSAGES[locale] || MESSAGES.en;
  let text = table[key] ?? MESSAGES.en[key] ?? key;
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

function unitLabels(locale) {
  return [
    t(locale, 'unit.byte'),
    t(locale, 'unit.kb'),
    t(locale, 'unit.mb'),
    t(locale, 'unit.gb')
  ];
}

module.exports = { MESSAGES, LANGUAGE_LABELS, t, unitLabels };
