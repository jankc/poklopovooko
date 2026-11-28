import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NASTAVENI as N, novaHra, krok, seknuti } from '../src/rules.js';

const DT = 1 / 60;
const nic = { smer: 0, utok: false };

// Čistá hra: nepřátelé nepřicházejí sami, ať jsou testy předvídatelné.
function nova() {
  const s = novaHra();
  s.dalsiSpawn = Infinity;
  return s;
}

// Nechá uběhnout `sekundy` pevnými kroky s jedním a týmž vstupem hráče.
function kroky(stav, sekundy, vstup = nic) {
  for (let i = 0, n = Math.round(sekundy / DT); i < n; i++) krok(stav, DT, [vstup]);
}

const nepritel = (x, zivot = 1) => ({ id: 999, x, smer: -1, zivot, odhozDo: 0, odhozSmer: 0 });

// Hrdina, který se v testu o seknutí nesmí nechat zranit dotykem.
function hrdinaSeknuti(x = -1.2, smer = 1) {
  const s = nova();
  const h = s.hraci[0];
  h.x = x;
  h.smer = smer;
  h.nezranitelnyDo = Infinity;
  return { s, h };
}

// --- 1. pohyb ---

test('hráč jde doprava a doleva podle vstupu', () => {
  const s = nova();
  const x0 = s.hraci[0].x;
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.ok(Math.abs(s.hraci[0].x - (x0 + N.rychlostHrace * DT)) < 1e-9);
  krok(s, DT, [{ smer: -1, utok: false }]);
  assert.ok(Math.abs(s.hraci[0].x - x0) < 1e-9);
});

test('hráč nevyjede za dráhu doprava', () => {
  const s = nova();
  kroky(s, 5, { smer: 1, utok: false });
  assert.equal(s.hraci[0].x, N.draha);
});

test('hráč nevyjede za dráhu doleva', () => {
  const s = nova();
  kroky(s, 5, { smer: -1, utok: false });
  assert.equal(s.hraci[0].x, -N.draha);
});

// --- 2. zásah seknutím ---

test('seknutí zasáhne nepřítele před hrdinou (doprava)', () => {
  const { s, h } = hrdinaSeknuti(-1.2, 1);
  const n = nepritel(h.x + 0.8, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 1);
});

test('seknutí zasáhne nepřítele před hrdinou (doleva)', () => {
  const { s, h } = hrdinaSeknuti(1, -1);
  const n = nepritel(h.x - 0.8, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 1);
});

test('seknutí nezasáhne nepřítele za zády', () => {
  const { s, h } = hrdinaSeknuti(0, 1);
  const n = nepritel(h.x - 1.0, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 2);
});

test('seknutí nezasáhne nepřítele těsně za zády', () => {
  const { s, h } = hrdinaSeknuti(0, 1);
  const n = nepritel(h.x - 0.1, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 2);
});

test('seknutí zasáhne nepřítele těsně v dosahu', () => {
  const { s, h } = hrdinaSeknuti();
  const n = nepritel(h.x + N.dosahSeknuti - 0.05, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 1);
});

test('seknutí nezasáhne nepřítele dál než dosah', () => {
  const { s, h } = hrdinaSeknuti();
  const n = nepritel(h.x + N.dosahSeknuti + 0.05, 2);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 2);
});

// --- 3. prodleva seknutí ---

test('druhé seknutí dřív než po prodlevě se neprovede', () => {
  const { s, h } = hrdinaSeknuti();
  const n = nepritel(h.x + 0.5, 5);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 4);
  kroky(s, N.prodlevaSeknuti / 2);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 4);
});

test('po uplynutí prodlevy jde seknout znovu', () => {
  const { s, h } = hrdinaSeknuti();
  const n = nepritel(h.x + 0.5, 5);
  s.neprately.push(n);
  krok(s, DT, [{ smer: 0, utok: true }]);
  kroky(s, N.prodlevaSeknuti + 0.05);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 3);
});

test('seknuti() vrací postup 0 až 1 jen během seknutí', () => {
  const h = { sekalOd: 10 };
  assert.equal(seknuti(h, 9.9), null);
  assert.equal(seknuti(h, 10), 0);
  assert.ok(Math.abs(seknuti(h, 10 + N.trvaniSeknuti / 2) - 0.5) < 1e-9);
  assert.equal(seknuti(h, 10 + N.trvaniSeknuti + 0.01), null);
});

// --- 4. duše po zabitém nepříteli ---

test('zabitý nepřítel nechá duši na svém místě', () => {
  const { s, h } = hrdinaSeknuti();
  const x = h.x + 0.5;
  s.neprately.push(nepritel(x, 1));
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(s.neprately.length, 0);
  assert.equal(s.duse.length, 1);
  assert.equal(s.duse[0].x, x);
});

// --- 5. sběr duše ---

function sDuseNaHraci() {
  const s = nova();
  s.duse.push({ id: 1, x: s.hraci[0].x, vzniklo: s.cas });
  return s;
}

test('duši nejde sebrat dřív než po prodlevě sběru, i když na ní hrdina stojí', () => {
  const s = sDuseNaHraci();
  kroky(s, N.prodlevaSberu - 0.05);
  assert.equal(s.skore, 0);
  assert.equal(s.duse.length, 1);
});

test('po prodlevě se duše sebere a zvýší skóre', () => {
  const s = sDuseNaHraci();
  kroky(s, N.prodlevaSberu + 0.05);
  assert.equal(s.skore, 1);
  assert.equal(s.duse.length, 0);
});

test('duše blíž než dosah sběru se sebere', () => {
  const s = nova();
  s.duse.push({ id: 1, x: s.hraci[0].x + N.dosahSberu - 0.05, vzniklo: s.cas });
  kroky(s, N.prodlevaSberu + 0.05);
  assert.equal(s.skore, 1);
});

test('duše dál než dosah sběru se nesebere', () => {
  const s = nova();
  s.duse.push({ id: 1, x: s.hraci[0].x + N.dosahSberu + 0.05, vzniklo: s.cas });
  kroky(s, N.prodlevaSberu + 0.5);
  assert.equal(s.skore, 0);
  assert.equal(s.duse.length, 1);
});

// --- 6. zánik duše ---

test('nesebraná duše zmizí po době života', () => {
  const s = nova();
  s.duse.push({ id: 1, x: N.draha, vzniklo: s.cas });   // hrdina je daleko
  kroky(s, N.zivotDuse - 0.1);
  assert.equal(s.duse.length, 1);
  kroky(s, 0.2);
  assert.equal(s.duse.length, 0);
  assert.equal(s.skore, 0);
});

// --- 7. dotyk nepřítele ---

function sDotykem() {
  const s = nova();
  const h = s.hraci[0];
  s.neprately.push(nepritel(h.x + 0.3, 1));
  return { s, h };
}

test('dotyk nepřítele ubere srdce a zapne nezranitelnost', () => {
  const { s, h } = sDotykem();
  krok(s, DT, [nic]);
  assert.equal(h.srdce, N.srdceNaStart - 1);
  assert.ok(Math.abs(h.nezranitelnyDo - (s.cas + N.nesmrtelnostPoZasahu)) < 1e-9);
});

test('během nezranitelnosti další dotyk srdce neubere', () => {
  const { s, h } = sDotykem();
  krok(s, DT, [nic]);
  kroky(s, N.nesmrtelnostPoZasahu - 0.2);
  assert.equal(h.srdce, N.srdceNaStart - 1);
});

test('po skončení nezranitelnosti dotyk srdce znovu ubere', () => {
  const { s, h } = sDotykem();
  krok(s, DT, [nic]);
  kroky(s, N.nesmrtelnostPoZasahu + 0.5);
  assert.equal(h.srdce, N.srdceNaStart - 2);
});

// --- 8. konec hry ---

test('ztráta posledního srdce ukončí hru', () => {
  const { s, h } = sDotykem();
  h.srdce = 1;
  krok(s, DT, [nic]);
  assert.equal(h.srdce, 0);
  assert.equal(s.konec, true);
});

test('po konci hry krok už stav nemění', () => {
  const { s, h } = sDotykem();
  h.srdce = 1;
  krok(s, DT, [nic]);
  s.dalsiSpawn = 0;                                      // i kdyby měl někdo přijít
  const pred = structuredClone(s);
  krok(s, DT, [{ smer: 1, utok: true }]);
  assert.deepEqual(s, pred);
});

// --- 9. chybějící vstup ---

test('prázdné vstupy znamenají žádný vstup: hra nespadne a hrdina stojí', () => {
  const s = nova();
  const x0 = s.hraci[0].x;
  assert.doesNotThrow(() => {
    for (let i = 0; i < 60; i++) krok(s, DT, []);
  });
  assert.equal(s.hraci[0].x, x0);
});
