'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const INVOKE_CHANNELS = new Set([
  'ui:ready',
  'ui:metrics',
  'ui:overlay',
  'state:get',
  'tab:new',
  'tab:close',
  'tab:activate',
  'tab:navigate',
  'tab:action',
  'tab:thumbnails',
  'history:list',
  'history:clear',
  'history:remove',
  'bookmarks:list',
  'bookmarks:toggle',
  'bookmarks:remove',
  'settings:get',
  'settings:set',
  'wallpaper:preview',
  'wallpaper:choose',
  'suggest',
  'downloads:list',
  'downloads:action',
  'app:info',
  'browser:default',
  'browser:set-default',
  'files:list',
  'files:pick',
  'files:cancel',
  'context:action',
  'app:open-external',
  'app:quit'
]);

const EVENT_CHANNELS = new Set([
  'state',
  'settings',
  'toast',
  'overlay-thumb',
  'downloads',
  'theme-changed',
  'adblock-status',
  'app-info',
  'find-result',
  'open-find',
  'focus-omnibox',
  'escape',
  'fullscreen',
  'tab-activated',
  'history-changed',
  'open-tabs',
  'open-menu',
  'file-picker:open',
  'file-picker:close',
  'context:open'
]);

contextBridge.exposeInMainWorld('adwa', {
  invoke(channel, payload) {
    if (!INVOKE_CHANNELS.has(channel)) {
      return Promise.reject(new Error('Blocked IPC channel: ' + channel));
    }
    return ipcRenderer.invoke(channel, payload);
  },
  on(channel, callback) {
    if (!EVENT_CHANNELS.has(channel)) return () => {};
    const listener = (_event, data) => callback(data);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  }
});
