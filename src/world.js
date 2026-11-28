// Generovaná noční krajina, do které se kresby postaví.
//
// Pravidlo, které drží celý vzhled: prostředí je nasvícené, kresby ne.
// Prostředí používá materiály reagující na světlo, výstřižky MeshBasicMaterial.
// Světlo se jich proto vůbec nedotkne a dětské barvy zůstanou, jaké jsou.
import * as THREE from 'three';

export const OBZOR = 0x16202e;      // barva u obzoru; stejnou má mlha
const NAHORE     = 0x070b14;        // obloha v zenitu
const MESIC      = new THREE.Vector3(-26, 19, -46);

// --- šum ---------------------------------------------------------------
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const hladce = t => t * t * (3 - 2 * t);
function sum(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = hladce(x - xi), v = hladce(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
const kopcovitost = (x, y) =>
  sum(x, y) * 0.6 + sum(x * 2.1, y * 2.1) * 0.3 + sum(x * 4.7, y * 4.7) * 0.1;

/** 0 na herní dráze, 1 daleko od ní — aby se kopce nevalily přes hřiště. */
const mimoDrahu = z => {
  const d = Math.abs(z);
  if (d < 4.5) return 0;
  if (d > 13) return 1;
  return hladce((d - 4.5) / 8.5);
};

// --- díly krajiny ------------------------------------------------------

/** Obloha: koule s přechodem zevnitř, k tomu hvězdy a měsíc. */
export function obloha() {
  const g = new THREE.Group();

  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#' + NAHORE.toString(16).padStart(6, '0'));
  grad.addColorStop(0.62, '#121c2b');
  grad.addColorStop(0.80, '#' + OBZOR.toString(16).padStart(6, '0'));
  grad.addColorStop(1.00, '#0e151f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(
    new THREE.SphereGeometry(140, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })));

  // hvězdy jen v horní půlce, ať nesvítí ze země
  const n = 420, poz = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = Math.random() * Math.PI * 2, f = Math.acos(Math.random() * 0.92);
    poz[i*3]   = 130 * Math.sin(f) * Math.cos(t);
    poz[i*3+1] = 130 * Math.cos(f);
    poz[i*3+2] = 130 * Math.sin(f) * Math.sin(t);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(poz, 3));
  g.add(new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xcfe2f7, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.75, fog: false })));

  // měsíc a jeho svit
  const mesic = new THREE.Mesh(new THREE.CircleGeometry(3.1, 32),
    new THREE.MeshBasicMaterial({ color: 0xe8f0ff, fog: false }));
  mesic.position.copy(MESIC);
  g.add(mesic);
  const zar = new THREE.Mesh(new THREE.CircleGeometry(8.5, 32),
    new THREE.MeshBasicMaterial({ color: 0x7e9fd0, transparent: true, opacity: 0.16, fog: false }));
  zar.position.copy(MESIC).setZ(MESIC.z - 0.5);
  g.add(zar);

  return g;
}

/** Terén: zvlněná pláň, ale podél herní dráhy srovnaná do roviny. */
export function teren() {
  const SIR = 150, HLOUB = 110, DILKY = 150;
  const geo = new THREE.PlaneGeometry(SIR, HLOUB, DILKY, Math.round(DILKY * HLOUB / SIR));
  const poz = geo.attributes.position;
  const barvy = new Float32Array(poz.count * 3);
  const nizko = new THREE.Color(0x1c2b27), vysoko = new THREE.Color(0x37484b);

  for (let i = 0; i < poz.count; i++) {
    const x = poz.getX(i), z = -poz.getY(i);          // rovina je zatím svislá
    const v = (kopcovitost(x * 0.045 + 10, z * 0.045 + 10) - 0.45) * 13 * mimoDrahu(z);
    poz.setZ(i, v);
    const t = Math.min(1, Math.max(0, v / 5 + 0.25));
    const c = nizko.clone().lerp(vysoko, t);
    barvy[i*3] = c.r; barvy[i*3+1] = c.g; barvy[i*3+2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(barvy, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.02;
  mesh.receiveShadow = true;        // sem padají stíny kreseb
  return mesh;
}

/** Les v dálce: tmavé jehlany různých velikostí, nikdy ne na herní dráze. */
export function les(pocet = 90) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x101a22 });
  const kmen = new THREE.MeshLambertMaterial({ color: 0x0c1218 });
  for (let i = 0; i < pocet; i++) {
    const x = (hash(i, 1) - 0.5) * 130;
    const z = -14 - hash(i, 2) * 62;
    if (Math.abs(x) < 9 && z > -26) continue;           // nestavět za strom
    const v = 3 + hash(i, 3) * 7;
    const t = new THREE.Mesh(new THREE.ConeGeometry(v * 0.26, v, 6), mat);
    const y = (kopcovitost(x * 0.045 + 10, z * 0.045 + 10) - 0.45) * 13 * mimoDrahu(z);
    t.position.set(x, y + v / 2, z);
    g.add(t);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(v * 0.05, v * 0.07, v * 0.3, 5), kmen);
    k.position.set(x, y + v * 0.15, z);
    g.add(k);
  }
  return g;
}

/** Kameny podél dráhy, ať země není holá deska. */
export function kameny(pocet = 26) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x232d38, flatShading: true });
  for (let i = 0; i < pocet; i++) {
    const x = (hash(i, 7) - 0.5) * 34;
    const z = -5 - hash(i, 8) * 12;
    if (Math.abs(x) < 6 && z > -7) continue;            // ne doprostřed hřiště
    const r = 0.25 + hash(i, 9) * 0.75;
    const geo = new THREE.IcosahedronGeometry(r, 0);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {                 // rozhrkat, ať nejsou kulaté
      p.setXYZ(j, p.getX(j) * (0.7 + hash(i * 31 + j, 3) * 0.6),
                  p.getY(j) * (0.5 + hash(i * 31 + j, 4) * 0.5),
                  p.getZ(j) * (0.7 + hash(i * 31 + j, 5) * 0.6));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    const y = (kopcovitost(x * 0.045 + 10, z * 0.045 + 10) - 0.45) * 13 * mimoDrahu(z);
    m.position.set(x, y + r * 0.35, z);
    m.rotation.y = hash(i, 11) * 6.28;
    g.add(m);
  }
  return g;
}

/**
 * Popředí: tmavé trsy a kameny PŘED herní dráhou. Když se kamera pohne,
 * posunou se mnohem víc než vzdálený les — a teprve z toho rozdílu oko pozná
 * hloubku. Bez popředí vypadá scéna jako obraz, i když 3D je.
 */
export function popredi(pocet = 34) {
  const g = new THREE.Group();
  const kamen = new THREE.MeshLambertMaterial({ color: 0x0c1119, flatShading: true });
  const trs = new THREE.MeshLambertMaterial({ color: 0x0a1017, flatShading: true });

  for (let i = 0; i < pocet; i++) {
    const x = (hash(i, 21) - 0.5) * 30;
    const z = 2.6 + hash(i, 22) * 4.2;             // mezi dráhou a kamerou
    const trsovite = hash(i, 23) > 0.45;

    if (trsovite) {                                 // trs trávy: pár hrotů
      const h = 0.5 + hash(i, 24) * 0.75;
      for (let j = 0; j < 3; j++) {
        const stebl = new THREE.Mesh(new THREE.ConeGeometry(0.07, h * (0.6 + hash(i * 7 + j, 25) * 0.6), 4), trs);
        stebl.position.set(x + (hash(i * 7 + j, 26) - 0.5) * 0.5, h * 0.35, z + (hash(i * 7 + j, 27) - 0.5) * 0.4);
        stebl.rotation.z = (hash(i * 7 + j, 28) - 0.5) * 0.7;
        g.add(stebl);
      }
    } else {
      const r = 0.3 + hash(i, 29) * 0.6;
      const geo = new THREE.IcosahedronGeometry(r, 0);
      const p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        p.setXYZ(j, p.getX(j) * (0.8 + hash(i * 13 + j, 30) * 0.5),
                    p.getY(j) * (0.4 + hash(i * 13 + j, 31) * 0.4),
                    p.getZ(j) * (0.8 + hash(i * 13 + j, 32) * 0.5));
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, kamen);
      m.position.set(x, r * 0.25, z);
      m.rotation.y = hash(i, 33) * 6.28;
      g.add(m);
    }
  }
  return g;
}

/** Světla. Dotknou se jen prostředí — kresby mají materiál bez nasvícení. */
export function svetla() {
  const g = new THREE.Group();

  const mesic = new THREE.DirectionalLight(0x9fc0e8, 1.6);
  mesic.position.copy(MESIC);
  mesic.castShadow = true;
  mesic.shadow.mapSize.set(2048, 2048);
  // Měsíc je daleko, ale stínová kamera musí obepnout jen hřiště —
  // jinak by se rozlišení stínu rozteklo po celé krajině.
  const k = mesic.shadow.camera;
  k.left = -14; k.right = 14; k.top = 12; k.bottom = -4;
  k.near = 20; k.far = 110;
  mesic.shadow.bias = -0.0012;
  mesic.shadow.normalBias = 0.03;
  g.add(mesic, mesic.target);          // cíl míří do počátku

  // Rozptýlené světlo drží stíny tmavé, ale ne černé — jinak se v popředí
  // slijí do jedné plochy a není v nich vidět tvar.
  g.add(new THREE.HemisphereLight(0x3b5278, 0x151d26, 1.7));
  return g;
}
