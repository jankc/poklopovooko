// M2 — výřez hry. Hrdina chodí, Kostrč jde po něm, výpad a seknutí,
// padá duše, tři srdce, konec a restart.
import * as THREE from 'three';
import { pripravKusy, kus, oblukSeknuti, natocKeKamere } from './stage.js';
import { obloha, teren, les, kameny, svetla, OBZOR } from './world.js';
import { novaHra, krok, seknuti, NASTAVENI } from './rules.js';
import { ovladani } from './input.js';

// Záběr kamery se počítá z toho, jak velký má být hrdina na obrazovce,
// ne naopak. Jinak by stačilo hrábnout do fov a postavy by se potichu zmenšily.
const VYSKA_HRDINY = 1.8;            // metry, shodné s tabulkou v stage.js
const PODIL_HRDINY = 0.25;           // podíl výšky obrazovky; zhruba čtvrtina
const VZDALENOST = 7.6;              // kamera od herní dráhy

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // SoftPCF ve verzi 187 už není
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(OBZOR);
// Kamera stojí 7,6 od dráhy, takže mlha musí začít až za ní — jinak ztmavne
// celá scéna. Barva mlhy je barva obzoru, aby vzdálený les splynul s oblohou.
scene.fog = new THREE.Fog(OBZOR, 20, 80);

const viditelnaVyska = VYSKA_HRDINY / PODIL_HRDINY;
const fov = 2 * Math.atan(viditelnaVyska / 2 / VZDALENOST) * 180 / Math.PI;
const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
camera.position.set(0, 3.4, VZDALENOST);
camera.lookAt(0.3, 2.0, 0);         // sklon dolů, ať je vidět země

scene.add(obloha(), teren(), les(), kameny(), svetla());

await pripravKusy(['luke', 'kostrc', 'duse', 'strom', 'nahrobek', 'krkavcice', 'jablko']);

// --- kulisy: nehrají, jen stojí ---
for (const [jmeno, x, y, z] of [
  ['strom',      0.3, -0.12, -1.2],
  ['nahrobek',  -4.8,  0,    -2.5],
  ['krkavcice', -3.2,  4.0,  -7.0],
  ['jablko',    -0.3,  3.4,  -1.0],
  ['jablko',     1.2,  3.0,  -1.0],
]) {
  const m = kus(jmeno);
  m.position.set(x, y, z);
  natocKeKamere(m, camera);
  scene.add(m);
}

// --- hrající kusy ---
const oblouk = oblukSeknuti();
scene.add(oblouk);

const meshHrace = kus('luke');
scene.add(meshHrace);

const meshNepratel = new Map();     // id → mesh
const meshDusi = new Map();

let stav = novaHra();
const ovl = ovladani([{ vlevo: ['KeyA', 'ArrowLeft'], vpravo: ['KeyD', 'ArrowRight'], utok: ['Space', 'Enter'] }]);

const hud = document.getElementById('hud');
const konecPanel = document.getElementById('konec');
const nacitani = document.getElementById('nacitani');
nacitani.classList.add('pryc');
nacitani.addEventListener('transitionend', () => nacitani.remove(), { once: true });

// --- herní smyčka ---
let pauza = false;
let minuly = performance.now();

renderer.setAnimationLoop(ted => {
  // Strop na dt: po návratu ze zavřené záložky by jeden obří krok
  // prohnal celou hru naráz a hrdina by okamžitě umřel.
  const dt = Math.min(0.05, (ted - minuly) / 1000);
  minuly = ted;
  if (!pauza) krok(stav, dt, ovl.precti());
  srovnej();
  renderer.render(scene, camera);
});

/** Přenese stav pravidel na to, co je vidět. */
function srovnej() {
  const h = stav.hraci[0];

  // hrdina: chůze s poskokem a nakloněním do směru
  const jde = Math.abs(h.x - (meshHrace.userData.predX ?? h.x)) > 0.0005;
  meshHrace.userData.predX = h.x;
  const vypad = seknuti(h, stav.cas);
  const posun = vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.45 * h.smer;

  meshHrace.position.set(h.x + posun, jde ? Math.abs(Math.sin(stav.cas * 9)) * 0.07 : 0, 0);
  meshHrace.rotation.z = (jde ? -h.smer * 0.05 : 0) + (vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.18 * -h.smer);
  // Po zásahu bliká, ať je vidět, že je chvíli nezranitelný.
  meshHrace.visible = stav.cas >= h.nezranitelnyDo || Math.floor(stav.cas * 12) % 2 === 0;
  natocKeKamere(meshHrace, camera);

  // oblouk seknutí
  if (vypad === null) {
    oblouk.visible = false;
  } else {
    oblouk.visible = true;
    oblouk.position.set(h.x + h.smer * 0.8, 1.0, 0.5);
    const r = 0.85 + vypad * 0.35;
    oblouk.scale.set(h.smer * r, r, 1);
    // Nejvíc je vidět uprostřed švihu, ne na začátku — jinak to zmizí dřív,
    // než si toho hráč všimne.
    oblouk.material.opacity = Math.sin(vypad * Math.PI) * 0.95;
    oblouk.material.transparent = true;
  }

  srovnejSkupinu(stav.neprately, meshNepratel, 'kostrc', (m, n) => {
    // Nepřátelé z jedné strany končí skoro na stejném x, takže by se jejich
    // desky praly o to, která je vepředu. Posun do hloubky podle id to rozdělí.
    m.position.set(n.x, Math.abs(Math.sin(stav.cas * 7 + n.id)) * 0.05, (n.id % 7) * 0.014);
    m.rotation.z = Math.sin(stav.cas * 7 + n.id) * 0.05;
    m.material.color.setHex(stav.cas < n.odhozDo ? 0xff7a7a : 0xffffff);
  });

  srovnejSkupinu(stav.duse, meshDusi, 'duse', (m, d) => {
    const stari = stav.cas - d.vzniklo;
    m.position.set(d.x, 0.7 + Math.sin(stav.cas * 2 + d.id) * 0.12 + stari * 0.04, 0.4);
    const mizi = Math.min(1, (NASTAVENI.zivotDuse - stari) / 1.5);
    m.material.opacity = mizi;
  });

  srovnejHud(h);
}

/** Udrží mesh pro každý prvek stavu: co přibylo, přidá; co zmizelo, odstraní. */
function srovnejSkupinu(prvky, mapa, jmeno, uprav) {
  const zive = new Set();
  for (const p of prvky) {
    zive.add(p.id);
    let m = mapa.get(p.id);
    if (!m) { m = kus(jmeno); mapa.set(p.id, m); scene.add(m); }
    uprav(m, p);
    natocKeKamere(m, camera);
  }
  for (const [id, m] of mapa) {
    if (zive.has(id)) continue;
    scene.remove(m);
    m.material.dispose();
    mapa.delete(id);
  }
}

function srovnejHud(h) {
  // ♥ a ♡ místo ❤ — to se v prohlížeči kreslí jako emoji a je bílé.
  const plna = Math.max(0, h.srdce);
  const text = '♥'.repeat(plna) + '♡'.repeat(Math.max(0, NASTAVENI.srdceNaStart - plna));
  if (hud.dataset.srdce !== text) {
    hud.dataset.srdce = text;
    hud.innerHTML = `<span class="srdce">${text}</span><span class="duse">duše ${stav.skore}</span>`;
  } else {
    hud.querySelector('.duse').textContent = `duše ${stav.skore}`;
  }
  konecPanel.hidden = !stav.konec;
}

function znovu() {
  for (const mapa of [meshNepratel, meshDusi]) {
    for (const [, m] of mapa) { scene.remove(m); m.material.dispose(); }
    mapa.clear();
  }
  stav = novaHra();
  minuly = performance.now();
}
document.getElementById('znovu').addEventListener('click', znovu);
addEventListener('keydown', e => { if (stav.konec && (e.code === 'Space' || e.code === 'Enter')) znovu(); });

function velikost() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', velikost);
velikost();

// Ladění: hru jde zastavit a posouvat po pevných snímcích s daným vstupem,
// aby se dal zachytit a prohlédnout konkrétní okamžik.
globalThis.ladeni = {
  stav: () => stav,
  pauza() { pauza = true; },
  beh() { pauza = false; minuly = performance.now(); },
  krokem(n = 1, vstup = { smer: 0, utok: false }) {
    pauza = true;
    for (let i = 0; i < n; i++) krok(stav, 1 / 60, [vstup]);
    srovnej();
  },
  znovu,
};
