'use strict';

(function () {
  const ICONS = {
    back: '<path d="m15 18-6-6 6-6"/>',
    forward: '<path d="m9 18 6-6-6-6"/>',
    reload:
      '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v5h-5"/>',
    stop: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    tabs:
      '<rect x="3" y="7" width="14" height="14" rx="2.5"/><path d="M7 7V5.5A1.5 1.5 0 0 1 8.5 4H19a2 2 0 0 1 2 2v10.5a1.5 1.5 0 0 1-1.5 1.5H17"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.4-4.4"/>',
    lock:
      '<rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    globe:
      '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5a15 15 0 0 1 4 9.5 15 15 0 0 1-4 9.5 15 15 0 0 1-4-9.5 15 15 0 0 1 4-9.5Z"/>',
    shield: '<path d="M12 21.5s7.5-3.7 7.5-9.5V5.6L12 2.5 4.5 5.6V12c0 5.8 7.5 9.5 7.5 9.5Z"/><path d="m9 12 2 2 4-4"/>',
    'shield-off':
      '<path d="M12 21.5s7.5-3.7 7.5-9.5V5.6L12 2.5 4.5 5.6V12c0 5.8 7.5 9.5 7.5 9.5Z"/><path d="m9.5 9.5 5 5M14.5 9.5l-5 5"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    bookmark: '<path d="m18.5 21-6.5-4.7L5.5 21V5.8A2.3 2.3 0 0 1 7.8 3.5h8.4a2.3 2.3 0 0 1 2.3 2.3Z"/>',
    'bookmark-filled':
      '<path fill="currentColor" stroke="none" d="m18.5 21-6.5-4.7L5.5 21V5.8A2.3 2.3 0 0 1 7.8 3.5h8.4a2.3 2.3 0 0 1 2.3 2.3Z"/>',
    download: '<path d="M21 15v3.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V15"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M12 15V3"/>',
    settings:
      '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3"/><path d="M14 2v4M8 10v4M16 18v4"/>',
    find: '<circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.4-4.4"/><path d="M8 11h6M11 8v6"/>',
    desktop:
      '<rect x="2.5" y="3.5" width="19" height="13.5" rx="2.2"/><path d="M8.5 21h7M12 17v4"/>',
    book: '<path d="M2.5 4.5h6a4 4 0 0 1 3.5 2 4 4 0 0 1 3.5-2h6v14.8h-5.4a3.6 3.6 0 0 0-3.1 1.7 3.6 3.6 0 0 0-3.1-1.7H2.5Z"/><path d="M12 6.5v14"/>',
    trash: '<path d="M3.5 6.5h17M18.5 6.5V20a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V6.5"/><path d="M8 6.5V4.2A1.7 1.7 0 0 1 9.7 2.5h4.6A1.7 1.7 0 0 1 16 4.2v2.3"/><path d="M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/>',
    paste: '<path d="M9 3.5h6v3H9Z"/><path d="M9 5H6.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H15"/><path d="M8.5 12.5h7M8.5 16.5h5"/>',
    selectAll: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M8.5 8.5h7v7h-7Z"/>',
    save: '<path d="M21 15v3.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V15"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M12 15V3"/>',
    mask: '<path d="M3 12c0-4.4 4-7 9-7s9 2.6 9 7-4 7-9 7-9-2.6-9-7Z"/><path d="M7.5 11.5c0 1.3 1 2.2 2.3 2.2M14.2 13.7c1.3 0 2.3-.9 2.3-2.2"/><path d="M9.8 13.7c.6.9 1.3 1.4 2.2 1.4s1.6-.5 2.2-1.4"/>',
    check: '<path d="m20 6.5-11 11-5-5"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 16.5V12M12 8h.01"/>',
    home: '<path d="m3 10 9-7.5 9 7.5v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12.5h6V22"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    external: '<path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 1.5v2.2M12 20.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M1.5 12h2.2M20.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>',
    moon: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"/>',
    auto: '<circle cx="12" cy="12" r="9.5"/><path fill="currentColor" stroke="none" d="M12 2.5a9.5 9.5 0 0 1 0 19Z"/>',
    dot: '<circle cx="12" cy="12" r="8" fill="currentColor" stroke="none"/>',
    layers:
      '<path d="m12 3.5 9 4.5-9 4.5L3 8Z"/><path d="m4.7 12 7.3 3.7L19.3 12"/><path d="m4.7 16.5 7.3 3.7 7.3-3.7"/>',
    private:
      '<path d="M12 3 4 6.5V12c0 5.2 4 8.5 8 9.8 4-1.3 8-4.6 8-9.8V6.5Z"/><path d="M9.4 10.4c.9-.7 2-.7 2.9 0M11.7 10.4c.9-.7 2-.7 2.9 0"/><path d="M10.5 13.4c.5.5 1 .8 1.5.8s1-.3 1.5-.8"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v5h-5"/>',
    play: '<path d="m7 4 12 8-12 8Z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    tag: '<path d="M20.6 12.6 12 21.2a2 2 0 0 1-2.8 0L2.8 14.8a2 2 0 0 1 0-2.8L11.4 3.4a2 2 0 0 1 1.4-.6h6.4a2 2 0 0 1 2 2v6.4a2 2 0 0 1-.6 1.4Z"/><circle cx="16.5" cy="7.5" r="1.4"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.6"/><path d="M10.5 18.6h3"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    share: '<path d="M12 3v12"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    folder:
      '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4l2 2.5h7A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z"/>',
    file: '<path d="M6.5 2.5h7l4.5 4.5v13a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5Z"/><path d="M13.5 2.5V7H18"/>',
    image:
      '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15.5-4.5-4.5L6 20"/>',
    video:
      '<rect x="2.5" y="5" width="13" height="14" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
    audio:
      '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'
  };

  window.icon = function icon(name, className = '') {
    const body = ICONS[name] || ICONS.globe;
    const cls = className ? ` class="${className}"` : '';
    return `<svg${cls} viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
  };
})();
