'use strict';

// Translations for every Adwa window. The chrome (index.html + app.js), the
// start page, the error page and the reader view all share this file. Kept
// dependency-free so the pages stay plain classic scripts under a strict CSP.
//
// To add a language: add its code to SUPPORTED and a full table to MESSAGES
// (copy `en` and translate). The main process has its own mirror in
// src/main/messages.js for toasts and native menus.

(function () {
  const SUPPORTED = ['en', 'ru'];

  const MESSAGES = {
    en: {
      // chrome: top bar
      'chrome.omnibox': 'Address bar',
      'chrome.searchOrAddress': 'Search or enter address',
      'chrome.reload': 'Reload',
      'chrome.stop': 'Stop',
      'chrome.page': 'Page',
      'chrome.find': 'Find in page',
      'chrome.findPrev': 'Previous match',
      'chrome.findNext': 'Next match',
      'chrome.findClose': 'Close search',
      'chrome.close': 'Close',
      // chrome: bottom bar
      'nav.back': 'Back',
      'nav.forward': 'Forward',
      'nav.tabs': 'Tabs',
      'nav.menu': 'Menu',
      // omnibox sheet
      'omni.placeholder': 'Search or enter address',
      'omni.clear': 'Clear',
      'omni.cancel': 'Cancel',
      'omni.webSearch': 'Search the web',
      'omni.recent': 'Recent',
      'omni.empty': 'Enter a query or address',
      'omni.emptyHint': 'Try gnome.org or “weather”',
      'omni.noResults': 'Nothing found',
      'omni.noResultsHint': 'Check the spelling or press Enter',
      // tabs sheet
      'tabs.title': 'Tabs',
      'tabs.count.one': '{count} tab',
      'tabs.count.other': '{count} tabs',
      'tabs.new': 'New tab',
      'tabs.private': 'Private',
      'tabs.privateBadge': 'Private',
      'tabs.current': 'Current tab',
      'tabs.close': 'Close tab',
      // menu
      'menu.newTab': 'New tab',
      'menu.newPrivate': 'New private tab',
      'menu.addBookmark': 'Add bookmark',
      'menu.removeBookmark': 'Remove bookmark',
      'menu.history': 'History',
      'menu.bookmarks': 'Bookmarks',
      'menu.downloads': 'Downloads',
      'menu.find': 'Find in page',
      'menu.desktop': 'Desktop site',
      'menu.mobile': 'Mobile site',
      'menu.reader': 'Reader mode',
      'menu.reload': 'Reload page',
      'menu.settings': 'Settings',
      'menu.about': 'About Adwa',
      'menu.closeTab': 'Close tab',
      'menu.privateTab': 'Private tab',
      // context action sheet
      'context.image': 'Image',
      'context.video': 'Video',
      'context.audio': 'Audio',
      'context.link': 'Link',
      'context.editable': 'Text field',
      'context.openLink': 'Open in new tab',
      'context.copyLink': 'Copy link',
      'context.openImage': 'Open image',
      'context.saveImage': 'Save image',
      'context.copyImage': 'Copy image',
      'context.saveMedia': 'Download',
      'context.copy': 'Copy',
      'context.searchWeb': 'Search the web',
      'context.paste': 'Paste',
      'context.selectAll': 'Select all',
      'toast.bookmarkAdded': 'Added to bookmarks',
      'toast.bookmarkRemoved': 'Removed from bookmarks',
      'toast.readerLoading': 'Preparing reader mode…',
      'toast.historyCleared': 'History cleared',
      // list sheets
      'list.history': 'History',
      'list.bookmarks': 'Bookmarks',
      'list.downloads': 'Downloads',
      'list.clear': 'Clear',
      'list.searchHistory': 'Search history',
      'list.searchBookmarks': 'Search bookmarks',
      'list.historyEmpty': 'History is empty',
      'list.historyEmptyHint': 'Pages you visit will appear here',
      'list.bookmarksEmpty': 'No bookmarks yet',
      'list.bookmarksEmptyHint': 'Save pages from the browser menu',
      'list.removeBookmark': 'Remove bookmark',
      'list.downloadsEmpty': 'No downloads',
      'list.downloadsEmptyHint': 'Files you download will appear here',
      'download.progress': 'Downloading · {percent}%',
      'download.done': 'Done · {size}',
      'download.cancelled': 'Cancelled',
      'download.failed': 'Download failed',
      'download.of': '{received} of {total}',
      'download.cancel': 'Cancel',
      'download.open': 'Open',
      'download.remove': 'Remove',
      // file picker
      'files.title': 'Choose file',
      'files.titleMultiple': 'Choose files',
      'files.titleFolder': 'Choose folder',
      'files.folder': 'Folder',
      'files.cancel': 'Cancel',
      'files.back': 'Up one folder',
      'files.open': 'Open',
      'files.openCount': 'Open ({count})',
      'files.selectFolder': 'Select folder',
      'files.loading': 'Loading…',
      'files.empty': 'This folder is empty',
      'files.emptyHint': 'Pick another folder above',
      'files.truncated': 'Showing the first files',
      'files.tooLarge': 'File is too large to attach',
      'files.unreadable': 'Couldn’t read the file',
      'files.place.home': 'Home',
      'files.place.pictures': 'Pictures',
      'files.place.downloads': 'Downloads',
      'files.place.documents': 'Documents',
      'files.place.videos': 'Videos',
      'files.place.music': 'Music',
      // settings
      'settings.title': 'Settings',
      'settings.search': 'Search',
      'settings.engine': 'Search engine',
      'settings.engineHint': 'Used for queries from the address bar',
      'settings.privacy': 'Privacy',
      'settings.adblock': 'Block ads and trackers',
      'settings.adblockHint': 'Ghostery filter lists, updated in the background',
      'settings.adblockLoading': 'Loading filter lists…',
      'settings.adblockError': 'Couldn’t load filter lists',
      'settings.suggestions': 'Search suggestions',
      'settings.suggestionsHint': 'Fetch queries online while you type',
      'settings.history': 'Browsing history',
      'settings.historyHint': 'Keep pages you have visited',
      'settings.appearance': 'Appearance',
      'settings.theme': 'Theme',
      'settings.themeHint': 'System, light, dark, OLED black or graphite',
      'settings.themeAuto': 'System',
      'settings.themeLight': 'Light',
      'settings.themeDark': 'Dark',
      'settings.themeOled': 'OLED black',
      'settings.themeGraphite': 'Graphite',
      'settings.accent': 'Accent colour',
      'settings.accentHint': 'Buttons, highlights and the start page',
      'settings.accent.blue': 'Blue',
      'settings.accent.purple': 'Purple',
      'settings.accent.green': 'Green',
      'settings.accent.orange': 'Orange',
      'settings.accent.pink': 'Pink',
      'settings.accent.teal': 'Teal',
      'settings.toolbarPosition': 'Address bar',
      'settings.toolbarPositionHint': 'Top with status area, or bottom above the buttons',
      'settings.toolbarTop': 'Top',
      'settings.toolbarBottom': 'Bottom',
      'settings.wallpaper': 'Start page wallpaper',
      'settings.wallpaperHint': 'A backdrop behind new tabs',
      'wallpaper.none': 'None',
      'wallpaper.mist': 'Mist',
      'wallpaper.dusk': 'Dusk',
      'wallpaper.meadow': 'Meadow',
      'wallpaper.custom': 'Photo',
      'wallpaper.choose': 'Choose a photo',
      'wallpaper.change': 'Change photo',
      'wallpaper.tooLarge': 'That image is too large',
      'wallpaper.unsupported': 'Couldn’t read that image',
      'settings.behavior': 'Behaviour',
      'settings.defaultBrowser': 'Default browser',
      'settings.defaultBrowserIsDefault': 'Adwa opens links and web pages',
      'settings.defaultBrowserCurrent': 'Current: {name}',
      'settings.defaultBrowserNone': 'No default browser selected',
      'settings.defaultBrowserSet': 'Set as default',
      'toast.defaultBrowserSet': 'Adwa is now the default browser',
      'toast.defaultBrowserFailed': 'Couldn’t set the default browser',
      'settings.language': 'Language',
      'settings.languageHint': 'Language of the browser interface',
      'settings.languageSystem': 'System default',
      'settings.mobileSite': 'Mobile sites',
      'settings.mobileSiteHint': 'Open mobile versions of pages',
      'settings.restoreTabs': 'Restore tabs',
      'settings.restoreTabsHint': 'Reopen the last session on launch',
      'settings.about': 'About',
      'settings.aboutPlatform': 'for Adwaita and GNOME Mobile',
      'settings.aboutNote':
        'Adwa runs on the open Chromium engine and is drawn for mobile Linux: edge-swipe gestures, large touch targets, Phosh and dark theme support.',
      // time
      'time.today': 'Today, {time}',
      'time.yesterday': 'Yesterday, {time}',
      'units.byte': 'B',
      'units.kb': 'KB',
      'units.mb': 'MB',
      'units.gb': 'GB',
      'splash.tagline': 'Browser for Linux on phones',
      // start page
      'newtab.title': 'New tab',
      'newtab.placeholder': 'Search or enter address',
      'newtab.go': 'Go',
      'newtab.engineHint': 'Search with <b class="engine-name">{engine}</b> · <span class="private">private</span>',
      'newtab.topSites': 'Frequently visited',
      'newtab.recent': 'Recent',
      'newtab.emptyTitle': 'Start something',
      'newtab.emptyText': 'Sites you visit most often will show up here',
      'newtab.site': 'Site',
      // error page
      'error.title': 'This site can’t be reached',
      'error.urlLabel': 'Address',
      'error.retry': 'Try again',
      'error.home': 'Start page',
      'error.generic': 'Check the address and your internet connection.',
      'error.cert': 'The site has an invalid security certificate.',
      'error.-105': 'Couldn’t find that site. Check the address for typos.',
      'error.-106': 'No internet connection. Check Wi-Fi or mobile data.',
      'error.-102': 'The site refused the connection. It may be temporarily down.',
      'error.-118': 'Timed out. The site took too long to respond.',
      'error.-7': 'Couldn’t connect to the site.',
      'error.-109': 'Couldn’t find the server address.',
      'error.-21': 'The connection closed unexpectedly.',
      'error.-324': 'The site returned an empty response.',
      // reader
      'reader.mode': 'Reader mode',
      'reader.original': 'Read on site',
      'reader.failedTitle': 'Couldn’t extract the article',
      'reader.failedText': 'Try opening the page in normal mode',
      'reader.openPage': 'Open page',
      'reader.readingTime': '≈ {minutes} min read',
      'reader.site': 'Article'
    },
    ru: {
      'chrome.omnibox': 'Адресная строка',
      'chrome.searchOrAddress': 'Поиск или адрес',
      'chrome.reload': 'Обновить',
      'chrome.stop': 'Остановить',
      'chrome.page': 'Страница',
      'chrome.find': 'Найти на странице',
      'chrome.findPrev': 'Предыдущее совпадение',
      'chrome.findNext': 'Следующее совпадение',
      'chrome.findClose': 'Закрыть поиск',
      'chrome.close': 'Закрыть',
      'nav.back': 'Назад',
      'nav.forward': 'Вперёд',
      'nav.tabs': 'Вкладки',
      'nav.menu': 'Меню',
      'omni.placeholder': 'Поиск или адрес',
      'omni.clear': 'Очистить',
      'omni.cancel': 'Отмена',
      'omni.webSearch': 'Поиск в интернете',
      'omni.recent': 'Недавние',
      'omni.empty': 'Введите запрос или адрес',
      'omni.emptyHint': 'Например, gnome.org или «погода»',
      'omni.noResults': 'Ничего не найдено',
      'omni.noResultsHint': 'Проверьте написание или нажмите Enter',
      'tabs.title': 'Вкладки',
      'tabs.count.one': '{count} вкладка',
      'tabs.count.few': '{count} вкладки',
      'tabs.count.many': '{count} вкладок',
      'tabs.new': 'Новая вкладка',
      'tabs.private': 'Приватная',
      'tabs.privateBadge': 'Приватная',
      'tabs.current': 'Текущая вкладка',
      'tabs.close': 'Закрыть вкладку',
      'menu.newTab': 'Новая вкладка',
      'menu.newPrivate': 'Приватная вкладка',
      'menu.addBookmark': 'Добавить в закладки',
      'menu.removeBookmark': 'Удалить из закладок',
      'menu.history': 'История',
      'menu.bookmarks': 'Закладки',
      'menu.downloads': 'Загрузки',
      'menu.find': 'Найти на странице',
      'menu.desktop': 'Версия для ПК',
      'menu.mobile': 'Мобильная версия',
      'menu.reader': 'Режим чтения',
      'menu.reload': 'Обновить страницу',
      'menu.settings': 'Настройки',
      'menu.about': 'О браузере',
      'menu.closeTab': 'Закрыть вкладку',
      'menu.privateTab': 'Приватная вкладка',
      'context.image': 'Изображение',
      'context.video': 'Видео',
      'context.audio': 'Аудио',
      'context.link': 'Ссылка',
      'context.editable': 'Текстовое поле',
      'context.openLink': 'Открыть в новой вкладке',
      'context.copyLink': 'Копировать ссылку',
      'context.openImage': 'Открыть изображение',
      'context.saveImage': 'Сохранить изображение',
      'context.copyImage': 'Копировать изображение',
      'context.saveMedia': 'Скачать',
      'context.copy': 'Копировать',
      'context.searchWeb': 'Найти в интернете',
      'context.paste': 'Вставить',
      'context.selectAll': 'Выделить всё',
      'toast.bookmarkAdded': 'Добавлено в закладки',
      'toast.bookmarkRemoved': 'Удалено из закладок',
      'toast.readerLoading': 'Готовим режим чтения…',
      'toast.historyCleared': 'История очищена',
      'list.history': 'История',
      'list.bookmarks': 'Закладки',
      'list.downloads': 'Загрузки',
      'list.clear': 'Очистить',
      'list.searchHistory': 'Поиск в истории',
      'list.searchBookmarks': 'Поиск в закладках',
      'list.historyEmpty': 'История пуста',
      'list.historyEmptyHint': 'Посещённые страницы появятся здесь',
      'list.bookmarksEmpty': 'Закладок пока нет',
      'list.bookmarksEmptyHint': 'Добавляйте страницы через меню браузера',
      'list.removeBookmark': 'Удалить закладку',
      'list.downloadsEmpty': 'Нет загрузок',
      'list.downloadsEmptyHint': 'Файлы, скачанные из браузера, появятся здесь',
      'download.progress': 'Загрузка · {percent}%',
      'download.done': 'Готово · {size}',
      'download.cancelled': 'Отменено',
      'download.failed': 'Ошибка загрузки',
      'download.of': '{received} из {total}',
      'download.cancel': 'Отменить',
      'download.open': 'Открыть',
      'download.remove': 'Удалить',
      'files.title': 'Выбор файла',
      'files.titleMultiple': 'Выберите файлы',
      'files.titleFolder': 'Выбор папки',
      'files.folder': 'Папка',
      'files.cancel': 'Отмена',
      'files.back': 'На уровень выше',
      'files.open': 'Открыть',
      'files.openCount': 'Открыть ({count})',
      'files.selectFolder': 'Выбрать папку',
      'files.loading': 'Загрузка…',
      'files.empty': 'Папка пуста',
      'files.emptyHint': 'Выберите другую папку выше',
      'files.truncated': 'Показаны первые файлы',
      'files.tooLarge': 'Файл слишком большой для вложения',
      'files.unreadable': 'Не удалось прочитать файл',
      'files.place.home': 'Домашняя',
      'files.place.pictures': 'Изображения',
      'files.place.downloads': 'Загрузки',
      'files.place.documents': 'Документы',
      'files.place.videos': 'Видео',
      'files.place.music': 'Музыка',
      'settings.title': 'Настройки',
      'settings.search': 'Поиск',
      'settings.engine': 'Поисковая система',
      'settings.engineHint': 'Используется для запросов из адресной строки',
      'settings.privacy': 'Приватность',
      'settings.adblock': 'Блокировать рекламу и трекеры',
      'settings.adblockHint': 'Списки фильтров Ghostery, обновляются сами',
      'settings.adblockLoading': 'Загружаем списки фильтров…',
      'settings.adblockError': 'Не удалось загрузить фильтры',
      'settings.suggestions': 'Подсказки поиска',
      'settings.suggestionsHint': 'Запросы в интернете при наборе',
      'settings.history': 'История посещений',
      'settings.historyHint': 'Сохранять просмотренные страницы',
      'settings.appearance': 'Оформление',
      'settings.theme': 'Тема',
      'settings.themeHint': 'Системная, светлая, тёмная, OLED-чёрная или графит',
      'settings.themeAuto': 'Как в системе',
      'settings.themeLight': 'Светлая',
      'settings.themeDark': 'Тёмная',
      'settings.themeOled': 'OLED-чёрная',
      'settings.themeGraphite': 'Графит',
      'settings.accent': 'Акцентный цвет',
      'settings.accentHint': 'Кнопки, выделение и стартовая страница',
      'settings.accent.blue': 'Синий',
      'settings.accent.purple': 'Фиолетовый',
      'settings.accent.green': 'Зелёный',
      'settings.accent.orange': 'Оранжевый',
      'settings.accent.pink': 'Розовый',
      'settings.accent.teal': 'Бирюзовый',
      'settings.toolbarPosition': 'Панель адреса',
      'settings.toolbarPositionHint': 'Сверху или снизу над кнопками',
      'settings.toolbarTop': 'Сверху',
      'settings.toolbarBottom': 'Снизу',
      'settings.wallpaper': 'Обои стартовой страницы',
      'settings.wallpaperHint': 'Фон для новых вкладок',
      'wallpaper.none': 'Без обоев',
      'wallpaper.mist': 'Дымка',
      'wallpaper.dusk': 'Закат',
      'wallpaper.meadow': 'Луг',
      'wallpaper.custom': 'Фото',
      'wallpaper.choose': 'Выбрать фото',
      'wallpaper.change': 'Заменить фото',
      'wallpaper.tooLarge': 'Изображение слишком большое',
      'wallpaper.unsupported': 'Не удалось прочитать это изображение',
      'settings.behavior': 'Поведение',
      'settings.defaultBrowser': 'Браузер по умолчанию',
      'settings.defaultBrowserIsDefault': 'Adwa открывает ссылки и веб-страницы',
      'settings.defaultBrowserCurrent': 'Сейчас: {name}',
      'settings.defaultBrowserNone': 'Браузер по умолчанию не выбран',
      'settings.defaultBrowserSet': 'Выбрать',
      'toast.defaultBrowserSet': 'Adwa выбран браузером по умолчанию',
      'toast.defaultBrowserFailed': 'Не удалось выбрать браузер по умолчанию',
      'settings.language': 'Язык',
      'settings.languageHint': 'Язык интерфейса браузера',
      'settings.languageSystem': 'Как в системе',
      'settings.mobileSite': 'Мобильные сайты',
      'settings.mobileSiteHint': 'Открывать мобильные версии страниц',
      'settings.restoreTabs': 'Восстанавливать вкладки',
      'settings.restoreTabsHint': 'Открывать прошлую сессию при запуске',
      'settings.about': 'О браузере',
      'settings.aboutPlatform': 'для Adwaita и GNOME Mobile',
      'settings.aboutNote':
        'Adwa использует открытый движок Chromium и нарисован под мобильный Linux: жесты от краёв экрана, крупные элементы, поддержка Phosh и тёмной темы.',
      'time.today': 'Сегодня, {time}',
      'time.yesterday': 'Вчера, {time}',
      'units.byte': 'Б',
      'units.kb': 'КБ',
      'units.mb': 'МБ',
      'units.gb': 'ГБ',
      'splash.tagline': 'Браузер для Linux на телефоне',
      'newtab.title': 'Новая вкладка',
      'newtab.placeholder': 'Поиск или адрес',
      'newtab.go': 'Перейти',
      'newtab.engineHint': 'Поиск в <b class="engine-name">{engine}</b> · <span class="private">приватно</span>',
      'newtab.topSites': 'Часто посещаемые',
      'newtab.recent': 'Недавние',
      'newtab.emptyTitle': 'Начните с поиска',
      'newtab.emptyText': 'Здесь появятся сайты, которые вы посещаете чаще всего',
      'newtab.site': 'Сайт',
      'error.title': 'Не удалось открыть страницу',
      'error.urlLabel': 'Адрес',
      'error.retry': 'Повторить',
      'error.home': 'На главную',
      'error.generic': 'Проверьте адрес и подключение к интернету.',
      'error.cert': 'Проблема с сертификатом безопасности сайта.',
      'error.-105': 'Не удалось найти сайт. Проверьте адрес — возможно, в нём опечатка.',
      'error.-106': 'Нет подключения к интернету. Проверьте Wi-Fi или мобильную сеть.',
      'error.-102': 'Сайт отклонил подключение. Возможно, он временно недоступен.',
      'error.-118': 'Превышено время ожидания. Сайт слишком долго не отвечает.',
      'error.-7': 'Не удалось установить соединение с сайтом.',
      'error.-109': 'Не удалось найти адрес сервера.',
      'error.-21': 'Соединение было неожиданно закрыто.',
      'error.-324': 'Сайт вернул пустой ответ.',
      'reader.mode': 'Режим чтения',
      'reader.original': 'Читать на сайте',
      'reader.failedTitle': 'Не удалось извлечь статью',
      'reader.failedText': 'Попробуйте открыть страницу в обычном режиме',
      'reader.openPage': 'Открыть страницу',
      'reader.readingTime': '≈ {minutes} мин чтения',
      'reader.site': 'Статья'
    }
  };

  const BCP47 = { en: 'en-US', ru: 'ru-RU' };

  // Plural forms: one / few / many. English only distinguishes one vs other.
  const PLURALS = {
    en: { one: 'one', few: 'other', many: 'other' },
    ru: { one: 'one', few: 'few', many: 'many' }
  };

  function normalize(tag) {
    const base = String(tag || '').replace('_', '-').toLowerCase().split('-')[0];
    return SUPPORTED.includes(base) ? base : '';
  }

  function fromQuery() {
    try {
      const params = new URLSearchParams(location.search);
      // `lang` comes from the internal pages (relayed by the main process),
      // `langOverride` from a saved Settings choice or --lang=.
      return normalize(params.get('lang') || params.get('langOverride'));
    } catch {
      return '';
    }
  }

  function fromSystem() {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (const tag of list) {
      const code = normalize(tag);
      if (code) return code;
    }
    return '';
  }

  const locale = fromQuery() || fromSystem() || 'en';

  function t(key, params = {}) {
    const table = MESSAGES[locale] || MESSAGES.en;
    // `{count}`-style keys are pluralised: t('tabs.count', { count: 3 }) picks
    // `tabs.count.one` / `.few` / `.many` / `.other` for the current locale.
    // Plural keys live under their own names, so ask the plural helper first
    // and only fall back to the plain key when no plural form exists.
    let text;
    if (typeof params.count === 'number' && plural(table, params.count, key) !== key) {
      text = plural(table, params.count, key);
    } else {
      text = table[key] ?? MESSAGES.en[key] ?? key;
    }
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
    return text;
  }

  // Picks the plural form for `n` and looks up `<key>.<form>`, falling back to
  // `<key>.other` so English tables only need `one` and `other`.
  function plural(table, n, key) {
    const forms = PLURALS[locale] || PLURALS.en;
    const value = Math.abs(n) % 100;
    const last = value % 10;
    let form = 'many';
    if (value > 10 && value < 20) form = 'many';
    else if (last > 1 && last < 5) form = 'few';
    else if (last === 1) form = 'one';
    return (
      table[`${key}.${forms[form]}`] ??
      table[`${key}.other`] ??
      MESSAGES.en[`${key}.${forms[form]}`] ??
      MESSAGES.en[`${key}.other`] ??
      key
    );
  }

  function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const time = date.toLocaleTimeString(BCP47[locale] || 'en-US', { hour: '2-digit', minute: '2-digit' });
    if (date.toDateString() === now.toDateString()) return t('time.today', { time });
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return t('time.yesterday', { time });
    return date.toLocaleDateString(BCP47[locale] || 'en-US', { day: 'numeric', month: 'short' });
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    const units = [t('units.byte'), t('units.kb'), t('units.mb'), t('units.gb')];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / 1024 ** i;
    return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
  }

  // Marks elements using data-i18n / data-i18n-placeholder / data-i18n-aria.
  function apply(root = document) {
    const html = document.documentElement;
    html.lang = locale;
    // Pages can pass values for placeholders in their markup, e.g.
    // data-engine="DuckDuckGo" feeds `{engine}` in the start-page hint.
    const params = {};
    for (const name of ['engine']) {
      if (html.dataset[name]) params[name] = html.dataset[name];
    }
    for (const node of root.querySelectorAll('[data-i18n]')) {
      node.innerHTML = t(node.dataset.i18n, params);
    }
    for (const node of root.querySelectorAll('[data-i18n-placeholder]')) {
      node.placeholder = t(node.dataset.i18nPlaceholder);
    }
    for (const node of root.querySelectorAll('[data-i18n-aria]')) {
      node.setAttribute('aria-label', t(node.dataset.i18nAria));
    }
    for (const node of root.querySelectorAll('[data-i18n-title]')) {
      document.title = t(node.dataset.i18nTitle);
    }
  }

  window.AdwaI18n = {
    locale,
    t,
    formatTime,
    formatBytes,
    apply,
    bcp47: BCP47[locale] || 'en-US'
  };
})();
