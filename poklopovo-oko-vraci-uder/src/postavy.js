// Anabeth, Luke, jejich duch, kostrči a Krkavčice. Modelují se desetkrát větší a pak se zmenší, ať stačí stejná síť jako na obra.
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
const okoTex = (tmava, svetla) => { // velké lesklé oči z kresby
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 160 }), g = c.getContext('2d');
  const el = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  el(64, 84, 58, 72, '#241414'); el(64, 90, 50, 62, '#fff'); el(64, 92, 38, 52, tmava); el(64, 100, 34, 40, svetla); el(64, 92, 20, 30, '#150c0c'); el(48, 68, 13, 17, '#fff'); el(80, 112, 7, 9, '#fff');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

const latka = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0x141420 });
const kus = (geo, rodic, mat = latka) => { const t = new THREE.Mesh(geo, mat); t.castShadow = t.receiveShadow = true; rodic.add(t); return t; };
const kov = (color, emissive = 0) => new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.3, emissive });

/** Společná kostra. Klouby jsou u obou postav stejně, takže je v pohled.js hýbe stejný kód. */
function kostra(trupGeo, rukaGeo, nohaGeo, [cepel, zastita, jilec] = [], [latkaCepele, latkaZastity] = []) {
  const g = new THREE.Group(), trup = kus(trupGeo, g), hlava = new THREE.Group(), mec = new THREE.Group();
  trup.position.y = 0.92; hlava.position.y = 1.58;
  g.add(hlava);
  const kloub = (x, y, geo) => { const k = new THREE.Group(); k.position.set(x, y, 0); kus(geo, k); g.add(k); return k; };
  const ruce = [kloub(-0.27, 1.2, rukaGeo), kloub(0.27, 1.2, rukaGeo)], nohy = [kloub(-0.13, 0.62, nohaGeo), kloub(0.13, 0.62, nohaGeo)];
  if (cepel) kus(model(cepel).rotateY(PI / 2), mec, latkaCepele),  kus(model(zastita).rotateY(PI / 2), mec, latkaZastity), kus(model(jilec).rotateY(PI / 2), mec);
  mec.position.y = -0.5;
  return { g, trup, hlava, ruce, nohy, mec };
}
function oci(hlava, tmava, svetla, vyska, z) {
  const mat = new THREE.MeshStandardMaterial({ map: okoTex(tmava, svetla), transparent: true, roughness: 0.15, alphaTest: 0.3 });
  for (const s of [-1, 1]) { const o = kus(new THREE.PlaneGeometry(0.17, vyska), hlava, mat); o.position.set(s * 0.115, -0.025, z); o.rotation.y = s * 0.32; o.castShadow = false; }
}

export function anabeth() {
  // Trup: tílko, bílý opasek, boky; střed v 0.92 m.
  const trupGeo = tvaruj((x, y, z) => {
    const d = spoj(kuzel(x, y, z * 1.25, 0, 0.4, 0, 0, 2.6, 0, 1.5, 1.75), kuzel(x, y, z * 1.15, 0, -2.2, 0, 0, -1.4, 0, 1.95, 1.6), 1);
    return spoj(spoj(d, kuzel(abs(x), y, z, 0, 3, 0, 2, 2.8, 0, 0.9, 0.75), 0.5), kuzel(x, y, z, 0, 3, 0, 0, 4.4, 0.1, 0.75, 0.7), 0.4);
  }, [[-3.4, -4.6, -2.6], [3.4, 5.2, 2.6]], 0.24, (x, y, z) => {
    if (abs(x) > 1.75 && y > 1.8 || y > 3.45 - 0.5 * plynule(0.2, 1.2, z)) return PLET;
    if (abs(z + x * 0.0) > 0.6 && z < 0 && abs(y - 1.4 - x) < 0.35) return MODRA; // popruh meče
    return y > -0.7 ? mixB(TILKO, KALHOTY[0], 0.4 * sum(x, y, z)) : y > -1.35 ? (y > -1 ? PLET : OPASEK) : KALHOTY[Math.floor(sum(x * 1.1, y * 1.1, z * 1.1) * 3.99)];
  });
  const ruka = tvaruj((x, y, z) => spoj(kuzel(x, y, z, 0, 0, 0, 0, -4.4, 0, 0.62, 0.48), hypot(x, y + 5, z) - 0.72, 0.3), [[-1.5, -6.3, -1.5], [1.5, 1.2, 1.5]], 0.2, () => PLET);
  const noha = tvaruj((x, y, z) => min(kuzel(x, y, z, 0, 0, 0, 0, -4.7, 0, 1.05, 1.75) + 0.2 * sum(x * 1.6, y * 1.6, z * 1.6), max(elipsa(x, y + 5.7, z - 0.7, 1.15, 0.95, 1.9), -y - 6.2)), [[-2.4, -6.6, -2.4], [2.4, 1.4, 3]], 0.22,
    (x, y, z) => y < -4.9 && z > -1.2 && elipsa(x, y + 5.7, z - 0.7, 1.15, 0.95, 1.9) < 0.12 ? BOTA : KALHOTY[Math.floor(sum(x * 0.9 + 5, y * 0.9, z * 0.9) * 3.99)]);
  const o = kostra(trupGeo, ruka, noha, ['cepel', 'zastita', 'jilec'], [new THREE.MeshStandardMaterial({ color: 0xd8ecff, emissive: 0x5fa8ff, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.25 }), kov(0xffc34a, 0x3a2204)]);
  const { hlava } = o;
  // Hlava: velká a kulatá, vlasy do stran a žlutá čepice; střed v 1.58 m.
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
  oci(hlava, '#5a2c18', '#a35a2a', 0.215, 0.247);
  const usta = kus(new THREE.TorusGeometry(0.035, 0.008, 5, 12, PI).rotateZ(PI), hlava, new THREE.MeshBasicMaterial({ color: 0x8a2a2a }));
  usta.position.set(0.02, -0.165, 0.232); usta.castShadow = false;
  o.ruce[1].add(o.mec);
  return { ...o, zbrojna: 1 };
}

const BLOND = rgb(0xf0c95c), BLONDS = rgb(0x9c6a26), TRICKO = rgb(0x2f74d0), TRICKOS = rgb(0x1b4488), REMEN = rgb(0x5c3620), BEZ = rgb(0xc9b98a), BEZS = rgb(0x7d6c42);
// Prameny vlasů: špička [x, y, z], kořen je v polovině cesty ke středu hlavy.
const PRAMENY = [[-3.7, 2.3, 0.3], [3.6, 2.5, 0.1], [-2.7, 3.8, 0.9], [2.4, 4, 0.7], [-0.7, 4.5, 1.2], [1.1, 4.3, -0.6], [-1.3, 4.1, -1.5], [2.7, 3.2, -1.8], [-3.1, 2.7, -1.9], [0.4, 3.4, -3],
  [-3.4, 0.6, -1.9], [3.4, 0.7, -2], [-2, 1.7, -3.5], [2, 1.6, -3.5], [0, 0.4, -3.8], [-1.6, -1.2, -3.2], [1.6, -1.2, -3.2], [0, -2, -3]];
export function luke() {
  const remen = (x, y) => abs(y - 0.7 + x * 1.1) / 1.49; // od pravého ramene k levému boku
  const trupGeo = tvaruj((x, y, z) => {
    let d = spoj(kuzel(x, y, z * 1.3, 0, 0.2, 0, 0, 2.5, 0, 1.55, 1.95), kuzel(abs(x), y, z, 0, 2.9, 0, 2.1, 2.7, 0, 1, 0.9), 0.6);
    d = max(spoj(d, kuzel(x, y, z * 1.2, 0, -1.9, 0, 0, 0, 0, 1.95, 1.6), 0.8), -(y + 2.3 + 0.3 * sin(atan2(x, z) * 9))); // roztřepený lem trička
    d = min(d, kuzel(x, y, z * 1.15, 0, -2.4, 0, 0, -1.6, 0, 1.8, 1.55));
    d = min(d + 0.12 * sum(x * 0.9, y * 0.7, z * 0.9), max(d - 0.24, remen(x, y) - 0.42, -y - 1.9));
    return spoj(d, kuzel(x, y, z, 0, 3, 0, 0, 4.6, 0.1, 0.8, 0.72), 0.3);
  }, [[-3.7, -4.8, -2.8], [3.7, 5.4, 2.8]], 0.24, (x, y, z) => {
    if (y > 3.5 - 0.5 * plynule(0.2, 1.2, z) && abs(x) < 1.6) return PLET;
    if (remen(x, y) < 0.46 && y > -1.9) return REMEN;
    return y > -2.3 - 0.3 * sin(atan2(x, z) * 9) ? mixB(TRICKOS, TRICKO, 0.35 + 0.8 * sum(x * 0.8, y * 0.6, z * 0.8)) : y > -3 ? REMEN : mixB(BEZS, BEZ, 0.4 + 0.6 * sum(x, y, z));
  });
  const lem = (x, z) => -1.9 - 0.4 * sin(atan2(x, z) * 5); // otrhaný rukáv
  const ruka = tvaruj((x, y, z) => min(spoj(kuzel(x, y, z, 0, 0, 0, 0, -4.4, 0, 0.7, 0.52), hypot(x, y + 5, z) - 0.76, 0.3),
    max(kuzel(x, y, z, 0, 0, 0, 0, -2.4, 0, 0.95, 1.2), lem(x, z) - y), kuzel(x, y, z, 0, -3.3, 0, 0, -4.1, 0, 0.74, 0.7)), [[-1.6, -6.3, -1.6], [1.6, 1.3, 1.6]], 0.2,
    (x, y, z) => y > lem(x, z) ? mixB(TRICKOS, TRICKO, 0.4 + 0.7 * sum(x, y, z)) : y < -2.7 && y > -4.6 ? REMEN : PLET);
  const noha = tvaruj((x, y, z) => min(max(kuzel(x, y, z, 0, 0, 0, 0, -5.4, 0, 1.12, 1.85) + 0.2 * sin(y * 2.6 + 3 * sum(x, y * 0.4, z)) * plynule(-1, -4, y), -y - 5.3 - 0.2 * sin(x * 3)), max(elipsa(x, y + 5.7, z - 0.7, 1.15, 0.95, 1.9), -y - 6.2)), [[-2.4, -6.6, -2.4], [2.4, 1.5, 3]], 0.22,
    (x, y, z) => y < -5.2 - 0.2 * sin(x * 3) ? BOTA : abs(z) < 0.16 && x * x > 0.6 ? BEZS : mixB(BEZS, BEZ, 0.25 + 0.9 * sum(x * 0.9, y * 0.8, z * 0.9)) /* boční šev */);
  const o = kostra(trupGeo, ruka, noha, ['cepelL', 'zastitaL', 'jilecL'], [new THREE.MeshStandardMaterial({ color: 0xe6ecf6, emissive: 0x7088b0, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.22 }), kov(0xaab2c4)]);
  const { hlava, trup, mec } = o;
  // Hlava: užší s bradou, ušima a rozcuchanými vlasy.
  kus(tvaruj((x, y, z) => min(spoj(elipsa(x, y, z, 2.55, 2.6, 2.45), elipsa(x, y + 1.7, z - 0.55, 1.5, 1.45, 1.6), 0.9), hypot(x, y + 0.8, z - 2.4) - 0.26, elipsa(abs(x) - 2.6, y + 0.5, z, 0.4, 0.75, 0.55)), [[-3.4, -3.8, -3], [3.4, 3, 3.2]], 0.24,
    (x, y, z) => abs(abs(x) - 1.55) < 0.55 && abs(y + 1.1) < 0.4 && z > 0 ? mixB(PLET, TVAR, 0.3) : PLET), hlava);
  kus(tvaruj((x, y, z) => {
    let d = max(elipsa(x, y - 0.5, z + 0.35, 2.95, 2.75, 2.85), -elipsa(x, y + 1.25, z - 2.5, 2.7, 2.6, 2.9), -y - 1.6 - (z < -1 ? 1.4 : 0));
    for (const [px, py, pz] of PRAMENY) d = spoj(d, kuzel(x, y, z, px * 0.5, py * 0.5 + 0.2, pz * 0.5, px, py, pz, 1.25, 0.1), 0.35);
    for (const [ax, bx, by] of [[-1.4, -2.3, 0.5], [-0.5, -0.9, 0.35], [0.5, 0.5, 0.75], [1.4, 2.2, 0.55]]) d = spoj(d, kuzel(x, y, z, ax, 2.1, 1.7, bx, by, 2.65, 0.75, 0.1), 0.25); // ofina
    return d + 0.1 * sin(atan2(x, z) * 14 + y * 2);
  }, [[-4.6, -3.6, -4.8], [4.6, 5.2, 3.8]], 0.24, (x, y, z) => mixB(BLONDS, BLOND, plynule(-2.5, 1.5, y) * 0.65 + 0.55 * sum(x * 1.7, y * 0.6, z * 1.7))), hlava);
  oci(hlava, '#16406e', '#4a9ade', 0.19, 0.24);
  const tmave = new THREE.MeshStandardMaterial({ color: 0x7a4f1c, roughness: 0.9 });
  for (const s of [-1, 1]) { const b = kus(new THREE.CapsuleGeometry(0.013, 0.1, 3, 6).rotateZ(PI / 2 + s * 0.24), hlava, tmave); b.position.set(s * 0.115, 0.088, 0.252); b.rotation.y = s * 0.35; b.castShadow = false; }
  const usta = kus(new THREE.CapsuleGeometry(0.008, 0.06, 3, 6).rotateZ(PI / 2 + 0.22), hlava, new THREE.MeshBasicMaterial({ color: 0x8a3a30 }));
  usta.position.set(0.015, -0.18, 0.222); usta.castShadow = false;
  const jizva = new THREE.MeshBasicMaterial({ color: 0xa8584a }); // na levé tváři, jako na kresbě
  for (const [w, h, x, y] of [[0.008, 0.1, 0, 0], [0.026, 0.006, 0, 0.022], [0.026, 0.006, 0, -0.02]]) { const j = kus(new THREE.BoxGeometry(w, h, 0.01), hlava, jizva); j.geometry.translate(x, y, 0).rotateZ(-0.45); j.position.set(0.185, -0.12, 0.166); j.rotation.y = 0.85; j.castShadow = false; } // šikmý šrám se dvěma stehy
  const nausnice = kus(new THREE.TorusGeometry(0.026, 0.007, 6, 14).rotateY(PI / 2), hlava, kov(0xffc34a, 0x3a2204));
  nausnice.position.set(0.282, -0.14, 0.01);
  const prezka = kus(new THREE.TorusGeometry(0.052, 0.013, 4, 4).rotateZ(PI / 4 - 0.83), trup, kov(0xd8dce8));
  prezka.position.set(0.02, 0.05, 0.165);
  // Při lezení a plachtění potřebuje obě ruce, meč si dá na záda jílcem k pravému rameni.
  const naZadech = mec.clone();
  naZadech.position.set(-0.2, 0.36, -0.205); naZadech.rotation.set(0, 0, 0.62);
  trup.add(naZadech);
  o.ruce[0].add(mec);
  return { ...o, naZadech, zbrojna: 0 };
}

const BLEDA = rgb(0xe9dcf4), BLEDAS = rgb(0xb9a2d6), SATY = rgb(0x9a86ec), SATYS = rgb(0x4a2f9c), PERI = rgb(0x1a1526), PERIS = rgb(0x4b3a78), UCES = rgb(0xf4f2fb), UCESS = rgb(0x9c93bd), FIALA = rgb(0x5a2a9e), KOZACKA = rgb(0x2a1c8a);
/** Krkavčice: vysoký bílý účes s korunou, špičaté uši, límec a plášť z havraního peří, rukavice s drápy. */
export function krkavcice() {
  const { cos } = Math;
  /** Opakuje tvar kolem svislé osy: vrátí bod uvnitř jednoho z `n` stejných dílů. */
  const dilek = (x, z, n) => { const s = 2 * PI / n, u = ((atan2(x, z) + 99 * s + s / 2) % s) - s / 2, r = hypot(x, z); return [r * sin(u), r * cos(u)]; };
  const zahyb = (x, y, z) => 0.3 * sin(atan2(x, z) * 9) * plynule(0.4, -4, y);
  const trupGeo = tvaruj((x, y, z) => {
    let d = spoj(kuzel(x, y, z * 1.2, 0, 0, 0, 0, 2.5, 0, 1.05, 1.5), kuzel(abs(x), y, z, 0, 2.8, 0, 1.9, 2.8, 0, 0.8, 0.65), 0.5);
    d = spoj(d, max(kuzel(x, y, z, 0, 0, 0, 0, -4.4, 0, 1.15, 3.3) + zahyb(x, y, z), -y - 4.4 - 0.35 * cos(atan2(x, z) * 9)), 0.5);
    d = spoj(d, kuzel(x, y, z, 0, 3, 0, 0, 5, 0.1, 0.62, 0.55), 0.3);
    const [a, r] = dilek(x, z, 13);
    return min(d, kuzel(a, y, r, 0, 3.75, 0.8, 0, 2.5, 2.9, 0.5, 0.1));
  }, [[-4.4, -5.6, -4.4], [4.4, 5.6, 4.4]], 0.24, (x, y, z) => {
    const r = hypot(x, z);
    if (y > 2.2 && r > 0.75 && y < 4.9 && (r > 1.5 || y > 3.1) && !(abs(x) > 1.5 && abs(z) < 0.9 && y < 3.3 && r < 2.4)) return mixB(PERI, PERIS, plynule(1.4, 3, r) * 0.8);
    if (y > 3.1 || abs(x) > 1.55 && y > 1.8) return BLEDA;
    if (abs(y - 0.1) < 0.35) return PERI; // pásek
    return mixB(SATYS, SATY, 0.5 + 0.5 * sin(atan2(x, z) * 9 + PI) * plynule(0.4, -3, y) + 0.35 * plynule(-4, 2, y) - 0.25);
  });
  const ruka = tvaruj((x, y, z) => {
    let d = spoj(kuzel(x, y, z, 0, 0, 0, 0, -4.2, 0, 0.5, 0.4), hypot(x, y + 4.7, z) - 0.55, 0.3);
    d = min(d, kuzel(x, y, z, 0, -1.7, 0, 0, -2.1, 0, 0.66, 0.5));
    for (const [px, pz] of [[-0.9, 0.2], [-0.35, 0.5], [0.35, 0.5], [0.9, 0.2]]) d = min(d, kuzel(x, y, z, px * 0.5, -4.8, pz * 0.4, px, -5.9, pz, 0.24, 0.17), kuzel(x, y, z, px, -5.9, pz, px * 1.15, -7, pz + 0.45, 0.17, 0.03));
    return d;
  }, [[-1.6, -7.4, -1.4], [1.6, 1, 1.6]], 0.17, (x, y) => y > -1.6 ? BLEDA : y < -6 ? BLEDAS : mixB(PERI, PERIS, 0.3 * sum(x, y, 1)));
  const noha = tvaruj((x, y, z) => min(kuzel(x, y, z, 0, 0, 0, 0, -4.2, 0, 0.62, 0.42), kuzel(x, y, z, 0, -2.9, 0, 0, -5, 0, 0.72, 0.55), max(elipsa(x, y + 5.6, z - 0.75, 0.72, 0.75, 1.75), -y - 6), kuzel(x, y, z, 0, -5, -0.4, 0, -6.1, -0.6, 0.35, 0.16)), [[-1.4, -6.5, -1.5], [1.4, 1, 3]], 0.18,
    (x, y, z) => y < -2.7 ? mixB(KOZACKA, FIALA, 0.6 * sum(x, y, z)) : abs(((y * 0.9 + abs(x) * 1.3 + 9) % 1) - 0.5) < 0.13 ? PERI : BLEDA); // šněrované punčochy
  const o = kostra(trupGeo, ruka, noha), { hlava, trup } = o;
  // Plášť: tři řady dlouhých per, jen vzadu.
  kus(tvaruj((x, y, z) => {
    let d = 9;
    for (const [n, y0, y1, r0, r1, w] of [[18, 3.4, 0.2, 1.3, 2.5, 0.55], [16, 1.6, -2.4, 1.9, 3.5, 0.62], [14, -0.4, -5.4, 2.5, 4.7, 0.7]]) { const [a, r] = dilek(x, z, n); d = min(d, kuzel(a, y, r * 1.0, 0, y0, r0, 0, y1, r1, w, 0.1)); }
    return max(d, z + 0.3 + 0.12 * abs(x));
  }, [[-5.4, -6.2, -5.4], [5.4, 4.4, 0.4]], 0.24, (x, y, z) => mixB(PERI, PERIS, 0.75 * sum(x * 1.4, y * 0.3, z * 1.4) + 0.2 * sin(y * 3))), trup);
  const kamen = new THREE.MeshStandardMaterial({ color: 0x3f56ff, emissive: 0x2a38ff, emissiveIntensity: 1.2, roughness: 0.15 });
  kus(new THREE.SphereGeometry(0.055, 14, 10).scale(0.8, 1.2, 0.5), trup, kamen).position.set(0, 0.24, 0.24);
  // Obličej: úzký s bradou, kolem očí fialové stíny.
  kus(tvaruj((x, y, z) => min(spoj(elipsa(x, y, z, 2.3, 2.5, 2.25), elipsa(x, y + 1.8, z - 0.6, 1.1, 1.3, 1.3), 0.9), kuzel(x, y, z, 0, -0.3, 2.2, 0, -0.85, 2.55, 0.16, 0.26), kuzel(abs(x), y, z * 1.4, 2, -0.5, 0, 5.4, 1.7, -0.9, 0.85, 0.07)), [[-6, -3.8, -2.8], [6, 3, 3.2]], 0.2,
    (x, y, z) => z > 0.6 && hypot((abs(x) - 1.2 - 0.25 * y) / 0.95, (y - 0.1) / 0.8) < 1 ? mixB(FIALA, BLEDAS, 0.2) : abs(x) > 2.6 ? mixB(BLEDA, TVAR, 0.25) : BLEDA), hlava);
  kus(tvaruj((x, y, z) => {
    let d = spoj(elipsa(x, y - 3.1, z + 0.5, 3.3, 2.7, 3), elipsa(x, y - 1, z + 0.8, 2.5, 2.1, 2.2), 0.6);
    d = min(max(d, -elipsa(x, y + 0.6, z - 2.2, 2.05, 2.1, 2.4)), kuzel(abs(x), y, z, 2, 0.6, 0.6, 2.05, -4.2, 0.9, 0.45, 0.08), kuzel(abs(x), y, z, 1.4, 0.4, -1.4, 1.3, -4.8, -1.8, 0.8, 0.12), kuzel(x, y, z, 0, 0.4, -1.6, 0, -5.4, -2.3, 1, 0.12));
    const u = atan2(abs(x) - 1.5, y - 3.1), r = hypot(abs(x) - 1.5, y - 3.1); // zatočené lokny z kresby, k okraji se vyhladí
    return d + (y > 0.8 ? 0.17 * sin(r * 5.5 - u * 2) * plynule(2.3, 1.3, r) : 0.1 * sin(atan2(x, z) * 20));
  }, [[-4, -5.8, -4.2], [4, 6.4, 3.4]], 0.22, (x, y, z) => { const r = hypot(abs(x) - 1.5, y - 3.1); return mixB(UCESS, UCES, y > 0.8 ? 0.7 - 0.5 * sin(r * 5.5 - atan2(abs(x) - 1.5, y - 3.1) * 2) * plynule(2.6, 1.3, r) : 0.4 + 0.6 * sum(x * 2, y * 0.4, z * 2)); }), hlava);
  oci(hlava, '#4a1a86', '#c07aff', 0.15, 0.222);
  const inkoust = new THREE.MeshStandardMaterial({ color: 0x24123f, roughness: 0.6 }), cervena = new THREE.MeshBasicMaterial({ color: 0xc8243a });
  for (const s of [-1, 1]) {
    const b = kus(new THREE.CapsuleGeometry(0.013, 0.12, 3, 6).rotateZ(PI / 2 + s * 0.5), hlava, inkoust); b.position.set(s * 0.115, 0.082, 0.222); b.rotation.y = s * 0.4;
    const t = kus(new THREE.CircleGeometry(0.034, 4).scale(0.8, 1.1, 1), hlava, cervena); t.position.set(s * 0.15, -0.115, 0.185); t.rotation.y = s * 0.75; // červené kosočtverce na tvářích
    b.castShadow = t.castShadow = false;
  }
  const rty = kus(new THREE.TorusGeometry(0.045, 0.014, 6, 14, PI).rotateZ(PI + 0.18).scale(1, 0.62, 1), hlava, new THREE.MeshStandardMaterial({ color: 0x35106b, roughness: 0.25 }));
  rty.position.set(0.01, -0.158, 0.198); rty.castShadow = false;
  // Koruna drží účes nad čelem.
  const zlato = kov(0xcdb6ff, 0x2a1460), kruh = kus(new THREE.TorusGeometry(0.318, 0.022, 6, 40).rotateX(PI / 2 - 0.22), hlava, zlato);
  kruh.position.set(0, 0.2, -0.04); kruh.scale.set(1, 1, 0.98);
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.34, hrot = kus(new THREE.ConeGeometry(0.026, i ? 0.13 - 0.012 * abs(i) : 0.2, 4), hlava, zlato);
    hrot.rotation.set(0.3, u, 0, 'YXZ'); hrot.position.set(sin(u) * 0.335, 0.2 - 0.07 * cos(u) + (i ? 0.07 : 0.1), cos(u) * 0.335 - 0.03);
    if (i % 2 === 0) kus(new THREE.SphereGeometry(0.02, 8, 6), hlava, kamen).position.set(sin(u) * 0.338, 0.2 - 0.07 * cos(u), cos(u) * 0.338 - 0.04);
  }
  return o;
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
