import test from 'node:test';
import assert from 'node:assert/strict';
import { vytvorHru, LADENI } from '../src/hra.js';
import { UKRYTY } from '../src/obr.js';
import { vytvorBota as bot, klid } from './bot.js';
import { Vector3 } from '../vendor/three.core.js';


test('hrdina stojí na kráčejícím chodidle a neujede mu', () => {
  const hra = vytvorHru(), b = bot(hra);
  for (let i = 0; i < 30 * 60; i++) b.krok({});
  assert.equal(hra.pady, 0);
  assert.equal(hra.h.na.cast.name, 'chodidloP');
});

test('kdo spadne, toho duch vrátí na poslední mech', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.naMech(1);
  b.cekejNaZem();
  for (let i = 0; hra.pady === 0; i++) { assert.ok(i < 900); b.krok({ y: -1 }); }
  b.cekejNaZem();
  assert.equal(hra.mech, 1);
  assert.equal(hra.h.na.mech, 1);
});

test('výsledek nezávisí na tom, kolik snímků za vteřinu prohlížeč stíhá', () => {
  const vyska = fps => {
    const hra = vytvorHru(), dopredu = new Vector3(0, 0, 1);
    hra.naMech(1);
    for (let i = 0; i < fps; i++) hra.krok(1 / fps, { ...klid, dopredu });
    let max = 0;
    const y0 = hra.h.poz.y;
    for (let i = 0; i < fps; i++) {
      hra.krok(1 / fps, { ...klid, skok: i === 0, drzi: true, dopredu });
      max = Math.max(max, hra.h.poz.y - y0);
    }
    return max;
  };
  assert.ok(Math.abs(vyska(30) - vyska(120)) < 0.25, `${vyska(30)} vs ${vyska(120)}`);
});

// Chůze obra je periodická, takže zkoušíme vyrazit v různých jejích chvílích.
for (const m of [0, 1, 2, 3, 4, 5]) test(`úsek ${m} se dá vylézt a hrdina přitom neprochází obrem`, t => {
  const pokusy = [];
  for (let zpozdeni = 0; zpozdeni < 390; zpozdeni += 65) {
    const hra = vytvorHru(), b = bot(hra);
    hra.naMech(m);
    for (let i = 0; i < zpozdeni; i++) b.krok();
    pokusy.push(b.dolez(m));
    if (b.prunik > 0.12) t.diagnostic(`${zpozdeni}: ${b.prunik.toFixed(2)} ${b.kdePrunik}`);
    assert.ok(b.prunik < 0.2, `průnik ${b.prunik.toFixed(2)} m: ${b.kdePrunik}`);
  }
  t.diagnostic(`úsek ${m}, pokusů: ${pokusy.join(' ')}`);
});

test('celá hra se dá dohrát najednou a včas', t => {
  const hra = vytvorHru(), b = bot(hra);
  for (let m = 0; m <= 5; m++) b.dolez(m);
  assert.ok(hra.konec && !hra.prohra);
  const pady = hra.pady;
  for (let i = 0; i < 600; i++) b.krok();
  assert.equal(hra.pady, pady, 'po výhře už hrdinu nic neshodí');
  t.diagnostic(`bot: ${hra.cas.toFixed(0)} s, pádů ${hra.pady}`);
});

test('když hráč nestihne limit, dojde Poklop ke stromu', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.cas = LADENI.limit - 0.5;
  for (let i = 0; i < 60; i++) b.krok();
  assert.ok(hra.konec && hra.prohra);
});

test('před okem se na paži nedá stát na volném místě, za úkrytem ano', () => {
  for (const [z, pady] of [[1.45, 1], [-1.45, 0]]) { // úkryt stojí na straně -z
    const hra = vytvorHru(), b = bot(hra), [cast, x] = UKRYTY[0];
    hra.naMech(3);
    hra.h.poz.set(x - 1.2, 1.6, z).applyMatrix4(hra.obr.cast[cast].matrixWorld);
    for (let i = 0; i < 12 * 60 && !hra.pady; i++) b.krok();
    assert.equal(hra.pady, pady, `z ${z}`);
  }
});

test('duch chytí třikrát, pak hrdinu udrží až o mech níž, a nový mech mu sílu přidá', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.naMech(2);
  const spadni = () => { const p = hra.pady; hra.h.poz.y -= 20; hra.h.stav = 'vzduch'; hra.h.na = null; while (hra.pady === p) b.krok(); b.cekejNaZem(); };
  for (const sily of [2, 1, 0]) { spadni(); assert.deepEqual([hra.mech, hra.sily], [2, sily]); }
  for (const stav of [[1, 1], [1, 0], [0, 1], [0, 1]]) { // na chodidle už není o co přijít
    spadni();
    assert.deepEqual([hra.mech, hra.sily], stav);
  }
  b.dolez(0);
  assert.deepEqual([hra.mech, hra.sily], [1, 2]);
});

test('houpačku nejde přeletět jen s podrženým mezerníkem', () => {
  for (let zpozdeni = 0; zpozdeni < 390; zpozdeni += 13) {
    const hra = vytvorHru(), b = bot(hra), { h, obr } = hra;
    hra.naMech(1);
    for (let i = 0; i < 30 + zpozdeni; i++) b.krok();
    const x = () => obr.cast.trup.worldToLocal(h.poz.clone()).x;
    while (x() > 3.3) b.krok({ x: 1 });
    b.krok({ x: 1, skok: true, drzi: true });
    while (h.stav === 'vzduch') b.krok({ x: 1, drzi: true });
    assert.ok(!(h.stav === 'zem' && h.na.cast === obr.cast.trup) && h.liana?.cast !== obr.cast.trup, `zpoždění ${zpozdeni}: ${h.stav}`);
  }
});

test('pěsti se dá uhnout ze stoje i půl vteřiny po zčervenání, kdo stojí, dostane', () => {
  for (const uteka of [true, false]) for (let x0 = -8.8; x0 < 2.6; x0 += 0.6) {
    const hra = vytvorHru(), b = bot(hra), { h, obr, ruka } = hra;
    hra.naMech(2);
    h.poz.set(x0, 16.3, -6.6).applyMatrix4(obr.cast.trup.matrixWorld);
    const L = LADENI.ruka, x = () => obr.cast.trup.worldToLocal(h.poz.clone()).x;
    let rana = false, smer = 0;
    for (let i = 0; i < 400 && ruka.stav !== 'lezi'; i++) {
      if (uteka && ruka.stav === 'miri' && ruka.cas > L.zamek + 0.5 && !smer) {
        // Na kraji utíká dovnitř, jinak na bližší stranu od středu stínu.
        smer = x() < -5 ? 1 : x() > -1 ? -1 : Math.sign(x() - obr.ruka.bod.x) || 1;
      }
      b.krok({ x: -smer });
      rana ||= hra.udalosti.includes('rana');
    }
    assert.equal(ruka.stav, 'lezi');
    assert.equal(rana, !uteka, `x ${x0.toFixed(1)}, utíká ${uteka}`);
  }
});

test('za každým úkrytem je dost velký stín, kam se hrdina vejde', t => {
  const mapa = [];
  for (const [cast, ux] of UKRYTY) {
    const hra = vytvorHru(), b = bot(hra), { h, obr } = hra;
    const naPazi = (x, z) => { h.poz.set(x, 1.5, z).applyMatrix4(obr.cast[cast].matrixWorld); h.stav = 'zem'; h.na = obr.plochy.find(p => p.cast === obr.cast[cast] && p.typ === 'telo'); };
    for (let i = 0; i < 600; i++) { naPazi(ux - 1.2, 0); b.krok(); } // hlava se k paži otočí
    let stin = 0;
    for (let x = ux - 0.9; x > ux - 3.5; x -= 0.2) for (let z = -2.4; z <= 2.4; z += 0.2) { naPazi(x, z); b.krok(); if (!hra.oko.vidi) stin++; }
    mapa.push((stin * 0.04).toFixed(1));
    assert.ok(stin * 0.04 > 2, `${cast} ${ux}: stín ${(stin * 0.04).toFixed(1)} m²`);
  }
  t.diagnostic('stíny m²: ' + mapa.join(' '));
});

test('z dlaně na hlavu doletí i ten, kdo jen drží dopředu a mezerník', () => {
  for (const rozbeh of [0, 10, 20, 27]) for (let zpozdeni = 0; zpozdeni < 390; zpozdeni += 65) {
    const hra = vytvorHru(), b = bot(hra);
    hra.naMech(4);
    for (let i = 0; i < 400 + zpozdeni; i++) b.krok({});
    for (let i = 0; i < rozbeh; i++) b.krok({ y: 1 });
    b.krok({ y: 1, skok: true, drzi: true });
    for (let i = 0; i < 600 && hra.mech < 5 && !hra.pady; i++) b.krok({ y: 1, drzi: true });
    assert.equal(hra.mech, 5, `rozběh ${rozbeh}, zpoždění ${zpozdeni}: ${hra.h.poz.toArray()}`);
  }
});
