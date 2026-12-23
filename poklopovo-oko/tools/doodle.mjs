#!/usr/bin/env node
// Dokreslí drobnosti, které se z kreseb vyříznout nedají — jablko a duši.
// Barvy jsou vzaté ze stromu života (IMG_1765), čára je schválně roztřesená,
// aby to sedlo k ručním kresbám. Až děti nakreslí vlastní, stačí přepsat PNG.
//
//   node tools/doodle.mjs
import { execFileSync } from 'node:child_process';

const S = 128, C = S / 2;
const noise = (x, y) => {                       // levný šum, ať to není hladké
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const write = (name, px) => {
  const buf = Buffer.alloc(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const c = px(x, y), i = (y * S + x) * 4;
    buf[i] = c[0]; buf[i+1] = c[1]; buf[i+2] = c[2]; buf[i+3] = c[3];
  }
  execFileSync('ffmpeg', ['-v','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-s',`${S}x${S}`,'-i','-','-frames:v','1',name], { input: buf });
  console.log(name);
};

// --- jablko: vlnitý kruh, červená ze stromu, hnědá stopka ---
const RED = [182, 84, 89], DARK = [120, 44, 50], STEM = [110, 78, 58];
write('assets/jablko.png', (x, y) => {
  const dx = x - C, dy = y - C + 6;
  const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
  const r = 44 * (1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2));
  // stopka
  const sx = x - C - 3, sy = y - 22;
  if (sy > -16 && sy < 10 && Math.abs(sx + sy * 0.35) < 3.5) return [...STEM, 255];
  if (d > r + 3) return [0, 0, 0, 0];
  if (d > r - 3.5) return [...DARK, 255];                       // obrys
  const n = noise(x >> 1, y >> 1) * 34 - 17;                    // pastelková nerovnost
  const lit = Math.max(0, 1 - Math.hypot(dx + 13, dy + 15) / 30) * 55;  // odlesk
  return [
    Math.min(255, RED[0] + n + lit),
    Math.min(255, RED[1] + n + lit),
    Math.min(255, RED[2] + n + lit), 255];
});

// --- duše: vlnitý obláček se svitem, tyrkysová ze stromu ---
const SOUL = [114, 182, 183];
write('assets/duse.png', (x, y) => {
  const dx = x - C, dy = y - C + 4;
  const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
  const r = 27 * (1 + 0.07 * Math.sin(3 * a) + 0.05 * Math.sin(5 * a + 1));
  const core = Math.max(0, 1 - d / r);
  const ty = dy - 15;                                  // ocásek pod obláčkem
  const bend = Math.sin(ty * 0.05) * 6;
  const tw = 8 * (1 - ty / 44);
  const tail = (ty > 0 && ty < 44 && tw > 0)
    ? Math.max(0, 1 - Math.abs(dx - bend) / tw) * (1 - ty / 44) : 0;
  const halo = Math.max(0, 0.55 - d / 70);             // svit do okolí
  const v = Math.max(core, tail * 0.85, halo);
  if (v <= 0.03) return [0, 0, 0, 0];
  const n = noise(x >> 1, y >> 1) * 0.16 + 0.92;
  const glow = 90 * Math.min(1, v * 1.3);
  return [
    Math.min(255, SOUL[0] * n + glow),
    Math.min(255, SOUL[1] * n + glow * 0.7),
    Math.min(255, SOUL[2] * n + glow * 0.7),
    Math.round(255 * Math.min(1, v * 1.6))];
});
