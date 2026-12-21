'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const href = (() => {
  try {
    return String(window.location.href || '');
  } catch {
    return '';
  }
})();

function makeBridge(kind) {
  if (kind === 'newtab') {
    return {
      kind,
      getData: () => ipcRenderer.invoke('newtab:data'),
      search: (query) => ipcRenderer.invoke('newtab:search', { query }),
      open: (url) => ipcRenderer.invoke('page:navigate', { url }),
      openInNewTab: (url) => ipcRenderer.invoke('page:new-tab', { url }),
      settings: () => ipcRenderer.invoke('settings:get'),
      setSetting: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),
      onSettings: (cb) => {
        ipcRenderer.on('newtab:settings', (_event, next) => {
          try {
            cb(next || {});
          } catch {
            /* ignore */
          }
        });
      }
    };
  }
  if (kind === 'reader') {
    return {
      kind,
      getArticle: (id) => ipcRenderer.invoke('reader:get', id),
      openOriginal: (url) => ipcRenderer.invoke('reader:open-original', { url }),
      open: (url) => ipcRenderer.invoke('page:navigate', { url })
    };
  }
  if (kind === 'error') {
    return {
      kind,
      getError: (id) => ipcRenderer.invoke('error:get', id),
      retry: (url) => ipcRenderer.invoke('error:retry', { url }),
      home: () => ipcRenderer.invoke('error:home')
    };
  }
  return null;
}

let kind = null;
if (href.includes('/newtab.html')) kind = 'newtab';
else if (href.includes('/reader.html')) kind = 'reader';
else if (href.includes('/error.html')) kind = 'error';

if (kind) {
  const bridge = makeBridge(kind);
  try {
    contextBridge.exposeInMainWorld('adwa', bridge);
  } catch {
    /* ignore */
  }
}

// File inputs: Electron's native GTK dialog crashes under Phosh/Wayland, so
// route every <input type=file> through Adwa's own picker in the chrome
// sheet. The page receives real File objects and a normal input/change pair.
function installFilePicker() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

  const isFileInput = (node) =>
    !!node && node.nodeType === 1 && node.tagName === 'INPUT' && String(node.type).toLowerCase() === 'file';

  const findInput = (event) => {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (const node of path) {
      if (isFileInput(node)) return node;
    }
    return isFileInput(event.target) ? event.target : null;
  };

  const dispatch = (input, name) => {
    try {
      input.dispatchEvent(new Event(name, { bubbles: name !== 'cancel', composed: true }));
    } catch {
      /* ignore */
    }
  };

  const openPicker = (input) => {
    if (input.disabled || input.dataset.adwaFilePicker === 'busy') return;
    input.dataset.adwaFilePicker = 'busy';
    const done = () => {
      try {
        delete input.dataset.adwaFilePicker;
      } catch {
        /* ignore */
      }
    };
    const directory = !!input.webkitdirectory || input.hasAttribute('webkitdirectory');
    ipcRenderer
      .invoke('page:pick-files', {
        multiple: !!input.multiple,
        directory,
        accept: input.accept || ''
      })
      .then((result) => {
        if (!result || !Array.isArray(result.files) || !result.files.length) {
          done();
          dispatch(input, 'cancel');
          return;
        }
        const transfer = new DataTransfer();
        for (const entry of result.files) {
          const bytes = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data || []);
          const file = new File([bytes], entry.name, {
            type: entry.mime || '',
            lastModified: entry.lastModified || Date.now()
          });
          if (entry.relativePath) {
            try {
              Object.defineProperty(file, 'webkitRelativePath', {
                value: String(entry.relativePath).replace(/\\/g, '/')
              });
            } catch {
              /* ignore */
            }
          }
          transfer.items.add(file);
        }
        try {
          input.files = transfer.files;
        } catch {
          done();
          dispatch(input, 'cancel');
          return;
        }
        done();
        dispatch(input, 'input');
        dispatch(input, 'change');
      })
      .catch(() => {
        done();
        dispatch(input, 'cancel');
      });
  };

  window.addEventListener(
    'click',
    (event) => {
      const input = findInput(event);
      if (!input) return;
      // Stop the default action so Chromium never opens the native dialog.
      event.preventDefault();
      event.stopImmediatePropagation();
      openPicker(input);
    },
    true
  );
}

installFilePicker();

// Touch long-press never opens Chromium's native context menu on Linux, and
// the native Electron menu is unreliable under Phosh, so gather what was
// pressed here and let the shell show its own Adwaita action sheet.
function installLongPressMenu() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  const DELAY = 460;
  const MOVE = 12;
  let press = null;

  const cancel = () => {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
  };

  const elementOf = (target) => {
    if (!target) return null;
    if (target.nodeType === 1) return target;
    return target.parentElement || null;
  };

  const describe = (target, clientX, clientY) => {
    const origin = elementOf(target);
    if (!origin) return null;
    const anchor = origin.closest ? origin.closest('a[href]') : null;
    const img = origin.tagName === 'IMG' ? origin : origin.closest ? origin.closest('img') : null;
    const media = origin.tagName === 'VIDEO' || origin.tagName === 'AUDIO' ? origin : null;
    const editable = origin.closest
      ? origin.closest('input, textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')
      : null;
    let selectionText = '';
    try {
      selectionText = String(window.getSelection() ? window.getSelection().toString() : '').trim();
      if (selectionText.length > 1200) selectionText = selectionText.slice(0, 1200);
    } catch {
      /* ignore */
    }
    let linkURL = '';
    if (anchor && anchor.href) {
      try {
        const url = new URL(anchor.href, location.href);
        if (/^(https?|mailto|tel):$/i.test(url.protocol)) linkURL = url.href;
      } catch {
        /* ignore */
      }
    }
    let mediaType = '';
    let srcURL = '';
    if (img && img.currentSrc) {
      mediaType = 'image';
      srcURL = img.currentSrc;
    } else if (img && img.src) {
      mediaType = 'image';
      srcURL = img.src;
    } else if (media) {
      mediaType = media.tagName.toLowerCase();
      srcURL = media.currentSrc || media.src || '';
    }
    const isEditable = !!editable && !(editable.tagName === 'INPUT' && String(editable.type).toLowerCase() === 'file');
    if (!linkURL && !srcURL && !selectionText && !isEditable) return null;
    return {
      x: Math.round(clientX + (window.scrollX || 0)),
      y: Math.round(clientY + (window.scrollY || 0)),
      linkURL,
      srcURL,
      mediaType,
      selectionText,
      isEditable
    };
  };

  window.addEventListener(
    'touchstart',
    (event) => {
      cancel();
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      const target = event.target;
      const x = touch.clientX;
      const y = touch.clientY;
      const timer = setTimeout(() => {
        press = null;
        const info = describe(target, x, y);
        if (info) ipcRenderer.send('page:context', info);
      }, DELAY);
      press = { x, y, timer };
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'touchmove',
    (event) => {
      if (!press) return;
      const touch = event.touches[0];
      if (!touch) return cancel();
      if (Math.hypot(touch.clientX - press.x, touch.clientY - press.y) > MOVE) cancel();
    },
    { capture: true, passive: true }
  );
  window.addEventListener('touchend', cancel, { capture: true, passive: true });
  window.addEventListener('touchcancel', cancel, { capture: true, passive: true });
  window.addEventListener('scroll', cancel, { capture: true, passive: true });
  window.addEventListener('blur', cancel);
}

installLongPressMenu();

/**
 * Touch gestures:
 *  - swipe right from the left edge  -> back
 *  - swipe left from the right edge  -> forward
 *  - pull down at the top of a page  -> reload
 */
function installGestures() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

  const EDGE = 24;
  const TRIGGER = 88;
  let start = null;
  let mode = null;

  const reset = () => {
    start = null;
    mode = null;
  };

  const ignored = (target) => {
    if (!target || !target.closest) return false;
    return !!target.closest(
      'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-adwa-no-gesture]'
    );
  };

  window.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1 || ignored(event.target)) return reset();
      const touch = event.touches[0];
      const width = window.innerWidth || document.documentElement.clientWidth;
      start = {
        x: touch.clientX,
        y: touch.clientY,
        scroll: window.scrollY || document.documentElement.scrollTop || 0,
        edgeLeft: touch.clientX <= EDGE,
        edgeRight: touch.clientX >= width - EDGE,
        dx: 0,
        dy: 0
      };
      mode = null;
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'touchmove',
    (event) => {
      if (!start || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start.dx = dx;
      start.dy = dy;

      if (!mode) {
        if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (start.edgeLeft && dx > 0) mode = 'back';
          else if (start.edgeRight && dx < 0) mode = 'forward';
        } else if (start.scroll <= 2 && dy > 24 && Math.abs(dy) > Math.abs(dx) * 1.3) {
          mode = 'pull';
        }
      }

      if (mode && event.cancelable) event.preventDefault();
    },
    { capture: true, passive: false }
  );

  window.addEventListener(
    'touchend',
    () => {
      if (!start) return;
      const { dx, dy, scroll } = start;
      if (mode === 'back' || mode === 'forward') {
        if (Math.abs(dx) > TRIGGER) {
          ipcRenderer.send('page:gesture', { type: mode });
        }
      } else if (mode === 'pull') {
        if (dy > 110 && scroll <= 2) {
          ipcRenderer.send('page:gesture', { type: 'reload' });
        }
      }
      reset();
    },
    { capture: true, passive: true }
  );

  window.addEventListener('touchcancel', reset, { capture: true, passive: true });
}

installGestures();

// Chromium's built-in pull-to-refresh is disabled on Linux; tell pages not to
// rubber-band so our gesture feels native.
if (location.protocol === 'http:' || location.protocol === 'https:') {
  try {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        const style = document.createElement('style');
        style.textContent =
          'html{overscroll-behavior-y:contain}' +
          '::-webkit-scrollbar{width:0 !important;height:0 !important}';
        (document.head || document.documentElement).appendChild(style);
      },
      { once: true }
    );
  } catch {
    /* ignore */
  }
}
