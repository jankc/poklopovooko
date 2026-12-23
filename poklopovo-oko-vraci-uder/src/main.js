import { vytvorHru, LADENI } from './hra.js';
import { RYCHLOST, VYSKA_OBRA, MECH } from './obr.js';
import { vytvorPohled } from './pohled.js';
import { CASTI } from './finale.js';
import { vytvorOvladani, osmSmeru } from './ovladani.js';
import { Vector3 } from '../vendor/three.core.js';

const $ = id => document.getElementById(id);
const hra = vytvorHru();
const pohled = vytvorPohled($('platno'), hra);

// --- vstup -------------------------------------------------------------------
const precti = vytvorOvladani($('platno'));
let bezi = false;
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) ztlumit(); });

// Dokud hráč drží stejný směr, zůstává směr stejný i ve světě, i když se kamera
// zrovna otáčí. Jinak by ho zatáčka kamery svedla z paže dolů. Páčka se v ruce
// pořád trochu chvěje, takže stejný směr je všechno do 30°.
const dopredu = new Vector3(), minule = { x: 0, y: 0 };
function vstup() {
  const v = precti();
  if (v.x * minule.x + v.y * minule.y < 0.87) { pohled.dopredu(dopredu); minule.x = v.x; minule.y = v.y; }
  return { ...v, ...(hra.h.stav === 'leze' && osmSmeru(v)), dopredu };
}

// --- zvuk --------------------------------------------------------------------
let zvuk = null, hlasitost = null, ticho = false;
function zapniZvuk() {
  if (zvuk) return zvuk.resume();
  zvuk = new AudioContext();
  zvuk.resume(); // Safari ho umí vytvořit uspaný
  hlasitost = zvuk.createGain();
  hlasitost.gain.value = ticho ? 0 : 0.5;
  hlasitost.connect(zvuk.destination);
}
// iPad zvuk po návratu z jiné aplikace uspí a ovladač ho sám probudit nesmí, dotyk a klávesa ano.
for (const typ of ['pointerup', 'keydown']) addEventListener(typ, () => { if ($('pauza').hidden) zvuk?.resume(); });
function ztlumit() { ticho = !ticho; if (hlasitost) hlasitost.gain.value = ticho ? 0 : 0.5; }
function ton(od, po, doba, sila, tvar = 'sine') {
  if (zvuk?.state !== 'running') return; // tóny z uspaného zvuku by se po probuzení ozvaly všechny naráz
  const o = zvuk.createOscillator(), g = zvuk.createGain(), t = zvuk.currentTime;
  o.type = tvar;
  o.frequency.setValueAtTime(od, t);
  o.frequency.exponentialRampToValueAtTime(po, t + doba);
  g.gain.setValueAtTime(sila, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + doba);
  o.connect(g).connect(hlasitost);
  o.start(t); o.stop(t + doba);
}
/** Melodie: [za kolik ms, výška]. */
const noty = (n, doba, sila, tvar) => n.forEach(([t, f]) => setTimeout(() => ton(f, f, doba, sila, tvar), t));
const ZVUKY = {
  dupP: () => { ton(85, 28, 0.9, 1); ton(140, 40, 0.25, 0.4, 'triangle'); },
  skok: () => ton(260, 480, 0.13, 0.18),
  dopad: () => ton(150, 70, 0.1, 0.25),
  chyt: () => ton(320, 220, 0.08, 0.15, 'triangle'),
  duch: () => ton(700, 260, 0.6, 0.15),
  mech: () => { ton(523, 523, 0.35, 0.18); setTimeout(() => ton(784, 784, 0.5, 0.18), 130); },
};
Object.assign(ZVUKY, {
  dupL: ZVUKY.dupP, placnuti: ZVUKY.dupP,
  sek: () => ton(900, 300, 0.12, 0.12, 'triangle'),
  kosti: () => [0, 60, 120].forEach(t => setTimeout(() => ton(900 - t * 3, 500, 0.07, 0.2, 'square'), t)),
  krkavcice: () => ZVUKY.smich(),
  prulez: () => { ton(520, 180, 0.18, 0.12, 'sawtooth'); ZVUKY.skok(); },
  runa: () => { ton(880, 1760, 0.5, 0.2); ton(440, 110, 0.5, 0.2, 'triangle'); },
  rana: () => ton(200, 60, 0.25, 0.4, 'square'),
  praskla: () => ton(300, 90, 0.2, 0.2, 'sawtooth'),
  ruka: () => ton(110, 220, 1.1, 0.35, 'triangle'),
  'oko-varovani': () => { ton(330, 330, 0.18, 0.25, 'triangle'); setTimeout(() => ton(330, 330, 0.18, 0.25, 'triangle'), 350); },
  'oko-diva': () => ton(180, 90, 1.6, 0.25, 'sawtooth'),
  hypnoza: () => ton(600, 80, 1, 0.3),
  smich: () => [0, 130, 260, 390].forEach((t, i) => setTimeout(() => ton(760 - i * 70, 520 - i * 50, 0.11, 0.2, 'sawtooth'), t)),
  kouzli: () => ton(180, 720, 0.9, 0.16, 'triangle'),
  koule: () => ton(700, 240, 0.4, 0.22, 'sawtooth'),
  odpal: () => { ton(420, 1500, 0.16, 0.3, 'square'); ton(1200, 1800, 0.25, 0.12); },
  vratila: () => ton(1300, 380, 0.22, 0.25, 'square'),
  vlna: () => { ton(120, 40, 0.6, 0.6); ton(260, 700, 0.8, 0.15, 'triangle'); },
  omracena: () => [0, 110, 220].forEach((t, i) => setTimeout(() => ton(1000 - i * 220, 700 - i * 200, 0.14, 0.25), t)),
  kostrci: () => ton(90, 260, 0.7, 0.3, 'square'),
  kamen: () => ton(240, 90, 0.35, 0.3, 'square'),
  dech: () => ton(160, 420, 1.4, 0.25, 'triangle'),
  probuzeni: () => noty([[0, 262], [120, 330], [240, 392], [360, 523]], 1.6, 0.12),
  nadech: () => { ton(70, 260, 2, 0.4, 'triangle'); ton(300, 900, 2, 0.06, 'sawtooth'); },
  vydech: () => { ton(320, 50, 1.8, 0.6, 'triangle'); ton(1100, 160, 1.4, 0.12, 'sawtooth'); ZVUKY.dupP(); setTimeout(() => ton(1500, 300, 1.8, 0.12), 250); },
  zblunk: () => { ton(420, 70, 0.35, 0.5); [300, 480, 700].forEach((t, i) => setTimeout(() => ton(180 + i * 60, 420 + i * 80, 0.12, 0.2), t)); },
  odlet: () => { ZVUKY.skok(); ton(300, 900, 2.5, 0.1); },
  dotek: () => noty([523, 659, 784, 1047, 1319, 1568, 2093].map((f, i) => [i * 70, f]), 1.2, 0.12),
  rozkvet: () => noty([[0, 131], [0, 196], [700, 262], [1400, 330], [2100, 392], [2800, 523], [3500, 659], [4200, 784]], 3.2, 0.14),
  oslava: () => noty([392, 523, 659, 784, 0, 659, 784, 1047, 880, 1047, 880, 698, 784, 0, 659, 523, 587, 659, 698, 587, 659, 784, 1047, 1047].flatMap((f, i) => f ? [[i * 190, f], ...(i % 4 ? [] : [[i * 190, f / 4]])] : []), 0.35, 0.16, 'triangle'),
  zlost: () => ton(160, 60, 0.2, 0.4, 'square'),
  mrk: () => noty([[0, 1568], [90, 2093]], 0.6, 0.14),
});

// --- texty -------------------------------------------------------------------
// Čím se zrovna hraje, tak se tlačítka v radách jmenují. Na ovladači podle místa, každá značka je má popsaná jinak.
const NAZVY = {
  klavesy: { skok: 'mezerník', sek: 'F nebo klik myší', smer: 'šipku', preskoc: 'Esc přeskočí' },
  dotyk: { skok: 'tlačítko Skok', sek: 'tlačítko Sek', smer: 'páčku', preskoc: '' },
  ovladac: { skok: 'spodní tlačítko', sek: 'levé tlačítko', smer: 'páčku', preskoc: 'Start přeskočí' },
};
const RADY = {
  [MECH.chodidlo]: 'Vylez po liáně. Žlutá sláma se drolí, nestůj na ní!',
  [MECH.koleno]: 'Přeskoč na druhé koleno, až bude níž než ty. Pak uhýbej padajícímu kamení.',
  [MECH.opasek]: 'Počkej na houpačku. Kostrče rozsekne {sek}.',
  [MECH.bok]: 'Poklop dýchá a žebra zajíždějí. Pak se chyť lana a odskoč: drž {smer} do strany a zmáčkni {skok}.',
  [MECH.bricho]: 'Po liánách nahoru a přes knoflíky zpátky. Přes slaměný most utíkej, nezastavuj se!',
  [MECH.zada]: 'Žlutý stín pěsti tě sleduje. Jakmile zčervená, uteč z něj!',
  [MECH.lopatka]: 'Po obratlích nahoru, pak po břečťanu doprava. Pozor na kamení!',
  [MECH.rameno]: 'Po paži doprava. Když se oko rozsvítí, schovej se do stínu za úkryt.',
  [MECH.dlan]: 'Vydrž na dlani, zvedne tě. Pak skoč k obličeji a drž {skok}, duch tě ponese.',
  [MECH.oboci]: 'Obočí se hýbe. Z náušnice na náušnici přeskoč, až budou u sebe.',
};
// Na zubech záleží na tom, kde hrdina stojí a jestli Poklop zrovna vydechuje.
const naHlave = new Vector3();
function radaTlama() {
  const { h, obr } = hra, u = -obr.cast.hlava.worldToLocal(naHlave.copy(h.poz)).x, oko = hra.oko.stav !== 'klid';
  if (h.vDechu || (h.stav === 'vzduch' && u < -11)) return 'Drž {skok}! Dech tě nese nahoru, tam zamiř doleva na římsu.';
  if (oko && hra.oko.vidi) return hra.oko.stav === 'varovani' ? 'Oko se otevírá! Honem do stínu bílého kamene!' : 'Oko tě vidí! Honem do stínu!';
  if (u > -6) return oko ? 'Ve stínu tě oko nevidí. Počkej, až se zavře.' : 'Oko spí. Skoč po zubech doprava k dalšímu bílému kameni.';
  return obr.cas % 6 < 3.3 ? 'TEĎ! Skoč doprava do páry a drž {skok}!' : 'Dál zuby nevedou. Počkej, až vpravo vyletí pára, a skoč do ní.';
}
// V souboji říká, co dělat právě teď.
function radaBoj() {
  const { stav, utok, kolo, koule } = hra.krkavcice;
  if (hra.h.stav === 'duch') return hra.sily === LADENI.duch.sily ? 'Došly ti síly, ale duch je zase svěží. Zkus to znovu!' : 'Mám tě!';
  if (stav === 'ceka' || stav === 'uvod') return 'Krkavčice! To ona očarovala Poklopa. Zlom její tři runy!';
  if (stav === 'omracena') return 'Teď! Doběhni k ní a sekni: {sek}!';
  if (stav === 'zasazena') return kolo === 1 ? 'Runa praskla! Ještě dvě.' : 'Runa praskla! Ještě jedna.';
  if (koule.zije) return koule.zpet ? (kolo > 1 ? 'Pozor, může ti ji vrátit!' : 'Letí zpátky na ni!') : 'Odpal kouli mečem, až bude u tebe: {sek}!';
  if (utok === 'vlna' && (stav === 'kouzli' || stav === 'vlna')) return 'Vlna! Přeskoč ji: {skok}.';
  if (stav === 'pest' || (utok === 'pest' && stav === 'kouzli')) return 'Poklop buší pěstí! Jakmile stín zčervená, uteč z něj.';
  return kolo === 1 ? 'Dokud má štít, meč na ni nestačí. Počkej, až po tobě hodí kouli.' : 'Rozsekni kostrče a čekej na kouli.';
}
function radaKonec() {
  const { cas, cekaNaSkok } = hra.finale;
  return cas < CASTI.odfuk ? 'Kouzlo je pryč! Poklop se probouzí. ({preskoc})' : cas < CASTI.bazina ? 'A teď pryč s Krkavčicí!'
    : cekaNaSkok ? 'Poslední skok! Zmáčkni {skok}.' : cas > CASTI.tecka + 1.4 && cas < CASTI.mrk ? '„Tohle si ještě vypijete!“' : '';
}
const rozhledy = new Set([MECH.opasek, MECH.zada, MECH.rameno]); // každý jen poprvé
let mistoDo = 0, hypnozaDo = 0, doluDo = 0;
function texty(ted) {
  for (const u of hra.udalosti) {
    ZVUKY[u]?.();
    if (u === 'mech') { $('misto').textContent = hra.napis; mistoDo = ted + 1800; if (rozhledy.delete(hra.mech)) pohled.rozhled(8); }
    if (u === 'krkavcice') { $('misto').textContent = 'Krkavčice'; mistoDo = ted + 2600; }
    if (u === 'hotovo') konec();
    if (u === 'prohra') setTimeout(konec, 5000);
    if (u === 'hypnoza') hypnozaDo = ted + 1600;
    if (u === 'dolu') doluDo = ted + 4000;
  }
  $('misto').style.opacity = ted < mistoDo ? 1 : 0;
  const nazvy = NAZVY[document.body.dataset.ovladani];
  const rada = (hra.konec ? (hra.prohra ? '' : radaKonec()) : pohled.rozhlizi ? 'Poklop jde rozšlápnout strom života. Zastav ho včas! ({preskoc})'
    : ted < doluDo ? 'Duch už neměl sílu a udržel tě až o kus níž.'
    : ted < hypnozaDo ? 'Oko tě zhypnotizovalo!' : hra.mech === MECH.temeno ? radaBoj() : hra.h.stav === 'duch' ? 'Mám tě!'
    : hra.mech === MECH.tlama ? radaTlama()
    : hra.oko.stav !== 'klid' && hra.h.stav !== 'duch' ? (hra.oko.vidi ? 'Oko tě vidí! Honem do stínu!' : `Jsi ${POSTAVY[postava]}. Počkej, až zhasne.`)
    : RADY[hra.mech]).replace(/\{(\w+)\}/g, (_, co) => nazvy[co]).replace(' ()', '');
  if ($('rada').textContent !== rada) $('rada').textContent = rada;
  $('rada').style.opacity = rada ? 1 : 0;
  const sily = '●'.repeat(hra.sily) + '○'.repeat(LADENI.duch.sily - hra.sily);
  if ($('duch').textContent !== sily) { $('duch').textContent = sily; $('duch').ariaLabel = `Duch tě chytí ještě ${hra.sily}×`; }
  $('duch').style.color = hra.sily ? '' : '#ff9d8a';
  const { stav } = hra.krkavcice, runy = stav === 'ceka' || hra.konec ? '' : hra.runy.map(r => (r.zije ? '◆' : '◇')).join('');
  if ($('boss').lastElementChild.textContent !== runy) { $('boss').lastElementChild.textContent = runy; $('boss').hidden = !runy; }
  const zbyva = LADENI.limit - hra.cas;
  $('cas').textContent = `Strom života: ${Math.max(0, Math.ceil(zbyva * RYCHLOST / 10) * 10)} m`;
  $('cas').style.color = zbyva < 90 ? '#ff9d8a' : '';
  $('vyska').firstElementChild.style.height = Math.min(100, Math.max(0, hra.h.poz.y / VYSKA_OBRA * 100)) + '%';
}
const cas = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Od poslední runy do výsledku běží závěrečný film. */
const film = () => bezi && hra.finale.bezi;
function konec() {
  bezi = false;
  document.body.classList.remove('hraje');
  $('nadpis').textContent = hra.prohra ? 'Poklop došel ke stromu' : 'Poklop se probudil!';
  const pady = hra.pady === 0 ? 'bez jediného pádu' : `duch tě chytal ${hra.pady}×`;
  $('text').textContent = `Čas ${cas(hra.cas)}, ${pady}.`;
  $('start').textContent = 'Ještě jednou';
  $('start').hidden = false;
  $('panel').hidden = false;
  $('start').disabled = true; // kdo zrovna mačká skok nebo sek, ať si výsledek stihne přečíst
  setTimeout(() => { $('start').disabled = false; $('start').focus(); }, 1500);
}
// --- výběr postavy -----------------------------------------------------------
const POSTAVY = { luke: 'schovaný', anabeth: 'schovaná' };
const tlacitko = kdo => document.querySelector(`[data-postava=${kdo}]`);
// Volba zůstává v adrese, takže po „Ještě jednou" je předvybraná.
let postava = location.hash.slice(1) in POSTAVY ? location.hash.slice(1) : 'luke';
function oznac(kdo) {
  postava = kdo;
  tlacitko(kdo).focus(); // samo zaostření nestačí, v neaktivním okně událost focus nepřijde
  pohled.vyber(kdo);
  for (const k in POSTAVY) tlacitko(k).ariaPressed = k === kdo;
}
for (const kdo in POSTAVY) {
  const t = tlacitko(kdo);
  t.addEventListener('focus', () => { if (postava !== kdo) oznac(kdo); });
  t.addEventListener('pointerenter', () => oznac(kdo));
  t.addEventListener('click', () => {
    zapniZvuk();
    oznac(kdo);
    history.replaceState(null, '', '#' + kdo);
    t.blur();
    $('panel').hidden = $('vyber').hidden = true;
    bezi = true;
    document.body.classList.add('hraje');
    pohled.zacni();
    pohled.rozhled(10, true);
  });
}
$('panel').addEventListener('click', () => { if (!$('vyber').hidden) oznac(postava); }); // klik vedle jmen by jinak sebral Enteru, koho má pustit
$('start').addEventListener('click', () => location.reload()); // ponytail: nová hra = nové načtení, až bude co ukládat, přepsat
$('start').hidden = true; // těla jsou vymodelovaná, může se vybírat
$('vyber').hidden = false;
oznac(postava);

// --- pauza -------------------------------------------------------------------
const volby = [...document.querySelectorAll('#pauza button, #pauza a')];
let packaY = 0;
function pozastav() {
  if (!bezi || (hra.konec && !film()) || !$('pauza').hidden) return;
  $('pauza').hidden = false;
  zvuk?.suspend();
  volby[0].focus();
}
function pokracuj() { $('pauza').hidden = true; document.activeElement.blur(); zvuk?.resume(); }
$('pozastav').addEventListener('click', pozastav);
$('pokracuj').addEventListener('click', pokracuj);
$('znovu').addEventListener('click', () => location.reload());
// Kdo přepne jinam nebo komu se vybije ovladač, toho Poklop počká.
addEventListener('blur', pozastav);
document.addEventListener('visibilitychange', () => { if (document.hidden) pozastav(); });
addEventListener('gamepaddisconnected', pozastav);
addEventListener('resize', () => { if (!$('pauza').hidden) { hra.udalosti.length = 0; pohled.snimek(0); } }); // změna velikosti obraz smaže
function pauzaKrok(v) {
  if (v.pauza || v.preskoc) pokracuj();
  else if (v.potvrd) document.activeElement.click();
  else if (v.y && !packaY) volby[(volby.indexOf(document.activeElement) - Math.sign(v.y) + volby.length) % volby.length].focus();
  packaY = v.y;
}

// --- smyčka ------------------------------------------------------------------
// Na výšku je vidět jen úzký pruh, takže hra počká. Výzva k otočení je v index.html, jako v první hře.
const naVysku = matchMedia('(pointer: coarse) and (orientation: portrait)');
const stoji = { x: 0, y: 0, skok: false, drzi: false, dopredu };
let predtim = performance.now();
function snimek(ted) {
  const dt = Math.min(0.05, Math.max(0.001, (ted - predtim) / 1000));
  predtim = ted;
  if (naVysku.matches) return requestAnimationFrame(snimek);
  const v = vstup();
  if (!$('pauza').hidden) { pauzaKrok(v); return requestAnimationFrame(snimek); }
  packaY = v.y;
  if (v.pauza || (v.preskoc && !pohled.rozhlizi && !film())) pozastav();
  else if (v.preskoc && bezi) film() ? hra.finale.preskoc() : pohled.preskoc();
  if (!$('pauza').hidden) return requestAnimationFrame(snimek);
  if (!$('vyber').hidden && Math.abs(v.x) > 0.5) oznac(v.x < 0 ? 'luke' : 'anabeth');
  if (v.potvrd && !$('panel').hidden) (hra.konec ? $('start') : tlacitko(postava)).click(); // až po přeskočení, jinak by Start přeskočil i úvod, který právě pustil
  document.body.classList.toggle('rozhled', bezi && pohled.rozhlizi);
  document.body.classList.toggle('film', film());
  document.body.classList.toggle('skoc', hra.finale.cekaNaSkok);
  const hraje = bezi && !hra.konec && !pohled.rozhlizi, casPred = hra.cas;
  hra.rozhled = pohled.rozhlizi;
  hra.krok(dt, hraje || film() ? v : stoji);
  if (!hraje) hra.cas = casPred; // při rozhledu a v menu čas neběží
  texty(ted);
  pohled.snimek(dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);

// Kdyby se stránka přes všechny zábrany zvětšila, musí hráč vědět, jak zpátky.
visualViewport?.addEventListener('resize', () => { $('zoom').hidden = visualViewport.scale < 1.02; });

globalThis.ladeni = { hra, pohled }; // v konzoli: ladeni.hra.naMech(3)
