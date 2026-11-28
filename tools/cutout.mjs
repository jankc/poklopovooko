#!/usr/bin/env node
// Vystřihne kresby z fotky papíru.
//
// Papír spojený s okrajem fotky se zprůhlední. Co je uzavřené obrysem, zůstane.
// Každý samostatný kus (postava, nestvůra, předmět) se uloží zvlášť, oříznutý natěsno.
//
//   node tools/cutout.mjs sources/IMG_1765.jpeg assets/strom
//   node tools/cutout.mjs sources/IMG_1764.jpeg assets/poklop --crop 865:1215:48:42
//
// Volby:
//   --bri N     co je tmavší než N, je kresba (výchozí 150 = jen liner, ne pastelka)
//   --sat N     co je sytější než N, je taky kresba (výchozí 100 = barvy ignorovat)
//   --close N   zacelí mezery v obrysu do N px (výchozí 0; zvyš, když je kresba děravá,
//               ale sleduj, ať se nespojí dvě postavy, co se dotýkají)
//   --rim N     bílý lem kolem kresby jako u nálepky (výchozí 2)
//   --min N     kusy menší než N % plochy se zahodí (výchozí 0.4)
//   --max N     uložit nejvýše N největších kusů (výchozí 8)
//   --crop W:H:X:Y   nejdřív oříznout — nutné, když je kolem papíru vidět tmavý stůl
//   --pick R,G,B     místo obrysu brát kresbu podle BARVY (pro pastelku bez obrysu,
//                    třeba jablka a duše); --tol N povolená odchylka, výchozí 45
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf('--' + name);
  return i < 0 ? dflt : args[i + 1];
};
const [inPath, prefix] = args.filter((a, i) =>
  !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!inPath || !prefix) {
  console.error('použití: node tools/cutout.mjs <fotka> <předpona-výstupu> [volby]');
  process.exit(1);
}
const BRI = +flag('bri', 150), SAT = +flag('sat', 100), CLOSE = +flag('close', 0);
const RIM = +flag('rim', 2), MIN = +flag('min', 0.4), MAX = +flag('max', 8);
const CROP = flag('crop', null);
const PICK = flag('pick', null)?.split(',').map(Number), TOL = +flag('tol', 45);

const ff = (a, opts = {}) => execFileSync('ffmpeg', ['-v', 'error', ...a], opts);
const probe = p => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p]).toString().trim().split(',').map(Number);

let src = inPath;
if (CROP) { src = '/tmp/cutout-crop.png'; ff(['-y', '-i', inPath, '-vf', `crop=${CROP}`, '-frames:v', '1', src]); }
const [w, h] = probe(src);
const n = w * h;
const raw = ff(['-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 30 });

// 1. co je kresba — buď tmavý obrys, nebo (s --pick) daná barva
const ink = new Uint8Array(n);
for (let i = 0; i < n; i++) {
  const r = raw[i * 4], g = raw[i * 4 + 1], b = raw[i * 4 + 2];
  ink[i] = PICK
    ? ((Math.abs(r - PICK[0]) + Math.abs(g - PICK[1]) + Math.abs(b - PICK[2])) / 3 <= TOL ? 1 : 0)
    : (((r + g + b) / 3 < BRI || Math.max(r, g, b) - Math.min(r, g, b) > SAT) ? 1 : 0);
}

// posun hranice o `times` px: want=1 roztáhnout, want=0 stáhnout
const grow = (src, times, want) => {
  let cur = src;
  for (let t = 0; t < times; t++) {
    const out = cur.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (cur[i] === want) continue;
      if (cur[i-1] === want || cur[i+1] === want || cur[i-w] === want || cur[i+w] === want) out[i] = want;
    }
    cur = out;
  }
  return cur;
};

// 2. papír spojený s okrajem = pozadí; uzavřené plochy uvnitř zůstanou
const blocked = CLOSE ? grow(ink, CLOSE, 1) : ink;
const bg = new Uint8Array(n), q = new Int32Array(n);
let qh = 0, qt = 0;
const push = i => { if (!blocked[i] && !bg[i]) { bg[i] = 1; q[qt++] = i; } };
for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
while (qh < qt) {
  const i = q[qh++], x = i % w, y = (i / w) | 0;
  if (x > 0) push(i - 1); if (x < w - 1) push(i + 1);
  if (y > 0) push(i - w); if (y < h - 1) push(i + w);
}
let obj = new Uint8Array(n);
for (let i = 0; i < n; i++) obj[i] = bg[i] ? 0 : 1;
if (CLOSE) obj = grow(obj, CLOSE, 0);          // ztloustnutí zpět

// 3. rozdělit na samostatné kusy
const lab = new Int32Array(n).fill(-1);
const parts = [];
for (let s = 0; s < n; s++) {
  if (!obj[s] || lab[s] >= 0) continue;
  const id = parts.length;
  let qh2 = 0, qt2 = 0; lab[s] = id; q[qt2++] = s;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  while (qh2 < qt2) {
    const i = q[qh2++], x = i % w, y = (i / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    const vis = j => { if (obj[j] && lab[j] < 0) { lab[j] = id; q[qt2++] = j; } };
    if (x > 0) vis(i - 1); if (x < w - 1) vis(i + 1);
    if (y > 0) vis(i - w); if (y < h - 1) vis(i + w);
  }
  parts.push({ id, size: qt2, x0, y0, x1, y1 });
}
parts.sort((a, b) => b.size - a.size);

// 4. uložit každý kus zvlášť, oříznutý natěsno
mkdirSync(dirname(prefix), { recursive: true });
let saved = 0;
for (const p of parts) {
  if (saved >= MAX || 100 * p.size / n < MIN) break;
  let mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = lab[i] === p.id ? 1 : 0;
  if (RIM) mask = grow(mask, RIM, 1);                 // bílý lem jako u nálepky
  const pad = RIM + 2;
  const x0 = Math.max(0, p.x0 - pad), y0 = Math.max(0, p.y0 - pad);
  const cw = Math.min(w - 1, p.x1 + pad) - x0 + 1, ch = Math.min(h - 1, p.y1 + pad) - y0 + 1;
  const out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const si = ((y0 + y) * w + (x0 + x)) * 4, di = (y * cw + x) * 4;
    out[di] = raw[si]; out[di + 1] = raw[si + 1]; out[di + 2] = raw[si + 2];
    out[di + 3] = mask[(y0 + y) * w + (x0 + x)] ? 255 : 0;
  }
  const file = `${prefix}-${++saved}.png`;
  ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cw}x${ch}`, '-i', '-', '-frames:v', '1', file],
    { input: out, maxBuffer: 1 << 30 });
  console.log(`${file}  ${cw}x${ch} px  ${(100 * p.size / n).toFixed(1)} % plochy listu`);
}
if (!saved) console.log('nic nenalezeno — zkus nižší --min nebo vyšší --bri');
