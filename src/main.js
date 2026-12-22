import { vytvorHru, LADENI } from './hra.js';
import { RYCHLOST } from './obr.js';
import { vytvorPohled } from './pohled.js';
import { Vector3 } from '../vendor/three.core.js';

const $ = id => document.getElementById(id);
const hra = vytvorHru();
const pohled = vytvorPohled($('platno'), hra);

// --- vstup -------------------------------------------------------------------
const KLAVESY = { KeyW: 'n', ArrowUp: 'n', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'p', ArrowRight: 'p', Space: 's', KeyJ: 'x', KeyX: 'x', Enter: 'x' };
const drzene = new Set();
let skok = false, sek = false, bezi = false;
const ma = co => [...drzene].some(k => KLAVESY[k] === co);
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && !e.repeat) ztlumit();
  if (!bezi || !KLAVESY[e.code]) return;
  e.preventDefault();
  if (!e.repeat) {
    if (pohled.rozhlizi) pohled.preskoc();
    else if (e.code === 'Space') skok = true;
    else if (KLAVESY[e.code] === 'x') sek = true;
  }
  drzene.add(e.code);
});
$('platno').addEventListener('pointerdown', () => { if (pohled.rozhlizi) pohled.preskoc(); else sek = true; });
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
  runa: () => { ton(880, 1760, 0.5, 0.2); ton(440, 110, 0.5, 0.2, 'triangle'); },
  rana: () => ton(200, 60, 0.25, 0.4, 'square'),
  praskla: () => ton(300, 90, 0.2, 0.2, 'sawtooth'),
  ruka: () => ton(110, 220, 1.1, 0.35, 'triangle'),
  'oko-varovani': () => { ton(330, 330, 0.18, 0.25, 'triangle'); setTimeout(() => ton(330, 330, 0.18, 0.25, 'triangle'), 350); },
  'oko-diva': () => ton(180, 90, 1.6, 0.25, 'sawtooth'),
  hypnoza: () => ton(600, 80, 1, 0.3),
});

// --- texty -------------------------------------------------------------------
const RADY = [
  'Vylez po liáně na koleno. Pak přeskoč na druhou nohu, až budou kolena u sebe.',
  'Počkej na houpačku. Kostrče rozsekneš klávesou J, žlutá sláma se drolí!',
  'Žlutý stín pěsti tě sleduje. Jakmile zčervená, uteč z něj!',
  'Po paži doprava. Když se oko rozsvítí, schovej se do stínu za úkryt.',
  'Vydrž na dlani, zvedne tě. Pak skoč na hlavu a drž mezerník, duch tě ponese.',
  'Rozsekni všechny tři fialové runy!',
];
const rozhledy = new Set([1, 2, 3]); // každý jen poprvé
let mistoDo = 0, hypnozaDo = 0, doluDo = 0;
function texty(ted) {
  for (const u of hra.udalosti) {
    ZVUKY[u]?.();
    if (u === 'mech') { $('misto').textContent = hra.napis; mistoDo = ted + 1800; if (rozhledy.delete(hra.mech)) pohled.rozhled(3.4); }
    if (u === 'cil' || u === 'prohra') setTimeout(konec, 5000);
    if (u === 'hypnoza') hypnozaDo = ted + 1600;
    if (u === 'dolu') doluDo = ted + 4000;
  }
  $('misto').style.opacity = ted < mistoDo ? 1 : 0;
  const rada = hra.konec ? '' : pohled.rozhlizi ? 'Poklop jde rozšlápnout strom života. Zastav ho včas!'
    : ted < doluDo ? 'Duch už neměl sílu a udržel tě až o kus níž.'
    : ted < hypnozaDo ? 'Oko tě zhypnotizovalo!' : hra.h.stav === 'duch' ? 'Mám tě!'
    : hra.oko.stav !== 'klid' ? (hra.oko.vidi ? 'Oko tě vidí! Honem do stínu!' : 'Jsi schovaný. Počkej, až zhasne.')
    : RADY[hra.mech];
  if ($('rada').textContent !== rada) $('rada').textContent = rada;
  $('rada').style.opacity = rada ? 1 : 0;
  const sily = '●'.repeat(hra.sily) + '○'.repeat(LADENI.duch.sily - hra.sily);
  if ($('duch').textContent !== sily) { $('duch').textContent = sily; $('duch').ariaLabel = `Duch tě chytí ještě ${hra.sily}×`; }
  $('duch').style.color = hra.sily ? '' : '#ff9d8a';
  const zbyva = LADENI.limit - hra.cas;
  $('cas').textContent = `Strom života: ${Math.max(0, Math.ceil(zbyva * RYCHLOST / 10) * 10)} m`;
  $('cas').style.color = zbyva < 90 ? '#ff9d8a' : '';
  $('vyska').firstElementChild.style.height = Math.min(100, Math.max(0, hra.h.poz.y / 57 * 100)) + '%';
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
  pohled.rozhled(5.5, true);
});
$('start').focus();

// --- smyčka ------------------------------------------------------------------
const stoji = { x: 0, y: 0, skok: false, drzi: false, dopredu };
let predtim = performance.now();
function snimek(ted) {
  const dt = Math.min(0.05, Math.max(0.001, (ted - predtim) / 1000));
  predtim = ted;
  if (!bezi) pohled.dopredu(dopredu);
  const hraje = bezi && !hra.konec && !pohled.rozhlizi, casPred = hra.cas;
  hra.krok(dt, hraje ? vstup() : stoji);
  if (!hraje) hra.cas = casPred; // při rozhledu a v menu čas neběží
  texty(ted);
  pohled.snimek(dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);

globalThis.ladeni = { hra, pohled }; // v konzoli: ladeni.hra.naMech(3)
