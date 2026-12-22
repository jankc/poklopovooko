import { vytvorHru, LADENI } from './hra.js';
import { RYCHLOST, VYSKA_OBRA, MECH } from './obr.js';
import { vytvorPohled } from './pohled.js';
import { Vector3 } from '../vendor/three.core.js';

const $ = id => document.getElementById(id);
const hra = vytvorHru();
const pohled = vytvorPohled($('platno'), hra);

// --- vstup -------------------------------------------------------------------
const KLAVESY = { KeyW: 'n', ArrowUp: 'n', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'p', ArrowRight: 'p', Space: 's', KeyF: 'x', KeyE: 'x', KeyJ: 'x', KeyX: 'x', Enter: 'x' }; // F je po ruce u WASD i levou rukou, když pravá drží šipky
const drzene = new Set();
let skok = false, sek = false, bezi = false;
const ma = co => [...drzene].some(k => KLAVESY[k] === co);
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && !e.repeat) ztlumit();
  if (e.code === 'Escape' && bezi) pohled.preskoc(); // jen Escape: držená klávesa pohybu by rozhled hned utnula
  if (!bezi || !KLAVESY[e.code] || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  if (!e.repeat) {
    if (e.code === 'Space') skok = !pohled.rozhlizi;
    else if (KLAVESY[e.code] === 'x') sek = !pohled.rozhlizi;
  }
  drzene.add(e.code);
});
$('platno').addEventListener('pointerdown', () => { if (!pohled.rozhlizi) sek = true; });
addEventListener('keyup', e => drzene.delete(e.code));
addEventListener('blur', () => drzene.clear());

// Dokud hráč drží stejný směr, zůstává směr stejný i ve světě, i když se kamera
// zrovna otáčí. Jinak by ho zatáčka kamery svedla z paže dolů.
const dopredu = new Vector3();
let minule = '';
function vstup() {
  const x = ma('p') - ma('l'), y = ma('n') - ma('d');
  const ted = x + ',' + y;
  if (ted !== minule || (!x && !y)) pohled.dopredu(dopredu);
  minule = ted;
  const v = { x, y, skok, sek, drzi: ma('s'), dopredu };
  skok = sek = false;
  return v;
}

// --- zvuk --------------------------------------------------------------------
let zvuk = null, hlasitost = null, ticho = false;
function zapniZvuk() {
  if (zvuk) return zvuk.resume();
  zvuk = new AudioContext();
  hlasitost = zvuk.createGain();
  hlasitost.gain.value = ticho ? 0 : 0.5;
  hlasitost.connect(zvuk.destination);
}
function ztlumit() { ticho = !ticho; if (hlasitost) hlasitost.gain.value = ticho ? 0 : 0.5; }
function ton(od, po, doba, sila, tvar = 'sine') {
  if (!zvuk) return;
  const o = zvuk.createOscillator(), g = zvuk.createGain(), t = zvuk.currentTime;
  o.type = tvar;
  o.frequency.setValueAtTime(od, t);
  o.frequency.exponentialRampToValueAtTime(po, t + doba);
  g.gain.setValueAtTime(sila, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + doba);
  o.connect(g).connect(hlasitost);
  o.start(t); o.stop(t + doba);
}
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
  prulez: () => { ton(520, 180, 0.18, 0.12, 'sawtooth'); ZVUKY.skok(); },
  runa: () => { ton(880, 1760, 0.5, 0.2); ton(440, 110, 0.5, 0.2, 'triangle'); },
  rana: () => ton(200, 60, 0.25, 0.4, 'square'),
  praskla: () => ton(300, 90, 0.2, 0.2, 'sawtooth'),
  ruka: () => ton(110, 220, 1.1, 0.35, 'triangle'),
  'oko-varovani': () => { ton(330, 330, 0.18, 0.25, 'triangle'); setTimeout(() => ton(330, 330, 0.18, 0.25, 'triangle'), 350); },
  'oko-diva': () => ton(180, 90, 1.6, 0.25, 'sawtooth'),
  hypnoza: () => ton(600, 80, 1, 0.3),
  kamen: () => ton(240, 90, 0.35, 0.3, 'square'),
  dech: () => ton(160, 420, 1.4, 0.25, 'triangle'),
});

// --- texty -------------------------------------------------------------------
const RADY = {
  [MECH.chodidlo]: 'Vylez po liáně. Žlutá sláma se drolí, nestůj na ní!',
  [MECH.koleno]: 'Přeskoč na druhé koleno, až bude níž než ty. Pak uhýbej padajícímu kamení.',
  [MECH.opasek]: 'Počkej na houpačku. Kostrče rozsekneš klávesou F nebo myší.',
  [MECH.bok]: 'Poklop dýchá a žebra zajíždějí. Pak se chyť lana a odskoč z něj šipkou do strany a mezerníkem.',
  [MECH.bricho]: 'Po liánách nahoru a přes knoflíky zpátky. Přes slaměný most utíkej, nezastavuj se!',
  [MECH.zada]: 'Žlutý stín pěsti tě sleduje. Jakmile zčervená, uteč z něj!',
  [MECH.lopatka]: 'Po obratlích nahoru, pak po břečťanu doprava. Pozor na kamení!',
  [MECH.rameno]: 'Po paži doprava. Když se oko rozsvítí, schovej se do stínu za úkryt.',
  [MECH.dlan]: 'Vydrž na dlani, zvedne tě. Pak skoč k obličeji a drž mezerník, duch tě ponese.',
  [MECH.oboci]: 'Obočí se hýbe. Z náušnice na náušnici přeskoč, až budou u sebe.',
  [MECH.temeno]: 'Rozsekni všechny tři fialové runy! Po první se Poklop začne bušit do hlavy.',
};
// Na zubech záleží na tom, kde hrdina stojí a jestli Poklop zrovna vydechuje.
const naHlave = new Vector3();
function radaTlama() {
  const { h, obr } = hra, u = -obr.cast.hlava.worldToLocal(naHlave.copy(h.poz)).x, oko = hra.oko.stav !== 'klid';
  if (h.vDechu || (h.stav === 'vzduch' && u < -11)) return 'Drž mezerník! Dech tě nese nahoru, tam zamiř doleva na římsu.';
  if (oko && hra.oko.vidi) return hra.oko.stav === 'varovani' ? 'Oko se otevírá! Honem na zelené místo!' : 'Oko tě vidí! Honem na zelené!';
  if (u > -6) return oko ? 'Na zeleném tě oko nevidí. Počkej, až se zavře.' : 'Oko spí. Skoč po zubech doprava na další zelené místo.';
  return obr.cas % 6 < 2.4 ? 'TEĎ! Skoč doprava do páry a drž mezerník!' : 'Dál zuby nevedou. Počkej, až vpravo vyletí pára, a skoč do ní.';
}
const rozhledy = new Set([MECH.opasek, MECH.zada, MECH.rameno]); // každý jen poprvé
let mistoDo = 0, hypnozaDo = 0, doluDo = 0;
function texty(ted) {
  for (const u of hra.udalosti) {
    ZVUKY[u]?.();
    if (u === 'mech') { $('misto').textContent = hra.napis; mistoDo = ted + 1800; if (rozhledy.delete(hra.mech)) pohled.rozhled(8); }
    if (u === 'cil' || u === 'prohra') setTimeout(konec, 5000);
    if (u === 'hypnoza') hypnozaDo = ted + 1600;
    if (u === 'dolu') doluDo = ted + 4000;
  }
  $('misto').style.opacity = ted < mistoDo ? 1 : 0;
  const rada = hra.konec ? '' : pohled.rozhlizi ? 'Poklop jde rozšlápnout strom života. Zastav ho včas! (Esc přeskočí)'
    : ted < doluDo ? 'Duch už neměl sílu a udržel tě až o kus níž.'
    : ted < hypnozaDo ? 'Oko tě zhypnotizovalo!' : hra.h.stav === 'duch' ? 'Mám tě!'
    : hra.mech === MECH.tlama ? radaTlama()
    : hra.oko.stav !== 'klid' && hra.h.stav !== 'duch' ? (hra.oko.vidi ? 'Oko tě vidí! Honem do stínu!' : 'Jsi schovaný. Počkej, až zhasne.')
    : RADY[hra.mech];
  if ($('rada').textContent !== rada) $('rada').textContent = rada;
  $('rada').style.opacity = rada ? 1 : 0;
  const sily = '●'.repeat(hra.sily) + '○'.repeat(LADENI.duch.sily - hra.sily);
  if ($('duch').textContent !== sily) { $('duch').textContent = sily; $('duch').ariaLabel = `Duch tě chytí ještě ${hra.sily}×`; }
  $('duch').style.color = hra.sily ? '' : '#ff9d8a';
  const zbyva = LADENI.limit - hra.cas;
  $('cas').textContent = `Strom života: ${Math.max(0, Math.ceil(zbyva * RYCHLOST / 10) * 10)} m`;
  $('cas').style.color = zbyva < 90 ? '#ff9d8a' : '';
  $('vyska').firstElementChild.style.height = Math.min(100, Math.max(0, hra.h.poz.y / VYSKA_OBRA * 100)) + '%';
}
const cas = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function konec() {
  bezi = false;
  $('nadpis').textContent = hra.prohra ? 'Poklop došel ke stromu' : 'Poklop se probudil!';
  const pady = hra.pady === 0 ? 'bez jediného pádu' : `duch tě chytal ${hra.pady}×`;
  $('text').textContent = `Čas ${cas(hra.cas)}, ${pady}.`;
  $('start').textContent = 'Ještě jednou';
  $('panel').style.background = '#10182744'; // ať je za nápisem vidět obr
  $('panel').hidden = false;
  $('start').focus();
}
$('start').addEventListener('click', () => {
  zapniZvuk();
  if (hra.konec) return location.reload(); // ponytail: nová hra = nové načtení, až bude co ukládat, přepsat
  $('panel').hidden = true;
  $('start').blur();
  bezi = true;
  pohled.rozhled(10, true);
});
$('start').textContent = 'Začít'; // tělo je vymodelované, může se hrát
$('start').disabled = false;
$('start').focus();

// --- smyčka ------------------------------------------------------------------
const stoji = { x: 0, y: 0, skok: false, drzi: false, dopredu };
let predtim = performance.now();
function snimek(ted) {
  const dt = Math.min(0.05, Math.max(0.001, (ted - predtim) / 1000));
  predtim = ted;
  if (!bezi) pohled.dopredu(dopredu);
  const hraje = bezi && !hra.konec && !pohled.rozhlizi, casPred = hra.cas;
  hra.rozhled = pohled.rozhlizi;
  hra.krok(dt, hraje ? vstup() : stoji);
  if (!hraje) hra.cas = casPred; // při rozhledu a v menu čas neběží
  texty(ted);
  pohled.snimek(dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);

globalThis.ladeni = { hra, pohled }; // v konzoli: ladeni.hra.naMech(3)
