// Generates build/icon.ico (16..256 px) and build/icon.png (512 px) without any external deps.
// Pure-JS rasterizer + PNG/ICO encoder so icon generation works offline.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'build');
fs.mkdirSync(outDir, { recursive: true });

function clamp(v, a = 0, b = 1) { return v < a ? a : v > b ? b : v; }
function smooth(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }

// Signed distance to a rounded rectangle centered at (cx, cy)
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(qx, qy), 0) - r;
}

function insidePolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0]; const yi = pts[i][1];
    const xj = pts[j][0]; const yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function sdPolygon(px, py, pts) {
  // approximate signed distance: negative inside
  let inside = insidePolygon(px, py, pts);
  let min = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = pts[j][0]; const ay = pts[j][1];
    const bx = pts[i][0]; const by = pts[i][1];
    const vx = bx - ax; const vy = by - ay;
    const wx = px - ax; const wy = py - ay;
    const t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy || 1));
    const dx = px - (ax + t * vx); const dy = py - (ay + t * vy);
    const d = Math.hypot(dx, dy);
    if (d < min) min = d;
  }
  return inside ? -min : min;
}

function over(dst, r, g, b, a, x, y, w) {
  if (a <= 0) return;
  const i = (y * w + x) * 4;
  const da = dst[i + 3] / 255;
  const oa = a + da * (1 - a);
  if (oa <= 0) return;
  dst[i] = Math.round((r * a + dst[i] * da * (1 - a)) / oa);
  dst[i + 1] = Math.round((g * a + dst[i + 1] * da * (1 - a)) / oa);
  dst[i + 2] = Math.round((b * a + dst[i + 2] * da * (1 - a)) / oa);
  dst[i + 3] = Math.round(oa * 255);
}

function render(size, SS = 4) {
  const S = size * SS;
  const out = new Uint8ClampedArray(size * size * 4);
  const acc = new Float32Array(size * size * 4);

  // geometry in 0..1024 space
  const scale = 1024 / S;
  const chip = { cx: 512, cy: 512, hw: 268, hh: 268, r: 104 };
  const pins = [];
  const pinW = 64, pinL = 78;
  for (const c of [332, 512, 692]) {
    pins.push({ cx: c, cy: 512 - 268 - pinL / 2 + 6, hw: pinW / 2, hh: pinL / 2 + 8, r: 22 }); // top
    pins.push({ cx: c, cy: 512 + 268 + pinL / 2 - 6, hw: pinW / 2, hh: pinL / 2 + 8, r: 22 }); // bottom
    pins.push({ cx: 512 - 268 - pinL / 2 + 6, cy: c, hw: pinL / 2 + 8, hh: pinW / 2, r: 22 }); // left
    pins.push({ cx: 512 + 268 + pinL / 2 - 6, cy: c, hw: pinL / 2 + 8, hh: pinW / 2, r: 22 }); // right
  }
  const bolt = [
    [560, 292], [378, 548], [492, 548], [452, 732], [650, 456], [528, 456],
  ];

  for (let sy = 0; sy < S; sy++) {
    for (let sx = 0; sx < S; sx++) {
      const x = (sx + 0.5) * scale;
      const y = (sy + 0.5) * scale;
      // background rounded square with diagonal gradient (#2563eb -> #06b6d4)
      const dBg = sdRoundRect(x, y, 512, 512, 480, 480, 200);
      if (dBg > 2) continue;
      const bgA = clamp(0.5 - dBg / 2);
      const t = clamp((x + y) / 2048);
      const r0 = 37 + (6 - 37) * t;
      const g0 = 99 + (182 - 99) * t;
      const b0 = 235 + (212 - 235) * t;
      const px = sx / SS | 0;
      const py = sy / SS | 0;
      const idx = (py * size + px) * 4;

      // compose pixel color (straight alpha) then accumulate
      let cr = 0, cg = 0, cb = 0, ca = 0;
      const blend = (r, g, b, a) => {
        if (a <= 0) return;
        const oa = a + ca * (1 - a);
        if (oa <= 0) return;
        cr = (r * a + cr * ca * (1 - a)) / oa;
        cg = (g * a + cg * ca * (1 - a)) / oa;
        cb = (b * a + cb * ca * (1 - a)) / oa;
        ca = oa;
      };
      blend(r0, g0, b0, bgA);

      // subtle inner highlight ring
      const ring = Math.abs(sdRoundRect(x, y, 512, 512, 448, 448, 176)) - 3;
      blend(255, 255, 255, clamp(0.5 - ring / 4) * 0.16);

      // pins
      for (const p of pins) {
        const d = sdRoundRect(x, y, p.cx, p.cy, p.hw, p.hh, p.r);
        blend(226, 244, 255, clamp(0.5 - d / 2) * 0.95);
      }
      // chip body (deep navy)
      const dBody = sdRoundRect(x, y, chip.cx, chip.cy, chip.hw, chip.hh, chip.r);
      blend(11, 18, 34, clamp(0.5 - dBody / 2) * 0.97);
      // chip inner border glow
      const dEdge = Math.abs(dBody + 12) - 5;
      blend(56, 189, 248, clamp(0.5 - dEdge / 2) * 0.85);

      // lightning bolt (white with slight cyan tint)
      const dBolt = sdPolygon(x, y, bolt);
      blend(248, 252, 255, clamp(0.5 - dBolt / 2));

      // accumulate premultiplied
      acc[idx] += cr * ca;
      acc[idx + 1] += cg * ca;
      acc[idx + 2] += cb * ca;
      acc[idx + 3] += ca;
    }
  }
  const n = SS * SS;
  for (let i = 0; i < size * size; i++) {
    const a = acc[i * 4 + 3] / n;
    const o = i * 4;
    if (a > 0) {
      out[o] = Math.round(acc[i * 4] / n / a);
      out[o + 1] = Math.round(acc[i * 4 + 1] / n / a);
      out[o + 2] = Math.round(acc[i * 4 + 2] / n / a);
      out[o + 3] = Math.round(a * 255);
    }
  }
  return Buffer.from(out.buffer);
}

// ---- PNG encoder ----
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodePng(rgba, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = new Map();
for (const s of sizes) pngs.set(s, encodePng(render(s, s <= 32 ? 8 : 4), s, s));
fs.writeFileSync(path.join(outDir, 'icon.png'), encodePng(render(512, 2), 512, 512));

// ---- ICO (PNG-compressed entries) ----
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
const entries = [];
let offset = 6 + 16 * sizes.length;
for (const s of sizes) {
  const data = pngs.get(s);
  const e = Buffer.alloc(16);
  e[0] = s >= 256 ? 0 : s;
  e[1] = s >= 256 ? 0 : s;
  e[2] = 0; e[3] = 0;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(data.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += data.length;
  entries.push(e);
}
const ico = Buffer.concat([header, ...entries, ...[...sizes].map((s) => pngs.get(s))]);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);
console.log('icon generated:', path.join(outDir, 'icon.ico'), ico.length, 'bytes;', path.join(outDir, 'icon.png'));
