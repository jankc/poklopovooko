// M3 — pět vln. Strom má život, nepřátelé jdou po něm. Duch útočí střemhlav,
// jelen střílí, bažina na okrajích láká a ubírá, jablka na stromě léčí.
import * as THREE from 'three';
import { pripravKusy, kus, oblukSeknuti, svitciStrela, leticiSekera, kruhPohledu,
         zarStromu, natocKeKamere } from './stage.js';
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

await pripravKusy(['luke', 'anabeth', 'kostrc', 'duch', 'jelen', 'poklop', 'duse',
                   'jablko', 'strom', 'nahrobek', 'krkavcice', 'bazina']);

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
const kruh = kruhPohledu();
scene.add(kruh);

// Slot 0 kryje levou stranu a je vždycky člověk, slot 1 pravou. Nevybraná
// postava se tím pádem do hry dostane vždycky — buď jako druhý hráč, nebo
// jako parťák, kterého vede hra sama.
const SESTAVY = {
  luke:    [{ postava: 'luke' },    { postava: 'anabeth', npc: true }],
  anabeth: [{ postava: 'anabeth' }, { postava: 'luke',    npc: true }],
  oba:     [{ postava: 'luke' },    { postava: 'anabeth' }],
};
const JMENA = { luke: 'Luke', anabeth: 'Anabeth' };
let vybranaSestava = 'luke';     // ať „Hrát znovu“ nevrací k výběru

let hrdinove = [];          // { mesh, oblouk, z } v pořadí stav.hraci

function postavHrdiny() {
  for (const h of hrdinove) {
    scene.remove(h.mesh, h.oblouk);
    h.mesh.material.dispose();
    h.oblouk.material.dispose();
  }
  hrdinove = stav.hraci.map((h, i) => {
    const mesh = kus(h.postava);
    const oblouk = oblukSeknuti();
    scene.add(mesh, oblouk);
    // Každý ve své hloubce, ať se jejich desky neperou, když se minou.
    return { mesh, oblouk, z: i === 0 ? -0.15 : 0.15 };
  });
}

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
const ovl = ovladani();          // obě sady kláves čte vždycky

/**
 * Když hraje jeden člověk, poslouchají ho obě sady — dítě u klávesnice sáhne
 * po šipkách i po WASD a nemá se dohadovat s hrou, která je ta správná.
 */
function vstupy() {
  const zaznamy = ovl.precti();
  if (stav.hraci.filter(h => !h.npc).length >= 2) return zaznamy;
  const [a, b] = zaznamy;
  return [{ smer: a.smer || b.smer, utok: a.utok || b.utok, skok: a.skok || b.skok }];
}

const hud = document.getElementById('hud');
const hud2 = document.getElementById('hud2');
const vyber = document.getElementById('vyber');
const pruhStromu = document.querySelector('#strom .pruh');
const vyplnStromu = document.querySelector('#strom .pruh i');
const suk = document.getElementById('suk');
const okoPrekryv = document.getElementById('oko');
const konecPanel = document.getElementById('konec');
const konecText = document.getElementById('konec-text');
const nacitani = document.getElementById('nacitani');
nacitani.classList.add('pryc');
nacitani.addEventListener('transitionend', () => nacitani.remove(), { once: true });

// --- výběr postav ---
// Hra se do výběru smí vrátit bez načtení stránky, aby šlo rychle vyzkoušet
// druhou postavu — načítání textur trvá a dítě by u něj čekalo zbytečně.
function naVyber() {
  bezi = false;
  konecPanel.hidden = true;
  vyber.hidden = false;
  document.body.classList.remove('hraje');
  vyber.querySelector('button')?.focus();
}

function zacni(klic) {
  vybranaSestava = klic;
  uklidMeshe();
  stav = novaHra(SESTAVY[klic]);
  postavHrdiny();
  predchoziZivot = null;
  otresDo = 0;
  skonceniV = null;
  vyber.hidden = true;
  document.body.classList.add('hraje');
  bezi = true;
  minuly = performance.now();
}

for (const b of vyber.querySelectorAll('button[data-sestava]')) {
  b.addEventListener('click', e => {
    // Bez tohohle by tlačítko zůstalo zaostřené a první mezerník ve hře
    // by ho zmáčkl znovu — mezerník je přitom útok.
    e.currentTarget.blur();
    zacni(e.currentTarget.dataset.sestava);
  });
}

// --- herní smyčka ---
let pauza = false;
let bezi = false;
let minuly = performance.now();

renderer.setAnimationLoop(ted => {
  // Strop na dt: po návratu ze zavřené záložky by jeden obří krok
  // prohnal celou hru naráz a hrdina by okamžitě umřel.
  const dt = Math.min(0.05, (ted - minuly) / 1000);
  minuly = ted;
  if (bezi && !pauza) krok(stav, dt, vstupy());
  srovnej();
  vedKameru(dt, ted / 1000);
  renderer.render(scene, camera);
});

// Na výšku je vidět sotva třetina arény, takže se na tu dobu hra zastaví —
// jinak by dítě po otočení tabletu našlo spadlý strom. Výzva k otočení je
// v index.html, tohle je jen ta pauza.
const naVysku = matchMedia('(pointer: coarse) and (orientation: portrait)');
function hlidejOtoceni() {
  pauza = naVysku.matches;
  if (!pauza) minuly = performance.now();
}
naVysku.addEventListener('change', hlidejOtoceni);
hlidejOtoceni();

// Pojistka: kdyby se stránku přesto povedlo zvětšit, byla by hra u konce —
// přes celou obrazovku se nedá rolovat a zpátky se nikdo netrefí. Tohle to
// aspoň řekne nahlas a poradí. Když se nápis ukáže, znamená to, že zábrany
// proti přibližování v input.js na tomhle prohlížeči nestačily.
const vyhled = globalThis.visualViewport;
if (vyhled) {
  const napisZoom = document.getElementById('zoom');
  const hlidejZoom = () => napisZoom.classList.toggle('videt', vyhled.scale > 1.02);
  vyhled.addEventListener('resize', hlidejZoom);
  hlidejZoom();
}

naVyber();

/** Kamera: měkce za hrdinou, s nepatrným pohupováním. */
function vedKameru(dt, t) {
  // Kamera drží střed mezi hráči, ne jednoho z nich — jinak by druhý hráč
  // jezdil k okraji obrazovky podle toho, kam běží ten první.
  const lide = stav.hraci.filter(h => !h.npc);
  const stred = lide.reduce((a, h) => a + h.x, 0) / (lide.length || 1);
  const cil = stred * SLEDOVANI;
  kameraX += (cil - kameraX) * Math.min(1, dt * 2.6);        // dojíždí, netrhá
  camera.position.set(kameraX + Math.sin(t * 0.37) * 0.09,
                      3.4 + Math.sin(t * 0.53) * 0.05,
                      VZDALENOST);
  camera.lookAt(kameraX * 0.55, 2.0, 0);
}

/** Přenese stav pravidel na to, co je vidět. */
function srovnej() {
  stav.hraci.forEach((h, i) => hrdinove[i] && srovnejHrdinu(h, hrdinove[i]));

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

  skupina(stav.strely, meshStrel, s => s.komu === 'nepritel' ? '@sekera' : '@strela', (m, s) => {
    m.position.set(s.x, s.vyska, 0.3);
    // Sekera se za letu točí, jelenova střela se jen chvěje.
    m.rotation.z = s.komu === 'nepritel'
      ? -s.smer * stav.cas * 14
      : Math.sin(stav.cas * 30 + s.id) * 0.1;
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

  srovnejHud();
}

/** Jeden hrdina: chůze, výpad, skok, sražení. Platí pro hráče i pro parťáka. */
function srovnejHrdinu(h, { mesh, oblouk, z }) {
  const lezi = stav.cas < h.leziDo;

  const jde = !lezi && Math.abs(h.x - (mesh.userData.predX ?? h.x)) > 0.0005;
  mesh.userData.predX = h.x;
  const vypad = lezi ? null : seknuti(h, stav.cas);
  const posun = vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.45 * h.smer;

  const poskok = jde && h.y <= 0 ? Math.abs(Math.sin(stav.cas * 9)) * 0.07 : 0;
  mesh.position.set(h.x + posun, h.y + poskok, z);
  const omamen = stav.cas < h.omamenDo;
  mesh.rotation.z = lezi
    ? h.smer * 1.35                                    // sražený leží na zemi
    : omamen ? Math.sin(stav.cas * 13) * 0.12          // omámený se motá
    : (jde ? -h.smer * 0.05 : 0)
      + (vypad === null ? 0 : Math.sin(vypad * Math.PI) * 0.18 * -h.smer)
      + (h.y > 0 ? -h.smer * 0.14 : 0);                // ve skoku se nakloní
  // Po zásahu bliká, ať je vidět, že je chvíli nezranitelný.
  mesh.visible = lezi || stav.cas >= h.nezranitelnyDo || Math.floor(stav.cas * 12) % 2 === 0;
  natocKeKamere(mesh, camera);

  // Anabeth jako parťák sekeru hází — oblouk seknutí by u ní lhal.
  if (vypad === null || (h.npc && h.postava === 'anabeth')) {
    oblouk.visible = false;
    return;
  }
  oblouk.visible = true;
  oblouk.position.set(h.x + h.smer * 0.95, h.y + 1.0, z + 0.5);
  const r = 1.05 + vypad * 0.4;                        // odpovídá dosahu seknutí
  oblouk.scale.set(h.smer * r, r, 1);
  // Nejvíc je vidět uprostřed švihu, ne na začátku — jinak to zmizí dřív,
  // než si toho hráč všimne.
  oblouk.material.opacity = Math.sin(vypad * Math.PI) * 0.95;
  oblouk.material.transparent = true;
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
      m = jmeno === '@strela' ? svitciStrela()
        : jmeno === '@sekera' ? leticiSekera()
        : kus(jmeno);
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

// ♥ a ♡ místo ❤ — to se v prohlížeči kreslí jako emoji a je bílé.
function srdceText(h) {
  const plna = Math.max(0, h.srdce);
  return '♥'.repeat(plna) + '♡'.repeat(Math.max(0, NASTAVENI.srdceNaStart - plna));
}

function srovnejHud() {
  const lide = stav.hraci.filter(h => !h.npc);
  const h = lide[0];
  if (!h) return;

  const srdce = srdceText(h);
  const vlna = stav.vlna < 0 ? '' : `vlna ${stav.vlna + 1}/${VLNY.length}`;
  const klic = h.postava + srdce + vlna;
  if (hud.dataset.klic !== klic) {
    hud.dataset.klic = klic;
    hud.innerHTML = `<span><span class="kdo">${JMENA[h.postava]}</span>` +
      `<span class="srdce">${srdce}</span></span>` +
      `<span class="duse"></span><span class="vlna">${vlna}</span>`;
  }
  hud.querySelector('.duse').textContent = `duše ${stav.skore}`;

  // Druhý rámeček patří druhému hráči, a když hraje jeden, parťákovi. I u něj
  // je potřeba vidět, že je dole — tu stranu pak nikdo nedrží.
  const druhy = lide[1] ?? stav.hraci.find(x => x.npc);
  hud2.hidden = !druhy;
  if (druhy) {
    const popis = JMENA[druhy.postava] + (druhy.npc ? ' · parťák' : '');
    const klic2 = popis + srdceText(druhy);
    if (hud2.dataset.klic !== klic2) {
      hud2.dataset.klic = klic2;
      hud2.innerHTML = `<span class="kdo">${popis}</span>` +
        `<span class="srdce">${srdceText(druhy)}</span>`;
    }
  }

  const podil = Math.max(0, stav.zivotStromu) / NASTAVENI.zivotStromu;
  vyplnStromu.style.width = `${podil * 100}%`;
  pruhStromu.classList.toggle('malo', podil <= 0.34);

  const text = stav.hlaska?.text ?? '';
  if (suk.textContent !== text) suk.textContent = text;
  suk.classList.toggle('videt', !!text);

  const skonceno = stav.konec || stav.vyhra;
  // Skutečný čas, ne herní: krok() se po konci hry hned vrací, takže stav.cas
  // stojí. Prodleva níž se podle něj nikdy nedopočítala a mezerník na konci
  // hry tím pádem nefungoval vůbec, i když to obrazovka slibovala.
  if (skonceno && skonceniV === null) skonceniV = performance.now();
  // `bezi` je tu proto, že po návratu na výběr zůstává stav dohrané hry —
  // bez něj by se obrazovka konce hned vrátila zpátky pod výběr.
  konecPanel.hidden = !bezi || !skonceno;
  if (skonceno) konecText.textContent = stav.vyhra ? 'Ubránil jsi strom života!' : 'Strom padl…';
}

// Mezerník se při hře mačká pořád. Bez téhle pauzy by poslední stisk
// přeskočil obrazovku konce dřív, než si ji hráč přečte.
let skonceniV = null;              // performance.now() v okamžiku konce
const PAUZA_PO_KONCI = 1200;       // ms

function uklidMeshe() {
  for (const mapa of [meshNepratel, meshDusi, meshStrel]) {
    for (const [, m] of mapa) { scene.remove(m); m.material.dispose(); }
    mapa.clear();
  }
}

/** Znovu s toutéž sestavou. Kdo chce jinou, jde přes „Jiné postavy“. */
function znovu() { zacni(vybranaSestava); }

document.getElementById('znovu').addEventListener('click', e => { e.currentTarget.blur(); znovu(); });
document.getElementById('jine').addEventListener('click', e => { e.currentTarget.blur(); naVyber(); });
addEventListener('keydown', e => {
  // Na obrazovce výběru mezerník nic nespouští — jinak by se hra rozjela
  // dřív, než si dítě stihne vybrat postavu.
  if (!bezi) return;
  if (!(stav.konec || stav.vyhra)) return;
  if (skonceniV === null || performance.now() - skonceniV < PAUZA_PO_KONCI) return;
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
  zacni,                 // 'luke' | 'anabeth' | 'oba' — přeskočí výběr
  naVyber,
  // Co zrovna hlásí ovládání. Na dotyk se jinak nedá podívat jinak než přes
  // snímky, a ty se v cizím prohlížeči dají uspat.
  vstupy,
};
