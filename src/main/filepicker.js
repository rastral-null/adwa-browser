'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_ENTRIES = 600;
const MAX_FILES = 1000;
const MAX_FILE_BYTES = 128 * 1024 * 1024;
const MAX_TOTAL_BYTES = 384 * 1024 * 1024;

// A small built-in table: enough for the MIME type a page sees on the File and
// for the picker's icons, without pulling in an extra dependency.
const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.zip': 'application/zip',
  '.gz': 'application/gzip',
  '.tar': 'application/x-tar',
  '.7z': 'application/x-7z-compressed',
  '.rar': 'application/vnd.rar',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ogv': 'video/ogg',
  '.3gp': 'video/3gpp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.odt': 'application/vnd.oasis.opendocument.text',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.apk': 'application/vnd.android.package-archive',
  '.deb': 'application/vnd.debian.binary-package',
  '.rpm': 'application/x-rpm',
  '.appimage': 'application/octet-stream'
};

function mimeFor(name) {
  return MIME_BY_EXT[path.extname(String(name || '')).toLowerCase()] || 'application/octet-stream';
}

function kindFor(name, mime) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf' || mime.includes('word') || mime.includes('document') || mime.includes('sheet') || mime.includes('presentation')) return 'doc';
  if (mime.startsWith('text/')) return 'text';
  if (/zip|gzip|tar|7z|rar|x-rpm|debian|octet-stream/.test(mime)) return 'archive';
  return 'file';
}

// Parse an <input accept> string into something we can test file names with.
function parseAccept(accept) {
  const extensions = new Set();
  const mimes = new Set();
  const types = new Set();
  for (const raw of String(accept || '').split(',')) {
    const token = raw.trim().toLowerCase();
    if (!token) continue;
    if (token.startsWith('.')) {
      extensions.add(token);
    } else if (token.endsWith('/*')) {
      types.add(token.slice(0, -2));
    } else if (token.includes('/')) {
      mimes.add(token.split(';')[0].trim());
    }
  }
  return { extensions, mimes, types, empty: !extensions.size && !mimes.size && !types.size };
}

function isAccepted(name, spec) {
  if (spec.empty) return true;
  const ext = path.extname(name).toLowerCase();
  const mime = mimeFor(name);
  if (spec.extensions.has(ext)) return true;
  if (spec.mimes.has(mime)) return true;
  const slash = mime.indexOf('/');
  if (slash > 0 && spec.types.has(mime.slice(0, slash))) return true;
  return false;
}

function xdgUserDirs() {
  const dirs = {};
  try {
    const text = fs.readFileSync(path.join(os.homedir(), '.config', 'user-dirs.dirs'), 'utf8');
    for (const line of text.split('\n')) {
      const match = /^XDG_([A-Z_]+)_DIR="?([^"\n]+)"?/.exec(line.trim());
      if (!match) continue;
      const value = match[2].replace(/^\$HOME(?=\/|$)/, os.homedir());
      if (path.isAbsolute(value)) dirs[match[1].toLowerCase()] = value;
    }
  } catch {
    /* defaults below */
  }
  return dirs;
}

function places() {
  const home = os.homedir();
  const xdg = xdgUserDirs();
  const list = [
    { id: 'home', path: home },
    { id: 'pictures', path: xdg.pictures || path.join(home, 'Pictures') },
    { id: 'downloads', path: xdg.download || path.join(home, 'Downloads') },
    { id: 'documents', path: xdg.documents || path.join(home, 'Documents') },
    { id: 'videos', path: xdg.videos || path.join(home, 'Videos') },
    { id: 'music', path: xdg.music || path.join(home, 'Music') }
  ];
  const seen = new Set();
  const out = [];
  for (const place of list) {
    const resolved = path.resolve(place.path);
    if (seen.has(resolved)) continue;
    seen.add(resolved);
    try {
      if (fs.statSync(resolved).isDirectory()) out.push({ id: place.id, path: resolved });
    } catch {
      /* absent on this system */
    }
  }
  if (!out.length) out.push({ id: 'home', path: home });
  return out;
}

function startDirectory(accept, directory) {
  const all = places();
  const home = all[0].path;
  if (directory) return home;
  const imageOnly = parseAccept(accept);
  if (imageOnly.empty) {
    const downloads = all.find((p) => p.id === 'downloads');
    return downloads ? downloads.path : home;
  }
  if (imageOnly.types.has('image') && !imageOnly.extensions.size && !imageOnly.mimes.size) {
    const pictures = all.find((p) => p.id === 'pictures');
    if (pictures) return pictures.path;
  }
  return home;
}

function listDirectory(requestedPath, accept, directory) {
  const spec = parseAccept(accept);
  const placesList = places();
  let target = requestedPath ? path.resolve(String(requestedPath)) : startDirectory(accept, directory);
  let stat;
  try {
    stat = fs.statSync(target);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isDirectory()) {
    target = placesList[0].path;
    stat = fs.statSync(target);
  }

  const entries = [];
  let names = [];
  try {
    names = fs.readdirSync(target);
  } catch {
    names = [];
  }
  for (const name of names) {
    if (!name || name.startsWith('.')) continue;
    const full = path.join(target, name);
    let info;
    try {
      info = fs.lstatSync(full);
    } catch {
      continue;
    }
    if (info.isSymbolicLink()) {
      try {
        info = fs.statSync(full);
      } catch {
        continue;
      }
    }
    if (info.isDirectory()) {
      entries.push({ name, path: full, dir: true, size: 0, mtime: info.mtimeMs, ok: true, kind: 'folder' });
    } else if (info.isFile()) {
      const mime = mimeFor(name);
      entries.push({
        name,
        path: full,
        dir: false,
        size: info.size,
        mtime: info.mtimeMs,
        ok: isAccepted(name, spec),
        kind: kindFor(name, mime),
        mime
      });
    }
    if (entries.length >= MAX_ENTRIES * 2) break;
  }

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  entries.sort((a, b) => {
    if (a.dir !== b.dir) return a.dir ? -1 : 1;
    if (!a.dir && a.ok !== b.ok) return a.ok ? -1 : 1;
    return collator.compare(a.name, b.name);
  });

  const clipped = entries.slice(0, MAX_ENTRIES);
  return {
    path: target,
    name: path.basename(target) || target,
    parent: path.dirname(target) === target ? '' : path.dirname(target),
    places: placesList,
    entries: clipped,
    truncated: entries.length > clipped.length
  };
}

function walkDirectory(root) {
  const files = [];
  const walk = (dir, rel, depth) => {
    if (depth > 12 || files.length >= MAX_FILES) return;
    let names = [];
    try {
      names = fs.readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of names) {
      if (!name || name.startsWith('.')) continue;
      if (files.length >= MAX_FILES) return;
      const full = path.join(dir, name);
      let info;
      try {
        info = fs.lstatSync(full);
      } catch {
        continue;
      }
      if (info.isSymbolicLink()) continue;
      const relPath = rel ? `${rel}/${name}` : name;
      if (info.isDirectory()) {
        walk(full, relPath, depth + 1);
      } else if (info.isFile()) {
        files.push({ path: full, relativePath: relPath, name, size: info.size, mtime: info.mtimeMs });
      }
    }
  };
  walk(root, '', 0);
  return files;
}

async function readFiles(paths, { directory = false } = {}) {
  let names;
  if (directory) {
    names = walkDirectory(paths[0]);
  } else {
    names = paths.map((p) => ({ path: p, name: path.basename(p), relativePath: '' }));
  }
  if (!names.length) return { files: [] };
  const result = [];
  let total = 0;
  for (const item of names) {
    let info;
    try {
      info = fs.statSync(item.path);
    } catch {
      continue;
    }
    if (!info.isFile()) continue;
    if (info.size > MAX_FILE_BYTES || total + info.size > MAX_TOTAL_BYTES) {
      return { error: 'tooLarge' };
    }
    let data;
    try {
      data = await fs.promises.readFile(item.path);
    } catch {
      return { error: 'unreadable' };
    }
    total += data.length;
    result.push({
      name: item.name,
      relativePath: item.relativePath || '',
      mime: mimeFor(item.name),
      size: data.length,
      lastModified: Math.round(info.mtimeMs),
      data
    });
  }
  return { files: result };
}

module.exports = { listDirectory, readFiles, places };
