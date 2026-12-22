// Hrdinka, její duch a kostrči. Modelují se desetkrát větší a pak se zmenší, ať stačí stejná síť jako na obra.
import * as THREE from '../vendor/three.module.js';
import { sit, sum, spoj, kvadr, kuzel, plynule, mix } from './telo.js';

import { MODELY } from './modely.js';
import { slej } from './kulisy.js';

const { abs, min, max, hypot, sin, PI, atan2 } = Math;
const rgb = h => new THREE.Color(h).toArray();
const PLET = rgb(0xf2b48c), TVAR = rgb(0xe58a78), VLASY = rgb(0x6b2f1c), VLASYS = rgb(0xb8602e), CEPICE = rgb(0xc9a92c), CEPICET = rgb(0x8a7020), TILKO = rgb(0x4caf3c), KALHOTY = [0x2f6b34, 0x6d8f3a, 0x24483a, 0x7a6a3a].map(rgb), BOTA = rgb(0x2a2430), OPASEK = rgb(0xe8e0cc), MODRA = rgb(0x2f62c8), KOST = rgb(0xf1e8d2), KOSTT = rgb(0x9a8468);
const st = (b, s) => [b[0] * s, b[1] * s, b[2] * s, 1]; // čtvrtá složka je tu průhlednost
const mixB = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
/** Předmět ze Sculty jako jedna síť s barvami v bodech. */
export const model = jmeno => slej(MODELY[jmeno].map(({ barva, p, n, i }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.length / 3 }, () => [...barva, 0]).flat(), 4));
  g.setIndex(i);
  return g;
}));
const tvaruj = (d, meze, h, barva) => sit(d, meze, h, (x, y, z, nx, ny, nz, stin) => st(barva(x, y, z, nx, ny, nz), 0.45 + 0.55 * stin)).scale(0.1, 0.1, 0.1);
const elipsa = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c); return k * (k - 1) / (hypot(x / a / a, y / b / b, z / c / c) || 1); };
const okoTex = () => { // velké lesklé oči z kresby
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 160 }), g = c.getContext('2d');
  const el = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  el(64, 84, 58, 72, '#241414'); el(64, 90, 50, 62, '#fff'); el(64, 92, 38, 52, '#5a2c18'); el(64, 100, 34, 40, '#a35a2a'); el(64, 92, 20, 30, '#150c0c'); el(48, 68, 13, 17, '#fff'); el(80, 112, 7, 9, '#fff');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

export function hrdinka() {
  const g = new THREE.Group(), latka = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0x141420 });
  const kus = (geo, rodic, mat = latka) => { const t = new THREE.Mesh(geo, mat); t.castShadow = t.receiveShadow = true; rodic.add(t); return t; };
  // Trup: tílko, bílý opasek, boky; střed v 0.92 m.
  const trup = kus(tvaruj((x, y, z) => {
    const d = spoj(kuzel(x, y, z * 1.25, 0, 0.4, 0, 0, 2.6, 0, 1.5, 1.75), kuzel(x, y, z * 1.15, 0, -2.2, 0, 0, -1.4, 0, 1.95, 1.6), 1);
    return spoj(spoj(d, kuzel(abs(x), y, z, 0, 3, 0, 2, 2.8, 0, 0.9, 0.75), 0.5), kuzel(x, y, z, 0, 3, 0, 0, 4.4, 0.1, 0.75, 0.7), 0.4);
  }, [[-3.4, -4.6, -2.6], [3.4, 5.2, 2.6]], 0.24, (x, y, z) => {
    if (abs(x) > 1.75 && y > 1.8 || y > 3.45 - 0.5 * plynule(0.2, 1.2, z)) return PLET;
    if (abs(z + x * 0.0) > 0.6 && z < 0 && abs(y - 1.4 - x) < 0.35) return MODRA; // popruh meče
    return y > -0.7 ? mixB(TILKO, KALHOTY[0], 0.4 * sum(x, y, z)) : y > -1.35 ? (y > -1 ? PLET : OPASEK) : KALHOTY[Math.floor(sum(x * 1.1, y * 1.1, z * 1.1) * 3.99)];
  }), g);
  trup.position.y = 0.92;

  // Hlava: velká a kulatá, vlasy do stran a žlutá čepice; střed v 1.58 m.
  const hlava = new THREE.Group();
  hlava.position.y = 1.58;
  g.add(hlava);
  kus(tvaruj((x, y, z) => min(spoj(elipsa(x, y, z, 2.75, 2.6, 2.5), elipsa(x, y + 1.3, z - 0.4, 1.8, 1.5, 1.8), 0.8), hypot(x, y + 0.75, z - 2.4) - 0.24), [[-3.4, -3.6, -3.2], [3.4, 3.2, 3.4]], 0.24,
    (x, y, z) => abs(abs(x) - 1.6) < 0.6 && abs(y + 1) < 0.45 && z > 0 ? mixB(PLET, TVAR, 0.55) : PLET), hlava);
  kus(tvaruj((x, y, z) => {
    let d = max(elipsa(x, y - 0.35, z + 0.35, 3.3, 3, 3), -elipsa(x + 0.3, y + 1, z - 2.6, 2.45, 2.7, 2.6));
    for (const [px, py, pz, r] of [[4.6, -2.3, -0.6, 1], [4.9, -0.7, -1, 0.9], [3.6, -3.4, -1.2, 1.1], [1.4, -3.9, -2.4, 1.2]])
      d = spoj(d, kuzel(abs(x), y, z, px * 0.45, py * 0.35 + 0.4, pz, px, py, pz, r * 1.35, 0.12), 0.5);
    for (const [ax, bx, by] of [[-0.6, 2.3, 0.4], [-1, 0.7, 0.8], [-1.4, -2.4, 0.4]]) d = spoj(d, kuzel(x, y, z, ax, 1.5, 2.1, bx, by, 2.75, 0.6, 0.12), 0.3); // ofina
    return d + 0.16 * sin(atan2(x, z) * 16 + y);
  }, [[-5.6, -4.6, -4.4], [5.6, 4, 3.8]], 0.24, (x, y, z) => mixB(VLASY, VLASYS, sum(x * 1.6, y * 0.6, z * 1.6))), hlava);
  kus(tvaruj((x, y, z) => min(max(elipsa(x, y - 0.9, z + 0.25, 3.55, 3.1, 3.4), -(y - 1.5)), hypot(max(abs(hypot(x, z + 0.25) - 3.4) - 0.1, 0), max(abs(y - 1.6) - 0.35, 0)) - 0.3) + 0.09 * sin(atan2(x, z + 0.25) * 26),
    [[-4.4, 0.6, -4.6], [4.4, 4.6, 4.2]], 0.22, (x, y, z) => mixB(CEPICET, CEPICE, 0.3 + 0.9 * sum(x * 2, y * 2, z * 2))), hlava);
  const oci = new THREE.MeshStandardMaterial({ map: okoTex(), transparent: true, roughness: 0.15, alphaTest: 0.3 });
  for (const s of [-1, 1]) { const o = kus(new THREE.PlaneGeometry(0.17, 0.215), hlava, oci); o.position.set(s * 0.115, -0.025, 0.247); o.rotation.y = s * 0.32; o.castShadow = false; }
  const usta = kus(new THREE.TorusGeometry(0.035, 0.008, 5, 12, PI).rotateZ(PI), hlava, new THREE.MeshBasicMaterial({ color: 0x8a2a2a }));
  usta.position.set(0.02, -0.165, 0.232); usta.castShadow = false;

  const kloub = (x, y, geo) => { const k = new THREE.Group(); k.position.set(x, y, 0); kus(geo, k); g.add(k); return k; };
  const ruka = tvaruj((x, y, z) => spoj(kuzel(x, y, z, 0, 0, 0, 0, -4.4, 0, 0.62, 0.48), hypot(x, y + 5, z) - 0.72, 0.3), [[-1.5, -6.3, -1.5], [1.5, 1.2, 1.5]], 0.2, () => PLET);
  const noha = tvaruj((x, y, z) => min(kuzel(x, y, z, 0, 0, 0, 0, -4.7, 0, 1.05, 1.75) + 0.2 * sum(x * 1.6, y * 1.6, z * 1.6), max(elipsa(x, y + 5.7, z - 0.7, 1.15, 0.95, 1.9), -y - 6.2)), [[-2.4, -6.6, -2.4], [2.4, 1.4, 3]], 0.22,
    (x, y, z) => y < -4.9 && z > -1.2 && elipsa(x, y + 5.7, z - 0.7, 1.15, 0.95, 1.9) < 0.12 ? BOTA : KALHOTY[Math.floor(sum(x * 0.9 + 5, y * 0.9, z * 0.9) * 3.99)]);
  const ruce = [kloub(-0.27, 1.2, ruka), kloub(0.27, 1.2, ruka)], nohy = [kloub(-0.13, 0.62, noha), kloub(0.13, 0.62, noha)];

  const cepel = new THREE.MeshStandardMaterial({ color: 0xd8ecff, emissive: 0x5fa8ff, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.25 });
  const mec = new THREE.Group();
  kus(model('cepel').rotateY(PI / 2), mec, cepel);
  kus(model('zastita').rotateY(PI / 2), mec, new THREE.MeshStandardMaterial({ color: 0xffc34a, metalness: 0.6, roughness: 0.3, emissive: 0x3a2204 }));
  kus(model('jilec').rotateY(PI / 2), mec, latka);
  mec.position.y = -0.5;
  ruce[1].add(mec);
  return { g, trup, hlava, ruce, nohy, mec };
}

/** Zelený duch: kapka s křídly, zubatým úsměvem a zatočeným ocáskem. Svítí a prosvítá. */
export function duch() {
  const g = new THREE.Group(), T = rgb(0x1f8a34), S = rgb(0xa6ff7a);
  const usmev = (x, y) => max(abs(y + 0.9 - 0.12 * x * x) - 0.75 + 0.1 * x * x, abs(x) - 2.2); // obrys pusy
  const geo = tvaruj((x, y, z) => {
    let d = spoj(elipsa(x, y - 1.4, z, 3.5, 4.4, 3), kuzel(x, y, z, 0, -2, 0, 0.2, -6, 0, 2.6, 1.3), 1.5);
    d = spoj(d, min(kuzel(x, y, z, 0.2, -6, 0, 1.8, -8.4, 0, 1.3, 0.8), kuzel(x, y, z, 1.8, -8.4, 0, 3.8, -7.4, 0, 0.8, 0.12)), 0.6);
    d = spoj(d, min(kuzel(abs(x), y, z * 1.6, 2.4, -0.6, -0.4, 6.6, 0.4, -0.8, 1.7, 1.1), kuzel(abs(x), y, z * 1.6, 6.6, 0.4, -0.8, 8.8, 3.4, -1, 1.1, 0.1)), 0.8);
    return z > 0 ? max(d, -max(usmev(x, y), -(d + 0.5))) : d;
  }, [[-9.6, -10, -4], [9.6, 6.6, 4]], 0.26, (x, y, z) => {
    if (z > 0.8 && usmev(x, y) < 0.05) return abs(((x * 0.9 + 9) % 1) - 0.5) * 1.5 > 0.35 + 0.35 * (y + 0.9) ? rgb(0xf6ffe8) : rgb(0x0a2a12);
    return mixB(T, S, plynule(-9, 6, y) * 0.7 + 0.3 * sum(x, y, z));
  });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x2f9a30, emissiveIntensity: 0.55, transparent: true, opacity: 0.9, roughness: 0.4 }));
  g.add(m);
  const oko = new THREE.MeshBasicMaterial({ color: 0xfaffd0 });
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 0.75, 0.45).rotateZ(s * 0.5), oko); t.position.set(s * 0.14, 0.24, 0.26); g.add(t); }
  return g;
}

/** Kostlivec na pružných nohách: velká lebka, žebra a klouby. */
export function kostrc(latka) {
  const g = new THREE.Group(), kus = (geo, rodic) => { const t = new THREE.Mesh(geo, latka); t.castShadow = t.receiveShadow = true; rodic.add(t); return t; };
  const { telo, kost } = kostrc.tvary ??= {
    telo: tvaruj((x, y, z) => {
      let d = spoj(elipsa(x, y - 15, z, 3.7, 3.3, 3.3), kvadr(x, y - 11.9, z - 0.7, 1.9, 1.3, 1.6, 0.4), 0.7);
      d = max(d, -(hypot(abs(x) - 1.35, (y - 14.8) * 0.9, z - 3) - 1.05), -(hypot(x, y - 13.3, (z - 3.2) * 0.8) - 0.4));
      if (y < 13 && z > 1.4) d = max(d, -(abs(((x + 9.5) % 1) - 0.5) - 0.12)); // mezery mezi zuby
      d = min(d, kuzel(x, y, z, 0, 5, -0.3, 0, 11, -0.2, 0.55, 0.55), elipsa(x, y - 5, z, 2.1, 1.1, 1.3));
      for (const [y0, r] of [[9.9, 2.5], [8.6, 2.6], [7.3, 2]]) d = min(d, max(hypot(hypot(x, z * 1.35) - r, y - y0 + hypot(x, z) * 0.12) - 0.33, abs(x) < 0.5 && z > 0 ? 0.5 : -9));
      return d;
    }, [[-4.2, 3.4, -4], [4.2, 19, 4.2]], 0.24, (x, y, z, nx, ny) => (hypot(abs(x) - 1.35, (y - 14.8) * 0.9, z - 3) < 1.25 ? rgb(0x2a1430) : mixB(KOSTT, KOST, 0.45 + 0.4 * sum(x, y, z) + 0.25 * ny))),
    kost: tvaruj((x, y, z) => min(kuzel(x, y, z, 0, 0, 0, 0, -4.2, 0, 0.36, 0.34), hypot(x, y, z) - 0.7, hypot(x, y + 2.2, z) - 0.62, elipsa(x, y + 4.4, z - 0.6, 0.75, 0.45, 1.4)), [[-1.4, -5.4, -1.6], [1.4, 1.2, 2.6]], 0.2, (x, y) => mixB(KOSTT, KOST, 0.6 + 0.3 * sin(y * 3))),
  };
  kus(telo, g);
  const cerv = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.3) });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), cerv); o.position.set(s * 0.13, 1.48, 0.27); g.add(o); }
  const kloub = (x, y, geo, rot = 0) => { const k = new THREE.Group(), v = kus(geo, k); v.rotation.z = rot; k.position.set(x, y, 0); g.add(k); return k; };
  return { g, nohy: [-0.13, 0.13].map(x => kloub(x, 0.47, kost)), ruce: [-1, 1].map(s => kloub(s * 0.28, 1, kost, s * 1.45)) };
}

/** Obří oko: skleněná bulva, duhovka se spirálou a víčka s řasami. Poloměr 2.4, kouká k +z. */
export function oko(latkaVicek) {
  const g = new THREE.Group(), N = 512, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), k = c.getContext('2d');
  const prechod = (r, ...b) => { const p = k.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, r); b.forEach(([s, f]) => p.addColorStop(s, f)); return p; };
  k.fillStyle = prechod(N / 2, [0, '#fff6c8'], [0.3, '#ffd24a'], [0.62, '#e8792a'], [0.8, '#7a2440'], [0.86, '#1a0f22'], [1, '#1a0f22']); k.fillRect(0, 0, N, N);
  k.translate(N / 2, N / 2);
  for (let i = 0; i < 300; i++) { const u = i * 2.399, a = 60 + (i * 37 % 60), b = 170 + (i * 53 % 42); k.strokeStyle = i % 2 ? 'rgba(255,238,150,.35)' : 'rgba(90,20,40,.35)'; k.lineWidth = 1 + i % 3; k.beginPath(); k.moveTo(Math.cos(u) * a, Math.sin(u) * a); k.lineTo(Math.cos(u + 0.06) * b, Math.sin(u + 0.06) * b); k.stroke(); }
  k.strokeStyle = '#140a1c'; k.lineCap = 'round'; k.lineJoin = 'round'; // spirála z kresby
  for (let i = 0; i < 260; i++) { const t = i / 260, u = t * 6.283 * 3.2, r = 4 + t * 178, u2 = (i + 1) / 260 * 6.283 * 3.2, r2 = 4 + (i + 1) / 260 * 178; k.lineWidth = 24 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)) + 5; k.beginPath(); k.moveTo(Math.cos(u) * r, Math.sin(u) * r); k.lineTo(Math.cos(u2) * r2, Math.sin(u2) * r2); k.stroke(); }
  const obraz = new THREE.CanvasTexture(c); obraz.colorSpace = THREE.SRGBColorSpace; obraz.anisotropy = 8;
  const R = 2.4, belmo = new THREE.MeshPhysicalMaterial({ color: 0xf3e6c4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x201408 });
  const duha = new THREE.MeshPhysicalMaterial({ map: obraz, emissiveMap: obraz, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  const bulva = new THREE.Group();
  bulva.add(new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), belmo));
  const cepicka = new THREE.SphereGeometry(R + 0.02, 48, 20, 0, 2 * PI, 0, 0.92).rotateX(PI / 2), P = cepicka.attributes.position, U = cepicka.attributes.uv, m = 2 * (R + 0.02) * sin(0.92);
  for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / m + 0.5, P.getY(i) / m + 0.5);
  const iris = new THREE.Mesh(cepicka, duha);
  bulva.add(iris); g.add(bulva);
  const vicko = s => { // skořápka půlkoule s vráskami a řasami na kraji
    const v = new THREE.Group(), geo = new THREE.SphereGeometry(R + 0.12, 44, 16, 0, 2 * PI, 0, PI / 2), Q = geo.attributes.position, b = new Float32Array(Q.count * 4);
    for (let i = 0; i < Q.count; i++) { const y = Q.getY(i) / R, w = 0.75 + 0.25 * sin(y * 26); b.set([0.13 * w, 0.065 * w, 0.085 * w, 0], i * 4); }
    geo.setAttribute('color', new THREE.BufferAttribute(b, 4));
    v.add(new THREE.Mesh(geo, latkaVicek), new THREE.Mesh(new THREE.TorusGeometry(R + 0.1, 0.1, 8, 48).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a1c2c, roughness: 0.6 })));
    if (s > 0) for (let i = 0; i < 9; i++) { // řasy
      const u = (i - 4) * 0.27, r = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.8, 5).translate(0, 0.4, 0).rotateX(1.15), new THREE.MeshStandardMaterial({ color: 0x1a0f1c }));
      r.position.set(sin(u) * (R + 0.08), 0.05, Math.cos(u) * (R + 0.08)); r.rotation.y = u; v.add(r);
    }
    v.scale.y = s; g.add(v);
    return v;
  };
  return { g, bulva, iris, belmo, duha, horni: vicko(1), dolni: vicko(-1) };
}
