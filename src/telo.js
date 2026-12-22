// Poklopovo tělo: vymodelované výpočtem, ne z kvádrů. Nekreslí, jde testovat v node.
//
// Každý díl je funkce vzdálenosti (záporná uvnitř, kladná venku). U trasy se tvar přimkne ke kvádru,
// o který se opírají pravidla, takže hrdina nezapadne do kůže. Dál od trasy se smí volně vyklenout.
import { BufferGeometry, BufferAttribute, Matrix4, Vector3 } from '../vendor/three.core.js';

const { min, max, abs, sqrt, floor, hypot, sin, cos, atan2, PI } = Math;
export const mez = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const plynule = (a, b, x) => { x = mez((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;

// --- šum -----------------------------------------------------------------------
const hash = (i, j, k) => {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
/** Hladký šum 0–1. */
export function sum(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z);
  let a = x - i, b = y - j, c = z - k;
  a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
  return mix(
    mix(mix(hash(i, j, k), hash(i + 1, j, k), a), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b),
    mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c);
}

// --- stavební kameny --------------------------------------------------------------
export const spoj = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const vyrizni = (a, b, k) => -spoj(-a, b, k);
export function kvadr(x, y, z, hx, hy, hz, r = 0) {
  const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
}
const elipsoid = (x, y, z, a, b, c) => {
  const k = hypot(x / a, y / b, z / c), l = hypot(x / (a * a), y / (b * b), z / (c * c));
  return l < 1e-6 ? -min(a, b, c) : k * (k - 1) / l;
};
/** Zúžený váleček mezi dvěma body. */
export function kuzel(x, y, z, ax, ay, az, bx, by, bz, r1, r2) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const t = mez((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz));
  return hypot(px - ux * t, py - uy * t, pz - uz * t) - mix(r1, r2, t);
}
/** Prameny slámy přes sebe jako došky: 0 = špička pramene, 1 = mezera mezi nimi. */
function dosky(u, v) {
  let nej = 1;
  for (let i = 0; i < 2; i++) {
    const s = (u + i * 1.3) / 2.5 + 0.35 * sin(v * 0.33 + i * 2), c = floor(s), f = 2 * (s - c) - 1;
    const w = v / 6.5 + hash(c, i, 7), faze = w - floor(w);
    nej = min(nej, mix(1, faze * 0.85, (1 - f * f) * plynule(0, 0.12, faze)));
  }
  return nej;
}

// --- mřížka → síť -------------------------------------------------------------------
/** Přibližný tvar funkce na hrubé mřížce, ať se drahý výpočet neopakuje v každém bodě. */
function zhrubni(f, [a, b], h) {
  const n = a.map((v, i) => Math.ceil((b[i] - v) / h) + 2), t = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0, i = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let l = 0; l < n[0]; l++) t[i++] = f(a[0] + l * h, a[1] + j * h, a[2] + k * h);
  return (x, y, z) => {
    x = mez((x - a[0]) / h, 0, n[0] - 1.001); y = mez((y - a[1]) / h, 0, n[1] - 1.001); z = mez((z - a[2]) / h, 0, n[2] - 1.001);
    const i = x | 0, j = y | 0, k = z | 0, o = i + n[0] * (j + n[1] * k), p = n[0], q = n[0] * n[1];
    x -= i; y -= j; z -= k;
    return mix(mix(mix(t[o], t[o + 1], x), mix(t[o + p], t[o + p + 1], x), y), mix(mix(t[o + q], t[o + q + 1], x), mix(t[o + p + q], t[o + p + q + 1], x), y), z);
  };
}

/**
 * Hladká síť povrchu (surface nets). `barva(x, y, z, nx, ny, nz, stin)` vrací [r, g, b, mech].
 */
export function sit(d, [a, b], h, barva) {
  const n = a.map((v, i) => Math.ceil((b[i] - v) / h) + 1), [nx, ny, nz] = n, B = 4;
  const t = new Float32Array(nx * ny * nz), X = i => a[0] + i * h, Y = j => a[1] + j * h, Z = k => a[2] + k * h;
  // Po blocích: kde je povrch daleko, stačí jedna hodnota pro celý blok.
  const dosah = B * h * 0.87 * 1.7;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const s = d(X(i + B / 2 - 0.5), Y(j + B / 2 - 0.5), Z(k + B / 2 - 0.5)), daleko = abs(s) > dosah;
    for (let c = k; c < min(nz, k + B); c++) for (let q = j; q < min(ny, j + B); q++) for (let p = i; p < min(nx, i + B); p++)
      t[p + nx * (q + ny * c)] = daleko ? s : d(X(p), Y(q), Z(c));
  }
  const poz = [], cislo = new Int32Array(t.length).fill(-1), roh = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    let maska = 0;
    for (let c = 0; c < 8; c++) if ((roh[c] = t[o + (c & 1) + nx * ((c >> 1 & 1) + ny * (c >> 2))]) < 0) maska |= 1 << c;
    if (maska === 0 || maska === 255) continue;
    let x = 0, y = 0, z = 0, pocet = 0;
    for (let c = 0; c < 8; c++) for (const e of [1, 2, 4]) if (!(c & e) && (roh[c] < 0) !== (roh[c | e] < 0)) {
      const s = roh[c] / (roh[c] - roh[c | e]);
      x += (c & 1) + (e === 1 ? s : 0); y += (c >> 1 & 1) + (e === 2 ? s : 0); z += (c >> 2) + (e === 4 ? s : 0);
      pocet++;
    }
    cislo[o] = poz.length / 3;
    poz.push(X(i + x / pocet), Y(j + y / pocet), Z(k + z / pocet));
  }
  const idx = [], krok = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k), uvnitr = t[o] < 0;
    for (let e = 0; e < 3; e++) {
      if (uvnitr === t[o + krok[e]] < 0) continue;
      const u = krok[(e + 1) % 3], v = krok[(e + 2) % 3];
      const q = [cislo[o - u - v], cislo[o - v], cislo[o], cislo[o - u]];
      if (!uvnitr) q.reverse();
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const P = new Float32Array(poz), N = new Float32Array(P.length), C = new Float32Array(P.length / 3 * 4), e = h * 0.4;
  for (let i = 0, c = 0; i < P.length; i += 3, c += 4) {
    let x = P[i], y = P[i + 1], z = P[i + 2];
    const s = d(x, y, z);
    let gx = d(x + e, y, z) - d(x - e, y, z), gy = d(x, y + e, z) - d(x, y - e, z), gz = d(x, y, z + e) - d(x, y, z - e);
    if (hypot(gx, gy, gz) < 1e-6) gy = 1; // nulová normála = neplatný bod a záře ho roztáhne přes celý obraz
    const g = hypot(gx, gy, gz);
    // Dotáhnout přesně na povrch: rovný vršek je pak opravdu rovný.
    const kus = mez(s / max(0.5, g / (2 * e)), -h / 2, h / 2);
    gx /= g; gy /= g; gz /= g;
    P[i] = x -= gx * kus; P[i + 1] = y -= gy * kus; P[i + 2] = z -= gz * kus;
    N[i] = gx; N[i + 1] = gy; N[i + 2] = gz;
    const stin = 0.5 * mez(d(x + gx * 1.2, y + gy * 1.2, z + gz * 1.2) / 1.2) + 0.5 * mez(d(x + gx * 4, y + gy * 4, z + gz * 4) / 4);
    C.set(barva(x, y, z, gx, gy, gz, stin), c);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(P, 3));
  geo.setAttribute('normal', new BufferAttribute(N, 3));
  geo.setAttribute('color', new BufferAttribute(C, 4)); // čtvrtá složka = kolik je tu mechu
  geo.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  return geo;
}

// --- barvy -------------------------------------------------------------------------
const rgb = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2);
const mixB = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const TMA = rgb(0x232033), SRST = rgb(0x4e4c5c), SPICKA = rgb(0xa99468), MECH_T = rgb(0x1f5230), MECH_S = rgb(0x6fa53a);
const TLAMA = rgb(0x5e1420), PYSK = rgb(0x6b4358), NEHET = rgb(0x3a3038);

function kuze(x, y, z, ny, stin, hloubka, mechu) {
  const velky = sum(x * 0.09 + 5, y * 0.07, z * 0.09), maly = sum(x * 0.7, y * 0.25, z * 0.7);
  let b = mixB(TMA, SRST, mez(0.25 + velky * 0.6 + maly * 0.3));
  b = mixB(b, SPICKA, (1 - hloubka) ** 3 * 0.55 * maly + 0.1 * velky);
  const m = plynule(0.35, 0.75, ny * 0.75 + sum(x * 0.13, y * 0.13, z * 0.13 + 9) * 0.75 - 0.25 + mechu);
  b = mixB(b, mixB(MECH_T, MECH_S, maly * 0.8 + velky * 0.2), m);
  const s = 0.3 + 0.7 * stin;
  return [b[0] * s, b[1] * s, b[2] * s, m];
}

// --- díly ---------------------------------------------------------------------------
/** Blízkost trasy: vzdálenost k nejbližší ploše, po které se chodí nebo leze (v klidové póze). */
function trasaKolem(obr, cast, [a, b]) {
  const zpet = cast.userData.klid.clone().invert(), blizko = [], bod = new Vector3();
  for (const p of obr.plochy) {
    if (p.volna || p.typ === 'roh' || (p.typ === 'telo' && !/^(paze|predlokti|dlan|chodidlo)P/.test(p.cast.name))) continue;
    const m = zpet.clone().multiply(p.cast.userData.klid).multiply(p.mistni);
    bod.setFromMatrixPosition(m);
    const r = p.pul.length() + 10;
    if (bod.x < a[0] - r || bod.y < a[1] - r || bod.z < a[2] - r || bod.x > b[0] + r || bod.y > b[1] + r || bod.z > b[2] + r) continue;
    // Tělo je trasou jen svrchu; nad každou plochou se počítá i s výškou hrdiny.
    const shora = p.typ === 'telo', nad = p.typ === 'liana' ? 0 : 1.2;
    m.multiply(new Matrix4().makeTranslation(0, shora ? p.pul.y + nad : nad, 0)).invert();
    blizko.push([m.elements, p.pul.x, (shora ? 0 : p.pul.y) + nad, p.pul.z]);
  }
  if (cast.name === 'hlava') { // výdechem se letí, takže i tam musí zůstat volno
    const { od, do: kam } = obr.dech, S = od.clone().add(kam).multiplyScalar(0.5);
    blizko.push([obr.dech.ram.clone().multiply(new Matrix4().makeTranslation(S.x, S.y, S.z)).invert().elements, abs(kam.x - od.x) / 2, abs(kam.y - od.y) / 2, abs(kam.z - od.z) / 2]);
  }
  return zhrubni((x, y, z) => {
    let nej = 99;
    for (const [e, hx, hy, hz] of blizko)
      nej = min(nej, hypot(max(abs(e[0] * x + e[4] * y + e[8] * z + e[12]) - hx, 0), max(abs(e[1] * x + e[5] * y + e[9] * z + e[13]) - hy, 0), max(abs(e[2] * x + e[6] * y + e[10] * z + e[14]) - hz, 0)));
    return nej;
  }, [a, b], 1.5);
}

const kolem = (x, z, r) => atan2(x, z) * r;
// [část, meze, krok mřížky, kvádr z pravidel, volný tvar, [u, v] pro prameny, co přidat nakonec, vršek, po kterém se chodí]
const DILY = {
  trup: {
    meze: [[-35, -10, -18], [35, 82, 20]], krok: 0.62,
    pevny: (x, y, z) => kvadr(x, y - 35, z, 22, 35, 9, 2),
    tvar(x, y, z) {
      let d = elipsoid(x, y - 21, z - 1.5, 23.5, 25, 13.5);                    // břicho
      d = spoj(d, elipsoid(x, y - 50, z, 25, 20, 11.5), 8);                     // hrudník
      d = spoj(d, elipsoid(x, y - 3, z, 21, 9, 10.5), 5);                       // boky
      d = spoj(d, hypot(abs(x) - 23, (y - 60) * 0.95, z) - 10.5, 6);            // ramena
      return spoj(d, kuzel(x, y, z, 0, 57, 0, 0, 62, -2, 14, 9), 6);            // krk, kulatý, ať se hlava může otočit
    },
    uv: (x, y, z) => [kolem(x, z, 17), y],
  },
  hlava: {
    meze: [[-24, -10, -22], [24, 35, 25]], krok: 0.5, vrsek: 29,
    pevny: (x, y, z) => kvadr(x, y - 14.5, z, 17, 14.5, 14, 4),
    tvar(x, y, z) {
      let d = elipsoid(x, y - 13.5, z, 23, 18.5, 19);
      d = spoj(d, elipsoid(x, y - 2, z - 4, 17, 7.5, 13), 5);                   // čelist
      return spoj(d, elipsoid(abs(x) - 14, y - 11, z - 9, 7.5, 7, 8.5), 4);     // tváře
    },
    uv: (x, y, z) => [kolem(x, z, 16), y],
    nakonec(d, x, y, z) {
      // Mezi okem a zuby nesmí nic vyčnívat, jinak by stín lhal o tom, kam oko vidí.
      const pod = mez((16 - y) / 12), stranou = max(-5 * pod - 7.5 - x, x - 13 * pod - 7.5); // jak daleko je bod od výhledu oka na zuby
      if (y > -0.4) d = max(d, z - 14 - 5 * plynule(0, 6, stranou) - 3 * plynule(23, 26, y));
      d = vyrizni(d, hypot(x, (y - 16) * 1.05, z - 13.5) - 7.1, 1.6);           // důlek
      const pysk = hypot(hypot(x / 1.75, (y - 3.2) * 1.12) - 7.1, (z - 13.4) * 0.9) - 2; // prstenec kolem tlamy
      d = spoj(d, max(pysk, y > -0.4 ? z - 14 : z - 20), 1.4);
      d = spoj(d, max(elipsoid(x + 1, y + 3.6, z - 14, 15.5, 3.6, 7.2), y + 0.15), 1.2); // spodní pysk pod zuby
      return vyrizni(d, elipsoid(x, y - 3.4, z - 11, 11.6, 5.2, 9.5), 1);       // hrdlo
    },
    mechu: (x, y) => plynule(18, 30, y) * 0.35,
    barva(b, x, y, z) {
      const uvnitr = plynule(0.4, -0.8, elipsoid(x, y - 3.4, z - 11, 11.6, 5.2, 9.5) - 0.6), ret = plynule(9.8, 8.4, hypot(x / 1.75, (y - 3.2) * 1.12)) * plynule(9, 12, z);
      const c = mixB(mixB(b, PYSK, ret * 0.65), TLAMA, uvnitr), s = mix(1, plynule(2, 15, z), uvnitr);
      return [c[0] * s, c[1] * s, c[2] * s, b[3] * (1 - max(uvnitr, ret))];
    },
  },
  stehno: {
    meze: [[-12, -26, -12], [12, 10, 13]], krok: 0.6,
    pevny: (x, y, z) => kvadr(x, y + 9, z, 6.5, 10.5, 6, 0.8),
    tvar: (x, y, z) => spoj(kuzel(x, y, z, 0, 1, 0, 0, -18, 0, 9.5, 7.6), elipsoid(x, y + 18.5, z - 1.5, 6.8, 5.5, 7), 3),
    uv: (x, y, z) => [kolem(x, z, 8), y],
    nakonec: (d, x, y, z) => max(d, -z - 6), // při kroku se stehno vyklání nad koleno, kde se stojí
  },
  holen: {
    meze: [[-14, -21, -14], [14, 8, 14]], krok: 0.6,
    pevny: (x, y, z) => kvadr(x, y + 9.5, z, 5, 9.5, 5, 0.8),
    tvar: (x, y, z) => spoj(hypot(x, y, z) - 7, max(kuzel(x, y, z, 0, 0, 0, 0, -18, 0, 5.8, 9.2), -y - 18.6), 3), // dole rozšířená jako na kresbě
    uv: (x, y, z) => [kolem(x, z, 8), y],
  },
  chodidlo: {
    meze: [[-12, -7, -18], [12, 5, 24]], krok: 0.55, vrsek: 0,
    pevny: (x, y, z) => kvadr(x, y + 2.8, z - 0.6, 7, 2.8, 15, 0.5),
    tvar: (x, y, z) => spoj(kvadr(x, y + 3.2, z - 0.6, 7.6 + (-y) * 0.35, 3, 15.2, 2.2), elipsoid(x, y + 4.6, z - 1, 10, 3, 16.5), 2),
    uv: (x, y, z) => [x + z, y],
    nakonec(d, x, y, z) {
      for (const [px, r] of [[-6.4, 2.5], [-2.2, 2.9], [2.2, 2.9], [6.4, 2.5]])
        d = spoj(d, max(kvadr(x - px, y + 3.4, z - 17.6 + abs(px) * 0.35, r * 0.78, r * 0.85, 3.6, 1.5), y + 0.4), 0.7);
      return max(d, -y - 5.7);
    },
    barva: (b, x, y, z) => { const n = plynule(18.6, 19.6, z + abs(x) * 0.35) * plynule(-4.6, -3.6, y); return [...mixB(b, NEHET, n), b[3] * (1 - n)]; },
  },
};
// Paže: pravá je silnice, levá jen buší. Kvádr i tvar se zrcadlí podle strany.
const paze = (delka, vyska, sirka, r1, r2, vrsek) => s => ({
  meze: [[min(0, s * delka) - 10, -11, -11], [max(0, s * delka) + 10, 11, 11]], krok: 0.6, vrsek: s < 0 ? vrsek : undefined,
  pevny: (x, y, z) => kvadr(x - s * delka / 2, y, z, delka / 2 + 0.3, vyska, sirka, 0.5),
  tvar(x, y, z) {
    const t = mez(s * x / delka), sval = 1.1 * sin(t * PI);
    return spoj(kuzel(x, y * 1.1, z, 0, 0, 0, s * delka, 0, 0, r1 + sval, r2 + sval), kuzel(x, y, z, s * 3, -4, 0, s * (delka - 3), -3.2, 0, r1 * 0.55, r2 * 0.6), 3);
  },
  uv: (x, y, z) => [x + (z > 0 ? 40 : 0), y],
});
const prsty = (x, y, z, s, body) => {
  let d = 99;
  for (const z0 of [-5.4, -1.8, 1.8, 5.4]) for (let i = 0; i + 1 < body.length; i++) {
    const [ax, ay, ar, sa] = body[i], [bx, by, br, sb] = body[i + 1];
    d = min(d, kuzel(x, y, z, s * ax, ay, z0 * sa, s * bx, by, z0 * sb, ar, br));
  }
  return d;
};
const KONCETINY = {
  paze: paze(34, 3.7, 6, 7.2, 5.6, 3.7),
  predlokti: s => { const D = paze(32, 3.5, 5.8, 5.6, 4.6, 3.5)(s); return s < 0 ? D : { ...D, tvar: (x, y, z) => spoj(kuzel(x, y, z, 0, 0, 0, 19, 0, 0, 4.6, 5.4), kuzel(x, y, z, 19, 0, 0, 32, 0, 0, 5.2, 2.5), 2) }; },
  // Otevřená dlaň s dlouhými prsty; levá ruka je sevřená v pěst.
  dlan: s => s < 0 ? {
    meze: [[-35, -10, -17], [6, 6, 12]], krok: 0.45, vrsek: 2.8, vlastni: true,
    tvar(x, y, z) {
      let d = spoj(kvadr(x + 7.5, y + 0.6, z, 8.6, 3.4, 8, 2.4), kuzel(x, y, z, 2, 0, 0, -6, -1, 0, 4.4, 5), 2);
      d = spoj(d, prsty(x, y, z, -1, [[13, 1.1, 1.75, 1], [22.5, 1.1, 1.6, 1.05], [28, -1.6, 1.35, 1.15], [31, -6, 0.75, 1.2]]), 0.8);
      return spoj(d, min(kuzel(x, y, z, -3, -0.4, -6, -9, -0.8, -11.5, 2.4, 1.9), kuzel(x, y, z, -9, -0.8, -11.5, -14, -2.6, -13.4, 1.9, 0.9)), 1.4);
    },
    uv: (x, y, z) => [x + z, y],
    barva: (b, x, y) => { const n = plynule(-3.6, -4.6, y) * plynule(-28, -29, x); return [...mixB(b, NEHET, n), b[3] * (1 - n)]; },
  } : {
    meze: [[-6, -4, -8], [12, 8, 8]], krok: 0.4, vlastni: true,
    tvar(x, y, z) { // spodek pěsti zůstává tam, kde ho mají pravidla
      let d = spoj(kvadr(x - 3.2, y - 1, z, 3.6, 3.4, 4.3, 1.6), kuzel(x, y, z, -3, 0, 0, 2, 0.4, 0, 2.9, 3.6), 1.6);
      for (const z0 of [-3.9, -1.3, 1.3, 3.9]) d = spoj(d, min(kuzel(x, y, z, 3, 3.6, z0, 8, 2.6, z0, 1.35, 1.6), kuzel(x, y, z, 8, 2.6, z0, 7.4, -1.3, z0, 1.6, 1.35)), 0.3);
      return max(spoj(d, kuzel(x, y, z, 2, -0.4, -5.4, 7.4, 0.4, -6, 1.6, 1.25), 0.6), -y - 2.6);
    },
    uv: (x, y, z) => [x + z, y],
  },
};

/** Všechny díly těla: [{ jmeno, cast, meze, krok, d, barva }]. */
export function dily(obr) {
  const vse = [];
  for (const jmeno of ['trup', 'hlava', ...['stehno', 'holen', 'chodidlo', 'paze', 'predlokti', 'dlan'].flatMap(j => [j + 'P', j + 'L'])]) {
    const druh = jmeno.replace(/[PL]$/, ''), s = jmeno.endsWith('P') ? -1 : 1;
    const D = DILY[druh] ?? KONCETINY[druh](s), cast = obr.cast[jmeno];
    const levaPaze = s > 0 && /paze|predlokti|dlan/.test(druh);
    const trasa = levaPaze ? () => 99 : trasaKolem(obr, cast, D.meze);
    const hloubka = (x, y, z) => { const [u, v] = D.uv(x, y, z); return dosky(u, v); };
    const d = (x, y, z) => {
      const volno = D.vlastni ? 1 : plynule(1.4, /hlava|trup/.test(jmeno) ? 4.5 : 7, trasa(x, y, z));
      const tvar = volno > 0 ? D.tvar(x, y, z) : 0;
      let v = volno >= 1 ? tvar : mix(D.pevny(x, y, z), tvar, volno);
      if (abs(v) < 3) { // prameny jdou vždycky jen dovnitř, u trasy málo
        const rovne = D.vrsek === undefined ? 1 : plynule(0, 1.2, D.vrsek - y);
        v += rovne * hloubka(x, y, z) * (D.vlastni ? 0.35 : mix(0.4, 1.5, volno));
      }
      if (D.vrsek !== undefined) v = max(v, y - D.vrsek);
      return D.nakonec ? D.nakonec(v, x, y, z) : v;
    };
    const barva = (x, y, z, nx, ny, nz, stin) => {
      const b = kuze(x, y, z, ny, stin, hloubka(x, y, z), D.mechu?.(x, y, z) ?? 0);
      return D.barva ? D.barva(b, x, y, z) : b;
    };
    vse.push({ jmeno, cast, meze: D.meze, krok: D.krok, d, barva, trasa });
  }
  return vse;
}
