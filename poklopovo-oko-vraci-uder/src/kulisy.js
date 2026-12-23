// Vzhled všeho, čeho se hrdina dotýká, a porost na těle. Tvary vyplňují kvádry z obr.js:
// co vypadá jako vršek, na tom se stojí, a co vrhá stín, to před okem opravdu chrání.
import * as THREE from '../vendor/three.module.js';
import { sit, sum, spoj, kvadr, kuzel, plynule, mix, mez, dily } from './telo.js';
import { latka, pruhledZblizka, rozkvete } from './latky.js';

const { abs, max, min, hypot, sin, cos, PI, floor } = Math;
export const nahoda = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
const rgb = h => new THREE.Color(h).toArray();
const mixB = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const tmav = (b, s, mech = 0) => [b[0] * s, b[1] * s, b[2] * s, mech];

/** Spojí sítě do jedné, ať se kreslí najednou. */
export function slej(site) {
  const geo = new THREE.BufferGeometry(), idx = [];
  let od = 0;
  for (const s of site) {
    const n = s.attributes.position.count;
    for (let i = 0; i < (s.index ? s.index.count : n); i++) idx.push((s.index ? s.index.getX(i) : i) + od);
    od += n;
  }
  for (const [jm, sl] of [['position', 3], ['normal', 3], ['color', 4]]) {
    const a = new Float32Array(od * sl);
    let o = 0;
    for (const s of site) { a.set(s.attributes[jm].array, o); o += s.attributes[jm].array.length; }
    geo.setAttribute(jm, new THREE.BufferAttribute(a, sl));
  }
  const n = geo.attributes.normal; // nulová normála by v obraze udělala neplatný bod
  for (let i = 0; i < n.count; i++) if (hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.1) n.setXYZ(i, 0, 1, 0);
  geo.setIndex(idx);
  return geo;
}
/** Obyčejné geometrii přidá jednu barvu, aby šla slít s ostatními. */
export function obarvi(geo, barva, mech = 0) {
  const b = [...rgb(barva), mech], n = geo.attributes.position.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set(b, i * 4);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 4));
  return geo;
}

const B = Object.fromEntries(Object.entries({
  skala: 0x6d6a86, skalaT: 0x3a3650, mech: 0x2f7a34, mechS: 0x86bb42, kost: 0xe9dcbc, kostT: 0x8a6f52, zub: 0xf0c53a, zubT: 0x8a5a18,
  drevo: 0x8a6242, drevoT: 0x4a3228, knoflik: 0xd9703c, knoflikT: 0x7a2f22, vlas: 0x4a3340, vlasS: 0xc08a50, roh: 0xc92f2a, rohS: 0xffb27a, rohT: 0x4a1218,
}).map(([k, v]) => [k, rgb(v)]));
const zrno = (x, y, z, f = 1.3) => sum(x * f + 31, y * f, z * f);

const OTVOR = [0.95, 0.8]; // půl šířky a půl hloubky průlezu v římse

// --- tvary ploch: souřadnice kvádru, y nahoru, −z ven od těla --------------------
const TVARY = {
  rimsa(p, liany, otvory = [], mechova = false) {
    const { x: hx, y: hy, z: hz } = p.pul, s = p.mistni.elements[12] * 0.37 + p.mistni.elements[13] * 0.71;
    const d = (x, y, z) => {
      const okraj = 0.32 * zrno(x + s, y * 0.6, z, 0.9);
      let v = kvadr(x, y + 0.75, z - 0.3, hx - okraj * 0.6, hy + 0.75, hz + 0.3 - okraj * 0.6, 0.22);
      const spodek = -z - hz + 0.3 + (-y - 0.35) * 1.15 + 0.5 * zrno(x + s, y, z, 0.6); // zespodu se zužuje ke stěně
      v = max(v, spodek * 0.7);
      for (const [lu, lz, s1] of liany) if (y < 0) v = max(v, -max(abs(x - lu) - s1 - 0.5, z - lz - 0.2));
      if (mechova) { // mech přes hranu přepadá
        const viset = 0.45 + 0.9 * sum(x * 0.9 + s, 3, z * 0.9);
        v = spoj(v, max(kvadr(x, y - hy + viset / 2, z - 0.1, hx + 0.02, viset / 2, hz + 0.02, 0.2), y - hy), 0.25);
      }
      for (const [u, w] of otvory) v = max(v, -kvadr(x - u, 0, z - w, OTVOR[0], 9, OTVOR[1], 0.35) - 0.12 * zrno(x, y, z));
      return max(v, y - hy);
    };
    return [d, [[-hx - 0.5, -2.7, -hz - 0.5], [hx + 0.5, hy + 0.35, hz + 1]], 0.3, (x, y, z, nx, ny, nz, stin) => {
      const m = mechova ? plynule(-0.9, 0, y + 0.4 * zrno(x, y, z)) : plynule(0.7, 0.95, ny * 0.7 + zrno(x, y, z, 0.5) * 0.45), k = zrno(x, y, z);
      return tmav(mixB(mixB(B.skalaT, B.skala, 0.3 + 0.7 * k), mixB(B.mech, B.mechS, mechova ? k : k * 0.4), m * (mechova ? 1 : 0.75)), 0.4 + 0.6 * stin, m);
    }];
  },
  mech: (p, liany, otvory) => TVARY.rimsa(p, liany, otvory, true),
  zebro(p) { // kost: na koncích hlavice, uprostřed užší, vršek rovný
    const { x: hx, y: hy, z: hz } = p.pul;
    const d = (x, y, z) => {
      const uzsi = 0.22 * plynule(1, 0, abs(z + hz * 0.35) / hz);
      const v = spoj(kvadr(x, y + 0.45, z - 0.8, hx - uzsi, hy + 0.45, hz + 0.8, 0.5), hypot((abs(x) - hx * 0.55) * 1.05, y + 0.6, z + hz - 0.85) - 0.8, 0.4);
      return max(v, y - hy, -z - hz);
    };
    return [d, [[-hx - 0.4, -1.8, -hz - 0.4], [hx + 0.4, hy + 0.35, hz + 1.9]], 0.24, (x, y, z, nx, ny, nz, stin) => tmav(mixB(B.kostT, B.kost, mez(0.35 + 0.5 * zrno(x, y, z) + 0.35 * ny)), 0.4 + 0.6 * stin)];
  },
  knoflik(p) { // zašlý knoflík s obrubou a čtyřmi dírkami
    const { x: hx, y: hy, z: hz } = p.pul;
    const d = (x, y, z) => {
      const v = kvadr(x, y + 0.1, z, hx, hy + 0.1, hz, 0.42), dira = hypot(abs(x) - 0.36, abs(z) - 0.5) - 0.17;
      return max(v, y - hy, -max(dira, -y), -max(kvadr(x, 0, z, hx - 0.32, 9, hz - 0.32, 0.3), hy - 0.07 - y));
    };
    return [d, [[-hx - 0.3, -hy - 0.5, -hz - 0.3], [hx + 0.3, hy + 0.3, hz + 0.3]], 0.13, (x, y, z, nx, ny, nz, stin) => tmav(mixB(B.knoflikT, B.knoflik, mez(0.3 + zrno(x, y, z) * 0.5 + (max(abs(x) / hx, abs(z) / hz) > 0.84 ? 0.4 : 0))), hypot(abs(x) - 0.36, abs(z) - 0.5) < 0.2 ? 0.12 : 0.5 + 0.5 * stin)];
  },
  oboci(p, liany) {
    const [d, meze, h] = TVARY.rimsa(p, liany);
    return [d, meze, h, (x, y, z, nx, ny, nz, stin) => tmav(mixB(B.vlas, B.vlasS, zrno(x * 2, y, z * 0.5) * 0.7 + 0.2 * ny), 0.4 + 0.6 * stin)];
  },
  zub(p, liany, otvory, kel = false) {
    const { x: hx, y: hy, z: hz } = p.pul, s = p.mistni.elements[12];
    const d = (x, y, z) => max(kvadr(x, y + 1, z, kel ? hx + 0.1 : hx - 0.12 * plynule(-hy, hy, y) + 0.1 * plynule(0, -hy, y), hy + 1, kel ? hz + 0.1 : hz - 0.1, kel ? 0.3 : 0.55) + 0.12 * zrno(x + s, y * 0.4, z, 0.9), y - hy, kel ? -y - hy : -99);
    return [d, [[-hx - 0.5, -hy - 2, -hz - 0.5], [hx + 0.5, hy + 0.35, hz + 0.5]], 0.27, (x, y, z, nx, ny, nz, stin) => {
      const k = zrno(x + s, y * 0.35, z), skvrna = plynule(0.62, 0.75, sum(x * 0.8 + s, y * 0.8, z * 0.8));
      return tmav(mixB(mixB(B.zubT, kel ? B.kost : B.zub, plynule(-hy - 0.5, hy * 0.6, y + k)), B.rohT, skvrna * 0.6), 0.5 + 0.5 * stin);
    }];
  },
  ukryt(p) {
    if (p.cast.name === 'hlava') return TVARY.zub(p, [], [], true); // kel a pysk v tlamě
    // vztyčený kámen, vyplňuje kvádr až po hrany, aby jeho stín mluvil pravdu
    const { x: hx, y: hy, z: hz } = p.pul, s = p.mistni.elements[12] + p.mistni.elements[14];
    const d = (x, y, z) => kvadr(x, y, z, hx + 0.06, hy + 0.06, hz + 0.06, 0.16) + 0.14 * zrno(x + s, y, z, 0.8);
    return [d, [[-hx - 0.4, -hy - 0.4, -hz - 0.4], [hx + 0.4, hy + 0.4, hz + 0.4]], 0.2, (x, y, z, nx, ny, nz, stin) => {
      const k = zrno(x + s, y, z), m = plynule(0.75, 1, ny * 0.6 + k * 0.6);
      return tmav(mixB(mixB(B.skalaT, B.skala, 0.4 + 0.8 * k), B.mechS, m), 0.5 + 0.5 * stin, m);
    }];
  },
  prekazka(p) { // padlý kmen napříč paží
    const { x: hx, y: hy, z: hz } = p.pul;
    const d = (x, y, z) => max(min(hypot(x * hy / hx, y) - hy + 0.09 * sum(Math.atan2(x, y) * 5, z * 0.4, 1), kuzel(x, y, z, 0, 0, 2, 0.2, 1.2, 3, 0.17, 0.1), kuzel(x, y, z, 0, 0, -3, -0.2, 1, -3.6, 0.15, 0.08)), abs(z) - hz);
    return [d, [[-hx - 0.4, -hy - 0.3, -hz - 0.3], [hx + 0.4, 1.6, hz + 0.3]], 0.16, (x, y, z, nx, ny, nz, stin) => {
      const konec = abs(nz) > 0.8, m = plynule(0.8, 1.1, ny * 0.7 + zrno(x, y, z, 0.8) * 0.6);
      return tmav(mixB(konec ? mixB(B.vlasS, B.drevo, 0.5 + 0.5 * sin(hypot(x, y) * 40)) : mixB(B.drevoT, B.drevo, zrno(x * 3, y * 3, z * 0.4)), B.mechS, m), 0.5 + 0.5 * stin, m);
    }];
  },
  houpacka(p) { // prkna svázaná provazem
    const { x: hx, y: hy, z: hz } = p.pul, sirka = 2 * hx / 5;
    const d = (x, y, z) => {
      const i = mez(floor((x + hx) / sirka), 0, 4), px = x + hx - (i + 0.5) * sirka;
      return min(max(kvadr(px, y, z + 0.12 * sin(i * 4), sirka / 2 - 0.03, hy, hz - 0.1, 0.06), y - hy), hypot(y + 0.32, abs(z) - hz * 0.65) - 0.1, hypot(abs(x) - 1.1, z) - 0.1 + (y < 0 ? 0 : 9));
    };
    return [d, [[-hx - 0.3, -0.7, -hz - 0.4], [hx + 0.3, hy + 0.2, hz + 0.4]], 0.09, (x, y, z, nx, ny, nz, stin) => tmav(mixB(B.drevoT, B.drevo, zrno(x * 3 + floor((x + hx) / sirka) * 7, y, z * 0.4)), 0.5 + 0.5 * stin)];
  },
  // Velký zahnutý roh. Pravidla znají jen jeho patu, výš už hrdina nedosáhne.
  roh(p) {
    const s = Math.sign(p.mistni.elements[12]), body = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; body.push([s * (5.2 * sin(t * 2.1)), -4 + 13.5 * t, -4 * t * t + 2 * t, mix(2.05, 0.16, t ** 1.15)]); }
    const d = (x, y, z) => {
      let v = 99, kde = 0;
      for (let i = 0; i < 9; i++) {
        const a = body[i], b = body[i + 1], w = kuzel(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3]);
        if (w < v) { v = w; kde = y; }
      }
      return v + 0.09 * (0.5 + 0.5 * sin(kde * 5));
    };
    return [d, [[-3 + min(0, s * 5), -5, -4.5], [3 + max(0, s * 5), 10.2, 3]], 0.3, (x, y, z, nx, ny, nz, stin) => tmav(mixB(mixB(B.rohT, B.roh, plynule(-4, 1, y + zrno(x, y, z))), B.rohS, plynule(4, 9.5, y)), (0.55 + 0.45 * stin) * (0.75 + 0.25 * sin(y * 5)))];
  },
};
const LATKY = { rimsa: 'kamen', mech: 'kamen', ukryt: 'kamen', zebro: 'kost', roh: 'kost', zub: 'kost', knoflik: 'kost', oboci: 'srst', prekazka: 'kura', houpacka: 'kura' };

/** Otep slámy na jednu drolivou plošku (společná, jen se roztáhne). */
function otep() {
  const stebla = [];
  for (let i = 0; i < 64; i++) {
    const s = new THREE.CylinderGeometry(0.075, 0.06, 2.05 + nahoda() * 0.2, 4, 1).rotateX(PI / 2);
    s.rotateY((nahoda() - 0.5) * 0.16);
    s.translate((nahoda() * 2 - 1) * 0.92, 0.9 - floor(i / 16) * 0.5 - nahoda() * 0.14, (nahoda() - 0.5) * 0.16);
    stebla.push(obarvi(s, [0xf2cf62, 0xd9a83c, 0xffe28c, 0xb98a30][floor(nahoda() * 4)]));
  }
  for (const z of [-0.5, 0.45]) stebla.push(obarvi(new THREE.BoxGeometry(2, 2, 0.07).translate(0, 0, z), 0x9a4a34));
  return slej(stebla);
}
/** List: prohnutý lístek s ohnutou špičkou, kouká k −z. */
function list() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, -0.38, 0.1, -0.1, 0, 0.05, -0.2, 0.38, 0.1, -0.1, 0, -0.62, -0.28], 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  g.computeVertexNormals();
  return g;
}
/** Květ s pěti okvětními lístky, kouká k +z. */
export function kvet() {
  const listky = Array.from({ length: 5 }, (_, i) => obarvi(new THREE.CircleGeometry(0.42, 7).scale(0.72, 1, 1).translate(0, 0.52, 0).rotateX(0.4).rotateZ(i * PI * 2 / 5), 0xffffff));
  return slej([...listky, obarvi(new THREE.SphereGeometry(0.24, 8, 5).scale(1, 1, 0.6).translate(0, 0, 0.12), 0xffb020)]);
}
/** Trs: tenká ohnutá stébla dolů (−y) a od těla (+z). Normály má podle kůže, takže se srst osvětlí jako celek. */
function trs(stebel, sirka, rozpeti, ohyb) {
  const poz = [], idx = [], barvy = [], norm = [];
  for (let i = 0; i < stebel; i++) {
    const t0 = stebel > 1 ? i / (stebel - 1) * 2 - 1 : 0, u = t0 * 0.35 + (nahoda() - 0.5) * 0.3, l = 0.7 + nahoda() * 0.5, x0 = t0 * rozpeti, z0 = (nahoda() - 0.5) * 0.12, o = ohyb * (0.6 + nahoda() * 0.8), j0 = 0.75 + nahoda() * 0.4;
    for (let k = 0; k < 4; k++) {
      const t = k / 3, w = sirka * (1 - t * t) + 0.004, y = -l * t, z = z0 + o * sin(t * 2.2) + 0.03, x = x0 + u * t * t * l;
      for (const s of k < 3 ? [-1, 1] : [0]) { poz.push(x + s * w, y, z); norm.push(s * 0.35, -0.15 + 0.3 * t, 0.95); const j = j0 * (0.42 + 0.85 * t); barvy.push(j, j, j); }
      if (k) { const o = poz.length / 3, a = k < 3 ? [o - 4, o - 3, o - 2, o - 1] : [o - 3, o - 2, o - 1, o - 1]; idx.push(a[0], a[2], a[1]); if (k < 3) idx.push(a[1], a[2], a[3]); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(barvy, 3));
  g.setIndex(idx);
  return g;
}

const barvaListu = b => b.set([0x4fbf5a, 0x7fd35c, 0x2f9c62, 0xa6e06a][floor(nahoda() * 4)]).multiplyScalar(0.7 + 0.5 * nahoda());

/** Oblékne obra. Vrací, co se má hýbat; neviditelné kvádry pro stín pod hrdinou staví pohled.js. */
export function oblekni(obr) {
  const latky = {
    kuze: rozkvete(latka('srst', { meritko: 0.13, sila: 1.1 }), 'obr'), kamen: rozkvete(latka('kamen', { meritko: 0.2, sila: 0.9 }), 'obr'), kura: latka('kura', { meritko: 0.45 }), srst: latka('srst', { meritko: 0.3 }),
    kost: latka('kura', { meritko: 0.14, sila: 0.5, roughness: 0.45, okraj: 0.5 }), slama: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0x4a3208 }),
  };
  const pridej = (geo, mat, rodic, stin = true) => {
    const t = new THREE.Mesh(geo, mat);
    t.castShadow = stin; t.receiveShadow = true;
    rodic.add(t);
    return t;
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), MM = new THREE.Matrix4(), barva = new THREE.Color();
  const klid = p => p.cast.userData.klid.clone().multiply(p.mistni);
  const sada = (geo, mat, rodic, kusy) => { // kusy: [matice, barva]
    const t = new THREE.InstancedMesh(geo, mat, kusy.length);
    kusy.forEach(([m, b], i) => { t.setMatrixAt(i, m); t.setColorAt(i, b); });
    t.receiveShadow = true; t.castShadow = false;
    rodic.add(t);
    return t;
  };

  // --- kůže a chlupy ---
  const geoTrs = trs(9, 0.045, 0.42, 0.24), geoTrava = trs(6, 0.034, 0.3, 0.2);
  // Oboustranná srst by se zezadu osvětlila naopak, proto se normála neotáčí.
  const latkaTrs = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  latkaTrs.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  latkaTrs.customProgramCacheKey = () => 'trs';
  rozkvete(latkaTrs, 'obr');
  const geoKvet = kvet(), latkaKvetu = rozkvete(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, emissive: 0x2a1418 }), 'kvet'); // rozkvetou až na konci, do té doby mají nulovou velikost
  const kuzeRuky = rozkvete(latka('srst', { meritko: 0.13, sila: 1.1, uhybej: true }), 'obr'), trsRuky = pruhledZblizka(Object.assign(latkaTrs.clone(), { onBeforeCompile: latkaTrs.onBeforeCompile, customProgramCacheKey: latkaTrs.customProgramCacheKey })); // clone() úpravy shaderu nekopíruje
  for (const D of dily(obr)) {
    const ruka = /^(paze|predlokti|dlan)L/.test(D.jmeno);
    const geo = sit(D.d, D.meze, D.krok, D.barva);
    pridej(geo, ruka ? kuzeRuky : latky.kuze, D.cast).name = 'kuze';
    const P = geo.attributes.position.array, G = geo.attributes.normal.array, C = geo.attributes.color.array, pocet = P.length / 3, kusy = [];
    const hlava = D.jmeno === 'hlava', chce = pocet * D.krok * D.krok * (hlava ? 1.25 : 0.95);
    for (let i = 0; i < chce; i++) {
      const j = floor(nahoda() * pocet);
      N.fromArray(G, j * 3); V.fromArray(P, j * 3);
      const dal = D.trasa(V.x, V.y, V.z);
      if (N.y > 0.55 || dal < 1.3 || (hlava && V.z > 1 && hypot(V.x / 1.1, V.y - 9) < 15) || (/dlan|chodidlo/.test(D.jmeno) && nahoda() < 0.8)) continue;
      Y.set(0, 1, 0).addScaledVector(N, -N.y);
      if (Y.lengthSq() < 0.02) Y.set(1, 0, 0).addScaledVector(N, -N.x);
      Y.normalize().applyAxisAngle(N, (nahoda() - 0.5) * 0.7);
      X.crossVectors(Y, N);
      const v = mix(0.6, 2.7, plynule(1.3, 8, dal)) * (0.7 + 0.7 * nahoda()) * (/dlan|chodidlo/.test(D.jmeno) ? 0.6 : 1);
      M.makeBasis(X, Y, N).scale(S.set(v * 1.25, v, v)).setPosition(V.addScaledVector(N, -0.12));
      if (C[j * 4] + C[j * 4 + 1] < 0.012) continue; // ve škvírách by byly černé cáry
      barva.fromArray(C, j * 4).multiplyScalar(mix(1.7, 1.1, C[j * 4 + 3]) + nahoda() * 0.8).lerp(new THREE.Color(0xb39a66), nahoda() ** 2 * 0.3);
      kusy.push([M.clone(), barva.clone()]);
    }
    if (kusy.length) sada(geoTrs, ruka ? trsRuky : latkaTrs, D.cast, kusy).name = 'srst';
    const kvety = [];
    for (let i = 0; i < pocet * D.krok * D.krok * 0.11; i++) {
      const j = floor(nahoda() * pocet);
      N.fromArray(G, j * 3); V.fromArray(P, j * 3).addScaledVector(N, 0.35);
      if (hlava && V.z > 8 && hypot(V.x / 1.1, V.y - 9) < 15) continue; // obličej zůstane volný
      Q.setFromUnitVectors(Z.set(0, 0, 1), N);
      kvety.push([M.compose(V, Q, S.setScalar(0.7 + 1.1 * nahoda() ** 2)).clone(), barva.set([0xe6d8cc, 0xff7fa6, 0xffc23a, 0xb08cff, 0xff9a8a][floor(nahoda() * 5)]).clone()]);
    }
    if (kvety.length) { const t = sada(geoKvet, latkaKvetu, D.cast, kvety); t.count = 1; t.name = 'kvety'; } // jeden (neviditelný) stačí, aby byly na kartě připravené
  }

  // --- zubatá ofina kolem temene: zakryje rovnou hranu. Nad obočím je krátká, ať hrdinovi nevisí do hlavy ---
  const vlasy = [], uKraje = (x, z, u, delka) => {
    Q.setFromEuler(new THREE.Euler(0, u + (nahoda() - 0.5) * 0.7, 0));
    const v = delka * (0.75 + nahoda() * 0.5);
    vlasy.push([new THREE.Matrix4().compose(new THREE.Vector3(x, 29.35 - nahoda() * 0.5, z), Q, new THREE.Vector3(2.2 + nahoda(), v, 2.2 + nahoda() * 2)), new THREE.Color(0x4a4658).lerp(new THREE.Color(nahoda() < 0.35 ? 0x7fae4a : 0xa08a60), nahoda() * 0.7)]);
  };
  for (let i = 0; i < 150; i++) {
    const t = nahoda() * 2 - 1;
    uKraje(t * 16.8, 13.7, 0, abs(t) > 0.72 && t > 0 ? 7 : 2.3); uKraje(-16.8, t * 13.6, -PI / 2, 1.9); uKraje(16.8, t * 13.6, PI / 2, 5.5);
    if (t * 16.8 > -2) uKraje(t * 16.8, -13.7, PI, 5);
  }
  sada(geoTrs, latkaTrs, obr.cast.hlava, vlasy);

  // --- plochy ---
  const skupiny = new Map(), liany = obr.plochy.filter(p => p.typ === 'liana'), geoOtep = otep(), geoList = list(), stonky = new Map(), listy = new Map(), porost = new Map();
  const k = (mapa, klic) => mapa.get(klic) ?? mapa.set(klic, []).get(klic);
  for (const p of obr.plochy) {
    if (p.typ === 'telo') continue;
    if (p.typ === 'drobiva') {
      const t = p.obraz = pridej(geoOtep, latky.slama, p.cast);
      p.mistni.decompose(t.position, t.quaternion, t.scale);
      t.scale.copy(p.pul);
      t.userData.x = t.position.x;
      continue;
    }
    if (p.typ === 'liana') {
      const { x: hx, y: hy } = p.pul, n = max(2, Math.round(hx * 1.7));
      for (let i = 0; i < n; i++) {
        const x0 = n > 1 ? mix(-hx + 0.25, hx - 0.25, i / (n - 1)) : 0, f = nahoda() * 6;
        const cesta = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, j) => new THREE.Vector3(x0 + 0.3 * sin(j * 1.4 + f), mix(hy, -hy - 0.5 * nahoda(), j / 8), 0.02 + 0.06 * cos(j * 2 + f))));
        k(stonky, p.cast).push(obarvi(new THREE.TubeGeometry(cesta, 22, 0.085 + 0.05 * nahoda(), 5), 0x7a5a34).applyMatrix4(p.mistni));
      }
      for (let i = 0; i < hx * hy * 4 * 8; i++) {
        const v = 0.45 + nahoda() * 0.45, kvet = nahoda() < 0.05;
        Q.setFromEuler(new THREE.Euler((nahoda() - 0.3) * 0.7, (nahoda() - 0.5) * 0.9, (nahoda() - 0.5) * 1.6));
        M.compose(V.set((nahoda() * 2 - 1) * (hx + 0.1), (nahoda() * 2 - 1) * hy, -0.02 - nahoda() * 0.14), Q, S.setScalar(kvet ? 0.36 : v)).premultiply(p.mistni);
        if (kvet) barva.set(0xffe9a8); else barvaListu(barva);
        k(listy, p.cast).push([M.clone(), barva.clone()]);
      }
      continue;
    }
    // Liány, které k římse vedou zespodu nebo visí před ní, si v jejím spodku nechají místo.
    const zpet = klid(p).invert(), okolo = [];
    const otvory = liany.filter(l => l.cil?.deska === p).map(({ cil }) => {
      V.set(cil.otvor[0], cil.bod.y, cil.otvor[1]).applyMatrix4(cil.ram).applyMatrix4(M.copy(p.mistni).invert());
      return [V.x, V.z];
    });
    for (const l of liany) if (l.cil?.deska !== p) {
      M.multiplyMatrices(zpet, klid(l)); V.setFromMatrixPosition(M);
      if (M.elements[10] > 0.9 && abs(V.x) < p.pul.x + l.pul.x && V.y - l.pul.y < 0 && V.y + l.pul.y > -4) okolo.push([V.x, V.z, l.pul.x]);
    }
    const [d, meze, h, b] = TVARY[p.typ](p, okolo, otvory);
    k(skupiny, p.cast.name + '/' + LATKY[p.typ] + (p.typ === 'prekazka' ? '/bez' : '')).push(sit(d, meze, h, b).applyMatrix4(p.mistni));
    for (const [u, w] of otvory) for (let i = 0; i < 46; i++) { // průlez je zarostlý listím, takže na něm jde i stát
      const kraj = nahoda() < 0.35, x = (nahoda() * 2 - 1) * (OTVOR[0] + (kraj ? 0.45 : 0)), z = (nahoda() * 2 - 1) * (OTVOR[1] + (kraj ? 0.4 : 0));
      Q.setFromEuler(new THREE.Euler(PI / 2 + (nahoda() - 0.5) * 0.7, (nahoda() - 0.5) * 0.7, nahoda() * 6.3));
      M.compose(V.set(u + x, p.pul.y + 0.02 + nahoda() * 0.1, w + z), Q, S.setScalar(0.55 + nahoda() * 0.4)).premultiply(p.mistni);
      k(listy, p.cast).push([M.clone(), barvaListu(barva).clone()]);
    }
    if (p.typ === 'mech') { // tráva a svítící houby: tady se bude hrdina vracet
      for (let i = 0; i < p.pul.x * p.pul.z * 4 * 3.6; i++) {
        const v = 0.25 + nahoda() * 0.3;
        M.compose(V.set((nahoda() * 2 - 1) * (p.pul.x - 0.1), p.pul.y - 0.05, (nahoda() * 2 - 1) * (p.pul.z - 0.1)), Q.setFromEuler(new THREE.Euler(PI, nahoda() * 6.3, 0)), S.set(v * 1.6, v, v * 1.6)).premultiply(p.mistni);
        k(porost, p.cast).push([M.clone(), barva.set(nahoda() < 0.8 ? 0x6faf3c : 0xb7c95a).multiplyScalar(0.6 + 0.8 * nahoda()).clone()]);
      }
    }
  }
  for (const [klic, site] of skupiny) { const [c, m, bez] = klic.split('/'); pridej(slej(site), latky[m], obr.cast[c], !bez); }
  for (const [c, site] of stonky) pridej(slej(site), latky.kura, c, false);
  const latkaListu = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, emissive: 0x0c2a10 });
  for (const [c, kusy] of listy) sada(geoList, latkaListu, c, kusy);
  for (const [c, kusy] of porost) sada(geoTrava, latkaTrs, c, kusy).name = 'srst';

  // --- ohebné konce lián: od stěny k průlezu, natahují se s krokem ---
  const DILKU = 14, konce = liany.filter(l => l.cil).flatMap(l => { // širokou liánu tvoří víc pramenů, u průlezu se sejdou
    const n = l.pul.x > 2 ? 5 : 3;
    return Array.from({ length: n }, (_, i) => ({ l, s: i / (n - 1) * 2 - 1, f: nahoda() * 6, lok: new THREE.Vector3((i / (n - 1) * 2 - 1) * l.pul.x * 0.75, l.pul.y - 0.4, 0) }));
  });
  const stonek = obarvi(new THREE.CylinderGeometry(0.1, 0.1, 1, 6).translate(0, 0.5, 0), 0x7a5a34), svet = obr.koren.parent;
  const bila = Array.from({ length: konce.length * DILKU }, () => [new THREE.Matrix4(), new THREE.Color(1, 1, 1)]);
  const dilky = sada(stonek, latky.kura, svet, bila), naListy = 5;
  const ohebne = sada(geoList, latkaListu, svet, Array.from({ length: bila.length * naListy }, () => [new THREE.Matrix4(), barvaListu(new THREE.Color())]));
  dilky.frustumCulled = ohebne.frustumCulled = false;
  const nahodne = Array.from({ length: ohebne.count }, () => ({ x: (nahoda() - 0.5) * 0.75, z: -0.08 - nahoda() * 0.2, q: new THREE.Quaternion().setFromEuler(new THREE.Euler((nahoda() - 0.3) * 0.7, (nahoda() - 0.5) * 0.9, (nahoda() - 0.5) * 1.6)), v: 0.5 + nahoda() * 0.4 }));
  const dolu = new THREE.Vector3(), nahore = new THREE.Vector3(), ohni = () => {
    konce.forEach(({ l, s, f, lok }, i) => {
      const cesta = obr.prulez(l, lok, 0.5, s);
      cesta.getPoint(0, dolu);
      Z.set(0, 0, 1).transformDirection(l.m);
      for (let j = 0; j < DILKU; j++) {
        cesta.getPoint((j + 1) / DILKU, nahore);
        nahore.addScaledVector(X.crossVectors(Y.set(0, 1, 0), Z), 0.1 * sin(j * 1.1 + f) * (j + 1 < DILKU ? 1 : 0));
        const delka = Y.subVectors(nahore, dolu).length();
        Y.divideScalar(delka); X.crossVectors(Y, Z).normalize(); N.crossVectors(X, Y);
        const o = i * DILKU + j;
        dilky.setMatrixAt(o, M.makeBasis(X, Y, N).scale(S.set(1, delka * 1.04, 1)).setPosition(dolu));
        M.makeBasis(X, Y, N).setPosition(dolu);
        for (let w = 0; w < naListy; w++) {
          const r = nahodne[o * naListy + w];
          ohebne.setMatrixAt(o * naListy + w, MM.compose(V.set(r.x, delka * w / naListy, r.z), r.q, S.setScalar(r.v)).premultiply(M));
        }
        dolu.copy(nahore);
      }
    });
    dilky.instanceMatrix.needsUpdate = ohebne.instanceMatrix.needsUpdate = true;
  };

  // --- svítící houby u zadní hrany mechů ---
  const latkaHub = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x1fb8a0, emissiveIntensity: 0.6, roughness: 0.5 });
  const klobouk = slej([obarvi(new THREE.SphereGeometry(0.3, 12, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.75, 1).translate(0, 0.5, 0), 0x9ffff0), obarvi(new THREE.CylinderGeometry(0.06, 0.09, 0.52, 7).translate(0, 0.25, 0), 0xd8fff4)]);
  const houby = new Map();
  for (const p of obr.plochy) if (p.typ === 'mech' && !/dlan/.test(p.cast.name) && p.mech !== 11) for (let i = 0; i < 7; i++) {
    const v = 0.6 + nahoda() * 1.1, s = nahoda() < 0.5 ? -1 : 1;
    M.compose(V.set(s * (p.pul.x - 0.3 - nahoda() * 1.6), p.pul.y - 0.05, p.pul.z - 0.35 - nahoda() * 0.5), Q.setFromEuler(new THREE.Euler((nahoda() - 0.5) * 0.4, 0, (nahoda() - 0.5) * 0.4)), S.setScalar(v)).premultiply(p.mistni);
    k(houby, p.cast).push([M.clone(), barva.setScalar(0.8 + nahoda() * 0.4).clone()]);
  }
  for (const [c, kusy] of houby) sada(klobouk, latkaHub, c, kusy);

  // --- provazy ---
  const provaz = obarvi(new THREE.CylinderGeometry(0.1, 0.1, 8.7, 7), 0xa88a58);
  for (const c of ['houpacka', 'nausnice0', 'nausnice1']) for (const x of [-1.1, 1.1]) pridej(provaz, latky.kura, obr.cast[c]).position.set(x, -4.35, 0);
  const zlato = new THREE.MeshStandardMaterial({ color: 0xffc34a, metalness: 0.85, roughness: 0.3 });
  for (const i of [0, 1]) pridej(new THREE.TorusGeometry(1.35, 0.24, 10, 28), zlato, obr.cast['nausnice' + i]).position.set(0, 0.2, 0);

  // --- zuby jen na okrasu: černé pahýly dole, žluté a černé špičáky nahoře, všechny schované v tlamě ---
  const ozdobne = [];
  for (let i = 0; i < 9; i++) {
    const x = -9 + i * 2.25, v = 8 - 0.05 * x * x, cerny = i % 2, l = 2.6 + (i % 3) * 0.6;
    ozdobne.push(obarvi(new THREE.ConeGeometry(0.95, l, 7).rotateX(PI).scale(1, 1, 0.8).translate(x, v - l / 2 + 0.5, 11.6), cerny ? 0x2a2230 : 0xe8bc3c));
  }
  for (const [x, l] of [[-4.6, 2], [0.5, 2.3], [6.2, 2.4], [12.2, 1.6]]) ozdobne.push(obarvi(new THREE.CylinderGeometry(0.55, 0.85, l, 7).translate(x, l / 2 - 1, 12.4), 0x2a2230));
  pridej(slej(ozdobne), latky.kost, obr.cast.hlava, false);

  return { latky, slama: latky.slama, ohni };
}
