// Výstřižky z dětských kreseb → ploché desky stojící ve 3D scéně.
import * as THREE from 'three';

// vyska  = jak je kus vysoký ve světě (metry; dospělý ~1,8)
// lezi   = leží naplocho na zemi místo aby stál
// mekky  = má měkké okraje (svit) → kreslí se průhledností, ne ostrým ořezem
// polomer = poloměr pro srážky ve vodorovné rovině
export const KUSY = {
  strom:          { file: 'strom.png',          vyska: 5.2, polomer: 1.0 },
  luke:           { file: 'luke.png',           vyska: 1.8, polomer: 0.4 },
  anabeth:        { file: 'anabeth.png',        vyska: 1.6, polomer: 0.4 },
  krkavcice:      { file: 'krkavcice.png',      vyska: 1.9, polomer: 0.5 },
  poklop:         { file: 'poklop.png',         vyska: 3.6, polomer: 1.1 },
  kostrc:         { file: 'kostrc.png',         vyska: 1.7, polomer: 0.4 },
  duch:           { file: 'duch.png',           vyska: 1.4, polomer: 0.4 },
  jelen:          { file: 'jelen.png',          vyska: 1.5, polomer: 0.5 },
  bazina:         { file: 'bazina.png',         vyska: 2.4, polomer: 0,   lezi: true },
  nahrobek:       { file: 'duch-nahrobek.png',  vyska: 1.6, polomer: 0.5 },
  jablko:         { file: 'jablko.png',         vyska: 0.38, polomer: 0.2 },
  duse:           { file: 'duse.png',           vyska: 0.6, polomer: 0.25, mekky: true },
};

const loader = new THREE.TextureLoader();
const pripravene = new Map();      // jméno → { geo, tex, def }

/**
 * Načte textury dopředu. Textura a tvar se pak sdílejí mezi všemi kopiemi
 * téhož kusu — načítat obrázek znovu při každém příchodu nepřítele by hru
 * uprostřed boje zadrhlo.
 */
export async function pripravKusy(jmena = Object.keys(KUSY)) {
  await Promise.all(jmena.map(async jmeno => {
    if (pripravene.has(jmeno)) return;
    const def = KUSY[jmeno];
    if (!def) throw new Error(`neznámý kus: ${jmeno}`);

    const tex = await loader.loadAsync(`./assets/${def.file}`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const v = def.vyska, s = v * (tex.image.width / tex.image.height);
    const geo = new THREE.PlaneGeometry(s, v);
    // počátek na patě, aby se kus dal položit na zem jedním y = 0
    if (!def.lezi) geo.translate(0, v / 2, 0);

    pripravene.set(jmeno, { geo, tex, def, sirka: s });
  }));
}

/**
 * Nová kopie připraveného kusu. Materiál je vlastní pro každou kopii —
 * kdyby se sdílel, červené bliknutí po zásahu by zbarvilo všechny Kostrče naráz.
 */
export function kus(jmeno) {
  const p = pripravene.get(jmeno);
  if (!p) throw new Error(`kus '${jmeno}' není připravený — zavolej pripravKusy()`);
  const { geo, tex, def } = p;

  // Bez světla: světlo by dětským kresbám měnilo barvy.
  // Ostrý ořez (alphaTest) místo míchání — míchané plochy se v 3D špatně řadí.
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    ...(def.mekky
      ? { transparent: true, depthWrite: false }
      : { alphaTest: 0.5 }),
  });

  const mesh = new THREE.Mesh(geo, mat);
  // Kresba vrhá stín svého skutečného tvaru — proto postavy nevisí ve vzduchu.
  // Měkké okraje (svit) ani ležící kusy stín nevrhají, dělalo by to skvrny.
  mesh.castShadow = !def.mekky && !def.lezi;
  if (def.lezi) mesh.rotation.x = -Math.PI / 2;
  mesh.userData = { kus: jmeno, stoji: !def.lezi, sirka: p.sirka, vyska: def.vyska };
  return mesh;
}

/** Oblouk seknutí. Kresba na něj zatím není, tak se kreslí kódem. */
export function oblukSeknuti() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  // Namodralý, ne bílý: kresby jsou samý bílý papír a bílý oblouk by se v nich
  // ztratil. Tři tahy od širokého tmavšího po úzký světlý dělají záři.
  for (const [polomer, sirka, barva, pruhlednost] of [
    [92, 34, '#2e6ea8', 0.55],
    [94, 18, '#7fc8ff', 0.85],
    [96,  7, '#f2fbff', 1.00],
  ]) {
    g.beginPath();
    g.lineWidth = sirka;
    g.strokeStyle = barva;
    g.globalAlpha = pruhlednost;
    g.arc(26, 128, polomer, -0.95, 0.95);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.8),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.renderOrder = 10;
  mesh.visible = false;
  return mesh;
}

/** Svítící bod — střela z jelenových očí. Kresba na ni není. */
export function svitciStrela() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  r.addColorStop(0.00, '#fff3f0');
  r.addColorStop(0.35, '#ff6a4d');
  r.addColorStop(1.00, '#ff3b1a00');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.32),
    new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}

/**
 * Sekera, kterou hází Anabeth jako parťák. Kresba na ni není — na obrázku má
 * sekeru zkříženou za tělem a vystřihnout ji nejde, zůstaly by v ní díry.
 * Kreslí se proto linerem jako ostatní kresby, ne září jako jelenova střela:
 * je to věc, ne kouzlo.
 */
// Textura se kreslí jednou za hru, ne při každém hodu: skupina() uklízí jen
// materiál, takže by plátna přibývala celou partii.
let texSekery = null;

export function leticiSekera() {
  if (texSekery) {
    return new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({ map: texSekery, transparent: true, depthWrite: false }));
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round';

  g.beginPath();                            // topůrko
  g.moveTo(34, 104); g.lineTo(78, 36);
  g.lineWidth = 18; g.strokeStyle = '#141414'; g.stroke();
  g.lineWidth = 11; g.strokeStyle = '#c08a52'; g.stroke();

  g.beginPath();                            // břit
  g.moveTo(64, 42); g.lineTo(104, 16); g.lineTo(114, 56); g.lineTo(76, 62);
  g.closePath();
  g.fillStyle = '#eef4fa';
  g.lineWidth = 9; g.strokeStyle = '#141414';
  g.fill(); g.stroke();

  texSekery = new THREE.CanvasTexture(c);
  texSekery.colorSpace = THREE.SRGBColorSpace;
  // Skoro polovina výšky hrdiny. Menší sekera se na tmavém pozadí ztratí
  // a parťák pak vypadá, že nic nedělá — což je přesně to, co má být vidět.
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({ map: texSekery, transparent: true, depthWrite: false }));
}

/** Záře na zemi kolem stromu. Jak strom slábne, mýtina tmavne. */
export function zarStromu() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0.00, '#bfe9c8');
  r.addColorStop(0.35, '#4f8f72');
  r.addColorStop(1.00, '#16302a00');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 7.5),
    new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  return mesh;
}

/** Kruh na zemi pod Poklopem — roste během varování, než se podívá. */
export function kruhPohledu() {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.8, 56),
    new THREE.MeshBasicMaterial({
      color: 0xff6a4d, transparent: true, opacity: 0.8,
      side: THREE.DoubleSide, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  mesh.visible = false;
  return mesh;
}

/** Otočí stojící kus čelem ke kameře — jen kolem svislé osy, takže pořád stojí. */
export function natocKeKamere(mesh, kamera) {
  if (!mesh.userData.stoji) return;
  mesh.rotation.y = Math.atan2(
    kamera.position.x - mesh.position.x,
    kamera.position.z - mesh.position.z);
}
