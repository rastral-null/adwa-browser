'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const INVOKE_CHANNELS = new Set(['island:ready', 'island:overlay', 'tab:action']);
const EVENT_CHANNELS = new Set(['island:state', 'island:settings']);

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
  }
});
