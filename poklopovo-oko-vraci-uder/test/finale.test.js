import test from 'node:test';
import assert from 'node:assert/strict';
import { vytvorHru } from '../src/hra.js';
import { CASTI, CEKA } from '../src/finale.js';

const nic = { x: 0, y: 0, skok: false, drzi: false, sek: false, dopredu: { x: 0, z: 1 } };
const vyhraj = () => { const hra = vytvorHru(); hra.naMech(11); hra.cas = 321; hra.pady = 2; hra.konec = true; return hra; };
/** Hraje do konce a vrátí, kolik vteřin to trvalo a co se ozvalo. */
const dohraj = (hra, vstup = () => nic) => { const slysel = []; let t = 0; while (!hra.finale.hotovo && t < 120) { hra.krok(1 / 60, vstup(hra)); slysel.push(...hra.udalosti); t += 1 / 60; } return { t, slysel }; };

test('konec: bez jediného stisku doběhne sám a výsledek nezmění', () => {
  const hra = vyhraj(), { t, slysel } = dohraj(hra);
  assert.ok(Math.abs(t - CASTI.konec - CEKA) < 0.3, 'trval ' + t);
  assert.equal(slysel.filter(u => u === 'hotovo').length, 1);
  assert.deepEqual([hra.cas, hra.pady], [321, 2]);
  assert.ok(!slysel.some(u => u.startsWith('dup')), 'obr už nekráčí');
  assert.ok(hra.obr.sed === 1 && hra.obr.cast.trup.position.y < 15, 'Poklop sedí');
});

test('konec: poslední skok nečeká a jen v tu chvíli něco znamená', () => {
  const { t } = dohraj(vyhraj(), hra => ({ ...nic, skok: true }));
  assert.ok(t < CASTI.konec, 'trval ' + t);
  assert.ok(t > CASTI.konec - (CASTI.skok - CASTI.dlan));
});

test('konec: přeskočení skončí stejným obrazem', () => {
  const cely = vyhraj(), skoc = vyhraj();
  dohraj(cely);
  for (let i = 0; i < 40; i++) skoc.krok(1 / 60, nic);
  skoc.finale.preskoc();
  const { t, slysel } = dohraj(skoc);
  assert.ok(t < 0.1);
  assert.deepEqual(slysel, ['hotovo']);
  for (const co of ['klid', 'sed', 'zdvih', 'otoceni']) assert.equal(skoc.obr[co], cely.obr[co], co);
});

test('konec: po prohře se nespustí', () => {
  const hra = vyhraj(); hra.prohra = true;
  for (let i = 0; i < 100; i++) hra.krok(1 / 60, nic);
  assert.equal(hra.finale.bezi, false);
});
