// M3 — pět vln. Strom má život, nepřátelé jdou po něm. Duch útočí střemhlav,
// jelen střílí, bažina na okrajích láká a ubírá, jablka na stromě léčí.
import * as THREE from 'three';
import { pripravKusy, kus, oblukSeknuti, svitciStrela, kruhPohledu, zarStromu,
         natocKeKamere } from './stage.js';
import { obloha, teren, les, kameny, popredi, svetla, OBZOR } from './world.js';
import { novaHra, krok, seknuti, dosazitelny, vyskaNepritele,
         NASTAVENI, DRUHY, VLNY, POZICE_JABLEK } from './rules.js';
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
camera.lookAt(0, 2.0, 0);           // sklon dolů, ať je vidět země

// Kamera jemně sleduje hrdinu a lehce se pohupuje. Tohle je to jediné, co
// z hloubky udělá něco, co oko pozná: popředí se posune jinak než les vzadu.
// Statická kamera dělá ze scény obraz, i když 3D opravdu je.
const SLEDOVANI = 0.42;             // o kolik kamera následuje hrdinu
let kameraX = 0;

scene.add(obloha(), teren(), les(), kameny(), popredi(), svetla());

await pripravKusy(['luke', 'kostrc', 'duch', 'jelen', 'poklop', 'duse', 'jablko',
                   'strom', 'nahrobek', 'krkavcice', 'bazina']);

// --- kulisy ---
const zar = zarStromu();
scene.add(zar);

let meshStromu = null;
for (const [jmeno, x, y, z] of [
  ['strom',      0,   -0.12, -1.2],
  ['nahrobek',  -5.0,  0,    -2.6],
  ['krkavcice', -3.2,  4.2,  -7.0],   // vznáší se vzadu a posílá vlny
  // Bažina začíná až za hranicí NASTAVENI.bazinaOd (3,4), aby obrázek
  // nesliboval nebezpečí tam, kde ještě žádné není.
  ['bazina',    -5.4,  0.01,  0.5],
  ['bazina',     5.4,  0.01,  0.5],
]) {
  const m = kus(jmeno);
  m.position.set(x, y, z);
  natocKeKamere(m, camera);
  scene.add(m);
  if (jmeno === 'strom') meshStromu = m;
}
const BARVA_ZIVY = new THREE.Color(0xffffff);
const BARVA_MRTVY = new THREE.Color(0x6a6054);   // vyschlé dřevo
let predchoziZivot = null;
let otresDo = 0;

// --- hrající kusy ---
const oblouk = oblukSeknuti();
const meshHrace = kus('luke');
const kruh = kruhPohledu();
scene.add(oblouk, meshHrace, kruh);

const meshJablek = POZICE_JABLEK.map(([x, y]) => {
  const m = kus('jablko');
  m.position.set(x, y, -1.0);
  scene.add(m);
  return m;
});

const meshNepratel = new Map();     // id → mesh
const meshDusi = new Map();
const meshStrel = new Map();

let stav = novaHra();
const ovl = ovladani([{ vlevo: ['KeyA', 'ArrowLeft'], vpravo: ['KeyD', 'ArrowRight'],
                        utok: ['Space', 'Enter'], skok: ['KeyW', 'ArrowUp'] }]);

const hud = document.getElementById('hud');
const pruhStromu = document.querySelector('#strom .pruh');
const vyplnStromu = document.querySelector('#strom .pruh i');
const suk = document.getElementById('suk');
const okoPrekryv = document.getElementById('oko');
const konecPanel = document.getElementById('konec');
const konecText = document.getElementById('konec-text');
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
  vedKameru(dt, ted / 1000);
  renderer.render(scene, camera);
});

/** Kamera: měkce za hrdinou, s nepatrným pohupováním. */
function vedKameru(dt, t) {
  const cil = stav.hraci[0].x * SLEDOVANI;
  kameraX += (cil - kameraX) * Math.min(1, dt * 2.6);        // dojíždí, netrhá
  camera.position.set(kameraX + Math.sin(t * 0.37) * 0.09,
                      3.4 + Math.sin(t * 0.53) * 0.05,
                      VZDALENOST);
  camera.lookAt(kameraX * 0.55, 2.0, 0);
}

/** Přenese stav pravidel na to, co je vidět. */
function srovnej() {
  const h = stav.hraci[0];
  const lezi = stav.cas < h.leziDo;

  const jde = !lezi && Math.abs(h.x - (meshHrace.userData.predX ?? h.x)) > 0.0005;
  meshHrace.userData.predX = h.x;
  const vypad = lezi ? null : seknuti(h, stav.cas);
  const posun = vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.45 * h.smer;

  const poskok = jde && h.y <= 0 ? Math.abs(Math.sin(stav.cas * 9)) * 0.07 : 0;
  meshHrace.position.set(h.x + posun, h.y + poskok, 0);
  const omamen = stav.cas < h.omamenDo;
  meshHrace.rotation.z = lezi
    ? h.smer * 1.35                                    // sražený leží na zemi
    : omamen ? Math.sin(stav.cas * 13) * 0.12          // omámený se motá
    : (jde ? -h.smer * 0.05 : 0)
      + (vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.18 * -h.smer)
      + (h.y > 0 ? -h.smer * 0.14 : 0);                // ve skoku se nakloní
  // Po zásahu bliká, ať je vidět, že je chvíli nezranitelný.
  meshHrace.visible = lezi || stav.cas >= h.nezranitelnyDo || Math.floor(stav.cas * 12) % 2 === 0;
  natocKeKamere(meshHrace, camera);

  if (vypad === null) {
    oblouk.visible = false;
  } else {
    oblouk.visible = true;
    oblouk.position.set(h.x + h.smer * 0.95, h.y + 1.0, 0.5);
    const r = 1.05 + vypad * 0.4;                      // odpovídá dosahu seknutí
    oblouk.scale.set(h.smer * r, r, 1);
    // Nejvíc je vidět uprostřed švihu, ne na začátku — jinak to zmizí dřív,
    // než si toho hráč všimne.
    oblouk.material.opacity = Math.sin(vypad * Math.PI) * 0.95;
    oblouk.material.transparent = true;
  }

  skupina(stav.neprately, meshNepratel, n => n.druh, (m, n) => {
    const nadZemi = vyskaNepritele(n, stav.cas);
    // Nepřátelé z jedné strany končí skoro na stejném x, takže by se jejich
    // desky praly o to, která je vepředu. Posun do hloubky podle id to rozdělí.
    // Různé hloubky: nepřátelé se tak míjejí před sebou a za sebou, což je
    // další věc, ze které je hloubka poznat. Zároveň se jejich desky neperou
    // o to, která je vepředu.
    m.position.set(n.x, nadZemi + Math.abs(Math.sin(stav.cas * 7 + n.id)) * 0.05,
                   ((n.id * 0.618) % 1 - 0.5) * 0.7);
    m.rotation.z = Math.sin(stav.cas * 7 + n.id) * 0.05;
    // Letec vysoko se nedá seknout — a je to na něm vidět: zprůsvitní domodra.
    const zasazen = stav.cas < n.odhozDo;
    const faze = DRUHY[n.druh].boss ? stav.oko?.faze : null;
    m.material.color.setHex(
      zasazen ? 0xff7a7a
      : faze === 'diva' ? 0xffb0a0            // dívá se: posvítí si na tebe
      : faze === 'varovani' ? 0xffd9cc
      : dosazitelny(n, stav.cas) ? 0xffffff : 0x8aa2d6);
    // Při varování se napřímí a zvětší — to je ten jediný signál před zmrznutím.
    if (DRUHY[n.druh].boss) {
      const nadech = faze === 'varovani'
        ? 1 + 0.12 * (1 - (stav.oko.do - stav.cas) / NASTAVENI.okoVarovani)
        : faze === 'diva' ? 1.12 : 1;
      m.scale.setScalar(nadech);
      m.rotation.z = 0;
    }
  });

  skupina(stav.duse, meshDusi, () => 'duse', (m, d) => {
    const stari = stav.cas - d.vzniklo;
    m.position.set(d.x, 0.7 + Math.sin(stav.cas * 2 + d.id) * 0.12 + stari * 0.04, 0.4);
    m.material.opacity = Math.min(1, (NASTAVENI.zivotDuse - stari) / 1.5);
  });

  skupina(stav.strely, meshStrel, () => '@strela', (m, s) => {
    m.position.set(s.x, s.vyska, 0.3);
    m.rotation.z = Math.sin(stav.cas * 30 + s.id) * 0.1;
  });

  srovnejStrom();

  // kruh na zemi pod Poklopem
  const boss = stav.neprately.find(n => DRUHY[n.druh].boss);
  const faze = boss ? stav.oko?.faze : null;
  kruh.visible = faze === 'varovani' || faze === 'diva';
  if (kruh.visible) {
    kruh.position.set(boss.x, 0.03, 0);
    const postup = faze === 'varovani'
      ? 1 - (stav.oko.do - stav.cas) / NASTAVENI.okoVarovani : 1;
    kruh.scale.setScalar(0.6 + postup * 2.4);
    kruh.material.opacity = faze === 'diva' ? 0.9 : 0.35 + postup * 0.5;
  }
  okoPrekryv.className = faze === 'diva' ? 'diva' : faze === 'varovani' ? 'varovani' : '';

  meshJablek.forEach((m, i) => {
    const j = stav.jablka.find(j => j.misto === i);
    m.visible = !!j && stav.cas >= j.zraleOd;
  });

  srovnejHud(h);
}

/**
 * Strom není jen číslo v ukazateli. Jak mu ubývá života, vybledne do suchého
 * dřeva, svěsí se, mýtina kolem něj tmavne — a při každém kousnutí sebou trhne.
 */
function srovnejStrom() {
  const podil = Math.max(0, stav.zivotStromu) / NASTAVENI.zivotStromu;

  if (predchoziZivot !== null && stav.zivotStromu < predchoziZivot) otresDo = stav.cas + 0.3;
  predchoziZivot = stav.zivotStromu;

  meshStromu.material.color.copy(BARVA_MRTVY).lerp(BARVA_ZIVY, podil);
  meshStromu.scale.set(1, 0.92 + podil * 0.08, 1);      // svěsí se

  const otres = stav.cas < otresDo ? (otresDo - stav.cas) / 0.3 : 0;
  meshStromu.rotation.z = (1 - podil) * -0.035             // pomalu se naklání
    + Math.sin(stav.cas * 58) * 0.045 * otres;            // trhnutí po kousnutí
  meshStromu.position.x = Math.sin(stav.cas * 71) * 0.06 * otres;

  zar.material.opacity = 0.1 + podil * 0.55;
  zar.scale.setScalar(0.72 + podil * 0.28);
}

/** Udrží mesh pro každý prvek stavu: co přibylo, přidá; co zmizelo, odstraní. */
function skupina(prvky, mapa, druh, uprav) {
  const zive = new Set();
  for (const p of prvky) {
    zive.add(p.id);
    let m = mapa.get(p.id);
    if (!m) {
      const jmeno = druh(p);
      m = jmeno === '@strela' ? svitciStrela() : kus(jmeno);
      mapa.set(p.id, m);
      scene.add(m);
    }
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
  const srdce = '♥'.repeat(plna) + '♡'.repeat(Math.max(0, NASTAVENI.srdceNaStart - plna));
  const vlna = stav.vlna < 0 ? '' : `vlna ${stav.vlna + 1}/${VLNY.length}`;
  if (hud.dataset.klic !== srdce + vlna) {
    hud.dataset.klic = srdce + vlna;
    hud.innerHTML = `<span class="srdce">${srdce}</span><span class="duse"></span><span class="vlna">${vlna}</span>`;
  }
  hud.querySelector('.duse').textContent = `duše ${stav.skore}`;

  const podil = Math.max(0, stav.zivotStromu) / NASTAVENI.zivotStromu;
  vyplnStromu.style.width = `${podil * 100}%`;
  pruhStromu.classList.toggle('malo', podil <= 0.34);

  const text = stav.hlaska?.text ?? '';
  if (suk.textContent !== text) suk.textContent = text;
  suk.classList.toggle('videt', !!text);

  const skonceno = stav.konec || stav.vyhra;
  if (skonceno && skonceniV === null) skonceniV = stav.cas;
  konecPanel.hidden = !skonceno;
  if (skonceno) konecText.textContent = stav.vyhra ? 'Ubránil jsi strom života!' : 'Strom padl…';
}

// Mezerník se při hře mačká pořád. Bez téhle pauzy by poslední stisk
// přeskočil obrazovku konce dřív, než si ji hráč přečte.
let skonceniV = null;
const PAUZA_PO_KONCI = 1.2;

function znovu() {
  for (const mapa of [meshNepratel, meshDusi, meshStrel]) {
    for (const [, m] of mapa) { scene.remove(m); m.material.dispose(); }
    mapa.clear();
  }
  stav = novaHra();
  predchoziZivot = null;
  otresDo = 0;
  skonceniV = null;
  minuly = performance.now();
}
document.getElementById('znovu').addEventListener('click', znovu);
addEventListener('keydown', e => {
  if (!(stav.konec || stav.vyhra)) return;
  if (skonceniV === null || stav.cas - skonceniV < PAUZA_PO_KONCI) return;
  if (e.code === 'Space' || e.code === 'Enter') znovu();
});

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
