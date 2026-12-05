// Generates the Adwa app icon: an Adwaita-blue squircle with a white "A" and a
// subtle globe ring. Pure node (zlib only), no external dependencies.
//   node scripts/make-icon.js
// Outputs build/icon.png (1024x1024) and build/icon.svg.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 1024;
const build = path.join(__dirname, '..', 'build');
fs.mkdirSync(build, { recursive: true });

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Signed distance to a rounded square (squircle-ish).
function sdRoundRect(px, py, half, radius) {
  const qx = Math.abs(px) - half + radius;
  const qy = Math.abs(py) - half + radius;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
}

// Distance from a point to the "A" glyph strokes (in a 0..1 unit box).
function glyphSDF(x, y) {
  const left = { x: 0.5, y: 0.16 };
  const right = { x: 0.82, y: 0.84 };
  const l2 = { x: 0.5, y: 0.16 };
  const r2 = { x: 0.18, y: 0.84 };
  const bar = { a: { x: 0.31, y: 0.615 }, b: { x: 0.69, y: 0.615 } };

  const seg = (p, a, b) => {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const wx = p.x - a.x;
    const wy = p.y - a.y;
    const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy)));
    return Math.hypot(wx - vx * t, wy - vy * t);
  };

  const p = { x, y };
  const stroke = 0.062;
  const d = Math.min(seg(p, left, right), seg(p, l2, r2), seg(p, bar.a, bar.b) + 0.01);
  return d - stroke;
}

const pixels = Buffer.alloc(SIZE * SIZE * 4);
const cx = SIZE / 2;
const cy = SIZE / 2;
const half = SIZE * 0.5 - SIZE * 0.012;
const radius = SIZE * 0.235;

for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    const px = x + 0.5 - cx;
    const py = y + 0.5 - cy;
    const sd = sdRoundRect(px, py, half, radius);
    const alpha = 1 - smoothstep(-1.2, 1.2, sd);
    const idx = (y * SIZE + x) * 4;
    if (alpha <= 0) {
      pixels[idx + 3] = 0;
      continue;
    }

    // Diagonal gradient: light blue -> GNOME blue.
    const t = Math.min(1, Math.max(0, (px / SIZE + py / SIZE) * 0.5 + 0.5));
    let r = lerp(0x62, 0x1c, t);
    let g = lerp(0xa0, 0x71, t);
    let b = lerp(0xea, 0xd8, t);

    // Soft top highlight.
    const hy = (y / SIZE - 0.1) / 0.45;
    const gloss = Math.max(0, 1 - Math.abs(hy)) ** 2 * 0.12;
    r = lerp(r, 255, gloss);
    g = lerp(g, 255, gloss);
    b = lerp(b, 255, gloss);

    // Globe ring motif.
    const nx = px / half;
    const ny = py / half;
    const ringR = 0.62;
    const dist = Math.hypot(nx, ny);
    const ring = Math.max(0, 1 - Math.abs(dist - ringR) / 0.012) * 0.11;
    const latitude = Math.max(0, 1 - Math.abs(Math.hypot(nx / 0.92, ny / 0.34) - 1) / 0.02) * 0.07;
    const meridian = Math.max(0, 1 - Math.abs(Math.hypot(nx / 0.34, ny / 0.92) - 1) / 0.02) * 0.07;

    // Glyph.
    const gx = (x / SIZE - 0.08) / 0.84;
    const gy = (y / SIZE - 0.05) / 0.9;
    const glyph = 1 - smoothstep(-0.004, 0.004, glyphSDF(gx, gy));

    const white = Math.min(1, ring + latitude + meridian);
    r = lerp(r, 255, white);
    g = lerp(g, 255, white);
    b = lerp(b, 255, white);

    // Drop shadow under the glyph for depth.
    const shadow = (1 - smoothstep(-0.03, 0.004, glyphSDF(gx - 0.012, gy - 0.012))) * 0.18;
    r = lerp(r, 10, shadow * (1 - glyph));
    g = lerp(g, 40, shadow * (1 - glyph));
    b = lerp(b, 90, shadow * (1 - glyph));

    r = lerp(r, 255, glyph);
    g = lerp(g, 255, glyph);
    b = lerp(b, 255, glyph);

    // Inner edge darkening for the squircle rim.
    const rim = smoothstep(-10, 0, sd) * 0.12;
    r = lerp(r, 10, rim);
    g = lerp(g, 40, rim);
    b = lerp(b, 90, rim);

    pixels[idx] = Math.round(r);
    pixels[idx + 1] = Math.round(g);
    pixels[idx + 2] = Math.round(b);
    pixels[idx + 3] = Math.round(alpha * 255);
  }
}

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y += 1) {
  raw[y * (SIZE * 4 + 1)] = 0;
  pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);

fs.writeFileSync(path.join(build, 'icon.png'), png);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#62a0ea"/>
      <stop offset="0.55" stop-color="#3584e4"/>
      <stop offset="1" stop-color="#1c71d8"/>
    </linearGradient>
  </defs>
  <rect x="12" y="12" width="1000" height="1000" rx="240" fill="url(#g)"/>
  <g fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="10">
    <circle cx="512" cy="512" r="317"/>
    <ellipse cx="512" cy="512" rx="292" ry="108"/>
    <ellipse cx="512" cy="512" rx="108" ry="292"/>
  </g>
  <path d="M512 284 L774 730 M512 284 L250 730 M359 646 L665 646" fill="none" stroke="#fff" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
fs.writeFileSync(path.join(build, 'icon.svg'), svg);
console.log('icon written');
