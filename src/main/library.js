'use strict';

const path = require('path');
const { JsonStore } = require('./store');
const { hostOf, isHttp } = require('./util');

const SETTINGS_DEFAULTS = {
  searchEngine: 'duckduckgo',
  adblock: true,
  theme: 'auto',
  // Accent colour used by the shell and the start page: blue, purple, green,
  // orange, pink or teal. Purely visual; the theme still decides light/dark.
  accent: 'blue',
  // Start page wallpaper: none, a built-in preset or 'custom' (user image).
  wallpaper: 'none',
  // Where the address bar lives: 'top' (classic) or 'bottom' above the island.
  toolbarPosition: 'top',
  historyEnabled: true,
  suggestions: true,
  mobileSite: true,
  restoreTabs: true,
  // '' follows the system language; otherwise one of src/main/i18n.js SUPPORTED.
  uiLanguage: ''
};

class Settings {
  constructor(dir) {
    this.store = new JsonStore(path.join(dir, 'settings.json'), SETTINGS_DEFAULTS);
  }

  all() {
    return this.store.get();
  }

  get(key) {
    return this.store.get()[key];
  }

  set(key, value) {
    return this.store.set({ [key]: value });
  }
}

class History {
  constructor(dir) {
    this.store = new JsonStore(path.join(dir, 'history.json'), { entries: [] });
    if (!Array.isArray(this.store.get().entries)) this.store.replace({ entries: [] });
  }

  get entries() {
    return this.store.get().entries;
  }

  add(url, title = '') {
    if (!isHttp(url)) return;
    const entries = this.entries;
    const now = Date.now();
    const existing = entries.find((e) => e.url === url);
    if (existing) {
      existing.time = now;
      existing.visits = (existing.visits || 1) + 1;
      if (title) existing.title = title;
    } else {
      entries.unshift({ url, title, time: now, visits: 1, favicon: '' });
      if (entries.length > 3000) entries.length = 3000;
    }
    this.store.scheduleSave();
  }

  updateTitle(url, title) {
    if (!title) return;
    const entry = this.entries.find((e) => e.url === url);
    if (entry) {
      entry.title = title;
      this.store.scheduleSave();
    }
  }

  updateFavicon(url, favicon) {
    if (!favicon) return;
    const entry = this.entries.find((e) => e.url === url);
    if (entry) {
      entry.favicon = favicon;
      this.store.scheduleSave();
    }
  }

  list(query = '', limit = 100) {
    const q = query.trim().toLowerCase();
    return this.entries
      .filter((e) => !q || e.url.toLowerCase().includes(q) || (e.title || '').toLowerCase().includes(q))
      .slice(0, limit)
      .map((e) => ({ url: e.url, title: e.title, time: e.time, visits: e.visits, favicon: e.favicon }));
  }

  topSites(limit = 8) {
    const byHost = new Map();
    for (const entry of this.entries) {
      const host = hostOf(entry.url);
      if (!host) continue;
      const current = byHost.get(host);
      if (!current) {
        byHost.set(host, {
          host,
          url: entry.url,
          title: entry.title || host,
          favicon: entry.favicon || '',
          visits: entry.visits || 1,
          time: entry.time
        });
      } else {
        current.visits += entry.visits || 1;
        if (entry.time > current.time) {
          current.url = entry.url;
          current.title = entry.title || current.title;
          current.favicon = entry.favicon || current.favicon;
          current.time = entry.time;
        }
      }
    }
    return [...byHost.values()].sort((a, b) => b.visits - a.visits).slice(0, limit);
  }

  clear() {
    this.store.replace({ entries: [] });
  }

  remove(url) {
    const entries = this.entries.filter((e) => e.url !== url);
    this.store.replace({ entries });
  }
}

class Bookmarks {
  constructor(dir) {
    this.store = new JsonStore(path.join(dir, 'bookmarks.json'), { items: [] });
    if (!Array.isArray(this.store.get().items)) this.store.replace({ items: [] });
  }

  get items() {
    return this.store.get().items;
  }

  has(url) {
    return this.items.some((b) => b.url === url);
  }

  add(url, title = '', favicon = '') {
    if (!url || this.has(url)) return;
    this.items.unshift({ url, title: title || url, favicon, added: Date.now() });
    this.store.scheduleSave();
  }

  remove(url) {
    this.store.replace({ items: this.items.filter((b) => b.url !== url) });
  }

  toggle(url, title = '', favicon = '') {
    if (this.has(url)) {
      this.remove(url);
      return false;
    }
    this.add(url, title, favicon);
    return true;
  }
}

module.exports = { Settings, History, Bookmarks, SETTINGS_DEFAULTS };
