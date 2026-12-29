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
 *  - pull down at the top of a page  -> reload (with a progress indicator)
 */

/* Pull-to-refresh indicator: a small glass disc with a progress ring that
   fills as the page is pulled down, turns green and bumps at the trigger
   point (with a short vibration), then spins while the page reloads. */
const PULL_TRIGGER = 110;
let pullEl = null;
let pullRing = null;
let pullArrow = null;
let pullReady = false;
let pullHideTimer = null;

function ensurePullUi() {
  if (pullEl || !document.body) return;
  pullEl = document.createElement('div');
  pullEl.className = 'adwa-pull';
  pullEl.setAttribute('aria-hidden', 'true');
  pullEl.innerHTML =
    '<svg viewBox="0 0 46 46">' +
    '<circle class="adwa-pull-track" cx="23" cy="23" r="17.5" pathLength="100"/>' +
    '<circle class="adwa-pull-ring" cx="23" cy="23" r="17.5" pathLength="100"/>' +
    '</svg>' +
    '<svg class="adwa-pull-arrow" viewBox="0 0 24 24">' +
    '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>' +
    '</svg>';
  pullRing = pullEl.querySelector('.adwa-pull-ring');
  pullArrow = pullEl.querySelector('.adwa-pull-arrow');
  if (!document.getElementById('adwa-pull-style')) {
    const style = document.createElement('style');
    style.id = 'adwa-pull-style';
    style.textContent = [
      '.adwa-pull{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:50%;',
      'z-index:2147483647;width:46px;height:46px;margin-left:-23px;border-radius:50%;',
      'background:rgba(28,27,33,.86);box-shadow:0 6px 20px rgba(0,0,0,.35),0 1px 3px rgba(0,0,0,.3);',
      'opacity:0;transform:translateY(-64px) scale(.5);pointer-events:none;',
      'will-change:transform,opacity}',
      '.adwa-pull.adwa-pull-show{opacity:1;transform:translateY(0) scale(1)}',
      '.adwa-pull.adwa-pull-out{opacity:0;transform:translateY(-64px) scale(.5)}',
      '.adwa-pull.adwa-pull-show,.adwa-pull.adwa-pull-out{',
      'transition:transform .22s cubic-bezier(.22,.9,.28,1),opacity .16s ease}',
      '.adwa-pull>svg{position:absolute;inset:0;width:100%;height:100%}',
      '.adwa-pull-track{fill:none;stroke:rgba(255,255,255,.16);stroke-width:3}',
      '.adwa-pull-ring{fill:none;stroke:#78aeed;stroke-width:3;stroke-linecap:round;',
      'stroke-dasharray:100 100;stroke-dashoffset:100;',
      'transform:rotate(-90deg);transform-origin:50% 50%}',
      '.adwa-pull-arrow{fill:none;stroke:#c8c3d4;stroke-width:2.2;',
      'stroke-linecap:round;stroke-linejoin:round}',
      '.adwa-pull.adwa-pull-ready .adwa-pull-ring{stroke:#57c99a}',
      '.adwa-pull.adwa-pull-ready .adwa-pull-arrow{stroke:#57c99a}',
      '.adwa-pull.adwa-pull-ready{animation:adwa-pull-bump .2s cubic-bezier(.22,.9,.28,1)}',
      '.adwa-pull.adwa-pull-spin .adwa-pull-arrow{',
      'animation:adwa-pull-spin .8s linear infinite;transform:none !important}',
      '@keyframes adwa-pull-spin{to{transform:rotate(360deg)}}',
      '@keyframes adwa-pull-bump{50%{transform:translateY(0) scale(1.12)}}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }
  document.body.appendChild(pullEl);
}

function updatePullUi(dy) {
  ensurePullUi();
  if (!pullEl) return;
  if (pullHideTimer) {
    clearTimeout(pullHideTimer);
    pullHideTimer = null;
  }
  const progress = Math.max(0, Math.min(dy / PULL_TRIGGER, 1));
  pullRing.style.strokeDashoffset = String(100 - progress * 100);
  pullArrow.style.transform = `rotate(${progress * 180}deg)`;
  const ready = progress >= 1;
  if (ready !== pullReady) {
    pullReady = ready;
    pullEl.classList.toggle('adwa-pull-ready', ready);
    // A short buzz marks the exact point where letting go reloads.
    try {
      if (ready && navigator.vibrate) navigator.vibrate(12);
    } catch {
      /* ignore */
    }
  }
  pullEl.classList.add('adwa-pull-show');
  pullEl.classList.remove('adwa-pull-out');
}

function finishPullUi(fire) {
  if (!pullEl) return;
  if (pullHideTimer) clearTimeout(pullHideTimer);
  if (fire) pullEl.classList.add('adwa-pull-spin');
  else {
    pullEl.classList.remove('adwa-pull-show');
    pullEl.classList.add('adwa-pull-out');
  }
  pullHideTimer = setTimeout(() => {
    if (pullEl) pullEl.remove();
    pullEl = null;
    pullRing = null;
    pullArrow = null;
    pullReady = false;
    pullHideTimer = null;
  }, fire ? 450 : 260);
}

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

      if (mode === 'pull') updatePullUi(Math.max(0, dy));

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
        const fire = dy > 110 && scroll <= 2;
        finishPullUi(fire);
        if (fire) {
          ipcRenderer.send('page:gesture', { type: 'reload' });
        }
      }
      reset();
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'touchcancel',
    () => {
      if (mode === 'pull') finishPullUi(false);
      reset();
    },
    { capture: true, passive: true }
  );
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
