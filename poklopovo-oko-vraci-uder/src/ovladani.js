// Klávesnice, prst i herní ovladač → jedna páčka a čtyři stisky. Zbytek hry neví, čím se hraje.
// Prst má vlastní „kódy kláves" jako v první hře, takže pro něj platí totéž co pro klávesy.
const KLAVESY = { KeyW: 'n', ArrowUp: 'n', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'p', ArrowRight: 'p',
  Space: 'skok', KeyF: 'sek', KeyE: 'sek', KeyJ: 'sek', KeyX: 'sek', Enter: 'sek', // F je po ruce u WASD i levou rukou, když pravá drží šipky
  'Dotyk:skok': 'skok', 'Dotyk:sek': 'sek' };
// Rozložení „standard": 0 dole, 1 vpravo, 2 vlevo, 5 a 7 pravá zadní, 9 Start, 12–15 kříž.
const TLACITKA = { skok: [0], sek: [1, 2, 5, 7], start: [9], n: [12], d: [13], l: [14], p: [15] };
const MRTVA = 0.3; // jak daleko od středu se páčka začne počítat
const DOSAH = 56; // o kolik pixelů jde vychýlit páčka na displeji

/** Páčka určuje jen směr. Rychlost je vždycky plná, ať na napůl vychýlené nikdo nedoskočí krátce. */
export function smerPacky(x, y) {
  const d = Math.hypot(x, y);
  return d < MRTVA ? { x: 0, y: 0 } : { x: x / d, y: y / d };
}
/** Na liáně jen osm směrů jako z klávesnice, jinak by křivě držená páčka místo výšvihu skočila stranou. */
export const osmSmeru = ({ x, y }) => ({ x: Math.abs(x) < 0.55 ? 0 : Math.sign(x), y: Math.abs(y) < 0.38 ? 0 : Math.sign(y) });

// ponytail: jen ovladače, které prohlížeč zná (Xbox, PlayStation, Switch). Neznámé hlásí osy napřeskáčku a hrdina by šel sám.
export function ctiOvladace(ovladace) {
  const znam = [...ovladace].filter(o => o?.connected && o.mapping === 'standard');
  const ma = co => TLACITKA[co].some(i => znam.some(o => o.buttons[i]?.pressed));
  const kriz = smerPacky(ma('p') - ma('l'), ma('n') - ma('d'));
  const smer = [kriz, ...znam.map(o => smerPacky(o.axes[0], -o.axes[1]))].find(s => s.x || s.y) ?? kriz;
  return { ...smer, skok: ma('skok'), sek: ma('sek'), start: ma('start') };
}

export function vytvorOvladani(platno) {
  const drzene = new Set(), tah = { x: 0, y: 0 };
  let jednou = {}, pad = { skok: true, sek: true, start: true }; // co se drží už při načtení, není nový stisk
  const cim = co => { if (document.body.dataset.ovladani !== co) document.body.dataset.ovladani = co; };
  cim(matchMedia('(pointer: coarse)').matches ? 'dotyk' : 'klavesy');
  const stiskni = kod => { drzene.add(kod); jednou[KLAVESY[kod]] = true; };
  const ma = co => [...drzene].some(k => KLAVESY[k] === co);

  addEventListener('keydown', e => {
    if (e.code === 'KeyP' && !e.repeat) jednou.pauza = true;
    if (e.code === 'Escape' && !e.repeat) jednou.preskoc = true; // jen Escape: držená klávesa pohybu by rozhled hned utnula
    if (!KLAVESY[e.code] || e.metaKey || e.ctrlKey || (['Space', 'Enter'].includes(e.code) && e.target.closest?.('button, a'))) return; // zaostřené tlačítko nebo odkaz si mezerník a Enter nechá
    e.preventDefault();
    cim('klavesy');
    if (!e.repeat) stiskni(e.code);
  });
  addEventListener('keyup', e => drzene.delete(e.code));
  addEventListener('pointerdown', e => cim(e.pointerType === 'mouse' ? 'klavesy' : 'dotyk'));
  platno.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') jednou.sek = true; });

  // --- prst ---
  const packa = document.getElementById('packa');
  let prst = null, sx = 0, sy = 0;
  // Střed páčky je tam, kam prst dosedne, a když prst ujede dál, jde za ním. Nedá se tak minout.
  const tahni = e => {
    if (e.pointerId !== prst) return;
    let dx = e.clientX - sx, dy = e.clientY - sy;
    const moc = Math.hypot(dx, dy) / DOSAH;
    if (moc > 1) { sx += dx * (1 - 1 / moc); sy += dy * (1 - 1 / moc); dx /= moc; dy /= moc; }
    tah.x = dx / DOSAH; tah.y = -dy / DOSAH;
    packa.firstElementChild.style.cssText = `left:${sx}px;top:${sy - packa.getBoundingClientRect().top}px;--x:${dx}px;--y:${dy}px`;
  };
  const pustPacku = e => {
    if (e && e.pointerId !== prst) return;
    prst = null; tah.x = tah.y = 0; packa.firstElementChild.style.cssText = '';
  };
  packa.addEventListener('pointerdown', e => { prst = e.pointerId; sx = e.clientX; sy = e.clientY; packa.setPointerCapture(prst); tahni(e); });
  packa.addEventListener('pointermove', tahni);
  const konecDotyku = ['pointerup', 'pointercancel', 'lostpointercapture'];
  for (const typ of konecDotyku) packa.addEventListener(typ, pustPacku);
  for (const t of document.querySelectorAll('[data-dotyk]')) {
    const kod = 'Dotyk:' + t.dataset.dotyk;
    t.addEventListener('pointerdown', e => { t.setPointerCapture(e.pointerId); t.classList.add('drzeno'); stiskni(kod); });
    for (const typ of konecDotyku) t.addEventListener(typ, () => { t.classList.remove('drzeno'); drzene.delete(kod); });
  }
  document.getElementById('preskoc').addEventListener('click', () => { jednou.preskoc = true; });
  // Zvětšenou stránku by nešlo vrátit, protože se v ní nedá rolovat. Proč tolik zábran, je v TECH.md první hry.
  const zaraz = e => e.preventDefault();
  for (const typ of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu']) addEventListener(typ, zaraz, { passive: false });
  document.getElementById('dotyk').addEventListener('touchstart', zaraz, { passive: false });

  // Po přepnutí jinam se puštění nedoručí a hrdina by běžel dál.
  const pustVse = () => { drzene.clear(); pustPacku(); document.querySelectorAll('.drzeno').forEach(t => t.classList.remove('drzeno')); };
  addEventListener('blur', pustVse);
  document.addEventListener('visibilitychange', pustVse);

  /** Jednou za snímek. skok, sek, preskoc, pauza a potvrd platí jen v tom snímku, kdy přišly; drzi, dokud se skok drží. */
  return function precti() {
    const byl = pad, j = jednou;
    pad = ctiOvladace(navigator.getGamepads?.() ?? []);
    jednou = {};
    if (pad.x || pad.y || pad.skok || pad.sek || pad.start) cim('ovladac');
    const novy = co => pad[co] && !byl[co];
    const smer = [smerPacky(ma('p') - ma('l'), ma('n') - ma('d')), smerPacky(tah.x, tah.y), pad].find(s => s.x || s.y) ?? pad;
    return { x: smer.x, y: smer.y, drzi: ma('skok') || pad.skok, skok: !!j.skok || novy('skok'), sek: !!j.sek || novy('sek'),
      preskoc: !!j.preskoc || novy('start'), pauza: !!j.pauza, potvrd: novy('skok') || novy('start') };
  };
}
