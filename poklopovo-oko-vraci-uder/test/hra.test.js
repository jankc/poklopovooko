import test from 'node:test';
import assert from 'node:assert/strict';
import { vytvorHru, LADENI } from '../src/hra.js';
import { vytvorObra, UKRYTY, MECH, ZADY, BOK, CELEM } from '../src/obr.js';
import { BOJ } from '../src/boj.js';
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
  hra.naMech(MECH.opasek);
  b.cekejNaZem();
  for (let i = 0; hra.pady === 0; i++) { assert.ok(i < 900); b.krok({ y: -1 }); }
  b.cekejNaZem();
  assert.equal(hra.mech, MECH.opasek);
  assert.equal(hra.h.na.mech, MECH.opasek);
});

test('výsledek nezávisí na tom, kolik snímků za vteřinu prohlížeč stíhá', () => {
  const vyska = fps => {
    const hra = vytvorHru(), dopredu = new Vector3(0, 0, 1);
    hra.naMech(MECH.opasek);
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

// Postaví hrdinu na místo zapsané stejně jako v obr.js.
const postav = (b, hra, misto) => {
  const { h } = hra;
  h.poz.copy(b.svet(misto)); h.poz.y += 0.05; h.opora = h.poz.y;
  h.stav = 'vzduch'; h.na = h.liana = null; h.rych.set(0, 0, 0); h.unos.set(0, 0, 0);
};

test('měřidlo průniku opravdu pozná hrdinu uvnitř obra', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.h.stav = 'leze'; hra.h.liana = hra.obr.plochy.find(p => p.typ === 'liana');
  hra.h.lok.set(0, 0, 3); // hluboko za liánou, tedy v holeni
  b.krok();
  assert.ok(b.prunik > 0.3, `${b.prunik}`);
});

// Chůze obra je periodická, takže zkoušíme vyrazit v různých jejích chvílích.
for (const [jmeno, m] of Object.entries(MECH)) test(`úsek ${jmeno} se dá vylézt a hrdina přitom neprochází obrem`, t => {
  const pokusy = [], casy = [];
  for (let zpozdeni = 0; zpozdeni < 540; zpozdeni += 90) {
    const hra = vytvorHru(), b = bot(hra);
    hra.naMech(m);
    for (let i = 0; i < zpozdeni; i++) b.krok();
    const od = b.cas;
    pokusy.push(b.dolez(m));
    casy.push((b.cas - od).toFixed(0));
    assert.ok(b.prunik < 0.2, `průnik ${b.prunik.toFixed(2)} m: ${b.kdePrunik}`);
  }
  assert.ok(pokusy.filter(p => p === 1).length >= 4, `na první pokus moc zřídka: ${pokusy}`);
  t.diagnostic(`${jmeno}: pokusů ${pokusy.join(' ')}, vteřin ${casy.join(' ')}`);
});

test('celá hra se dá dohrát najednou a včas', t => {
  const hra = vytvorHru(), b = bot(hra);
  for (const m of Object.values(MECH)) b.dolez(m);
  assert.ok(hra.konec && !hra.prohra);
  const pady = hra.pady;
  for (let i = 0; i < 600; i++) b.krok();
  assert.equal(hra.pady, pady, 'po výhře už hrdinu nic neshodí');
  assert.ok(hra.cas > 170, `trasa je zase krátká: bot ${hra.cas.toFixed(0)} s`);
  t.diagnostic(`bot: ${hra.cas.toFixed(0)} s, pádů ${hra.pady}`);
});

test('hrdina za celou hru neprojde kůží, ani když obr kráčí', async t => {
  const { dily } = await import('../src/telo.js');
  const hra = vytvorHru(), b = bot(hra), { h, obr } = hra, krok = b.krok, v = new Vector3(), nej = {};
  // Levá paže je bušící pěst, ta hrdinu srazit má.
  const D = dily(obr).filter(d => !/^(paze|predlokti|dlan)L/.test(d.jmeno)), zpet = D.map(d => d.cast.matrixWorld.clone());
  let i = 0;
  b.krok = vstup => {
    krok(vstup);
    if (i++ % 4 || h.stav === 'duch' || h.srazen > 0) return;
    D.forEach((d, j) => {
      zpet[j].copy(d.cast.matrixWorld).invert();
      for (const y of [0.4, 0.85, 1.3]) {
        v.copy(h.poz).addScaledVector(h.nahoru, y).applyMatrix4(zpet[j]);
        if (v.x < d.meze[0][0] || v.y < d.meze[0][1] || v.z < d.meze[0][2] || v.x > d.meze[1][0] || v.y > d.meze[1][1] || v.z > d.meze[1][2]) continue;
        const s = d.d(v.x, v.y, v.z);
        if (s < (nej[d.jmeno]?.s ?? 0)) nej[d.jmeno] = { s, popis: `${d.jmeno} ${s.toFixed(2)} m, ${h.stav} na ${(h.na ?? h.liana)?.cast.name}, mech ${hra.mech}, místo ${v.toArray().map(q => q.toFixed(1))}` };
      }
    });
  };
  for (const m of Object.values(MECH)) b.dolez(m);
  assert.deepEqual(Object.values(nej).map(n => n.popis), []);
});

test('když hráč nestihne limit, dojde Poklop ke stromu', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.cas = LADENI.limit - 0.5;
  for (let i = 0; i < 60; i++) b.krok();
  assert.ok(hra.konec && hra.prohra);
});

test('kamera jde s hrdinou: po žádném úseku nezůstane na druhé straně těla', () => {
  const hra = vytvorHru(), b = bot(hra), k = new Vector3(), stred = new Vector3(), nej = { d: 0 };
  const krok = b.krok;
  b.krok = v => {
    krok(v);
    if (hra.h.stav !== 'zem' && hra.h.stav !== 'leze') return;
    // Kamera musí být od osy těla dál než hrdina, jinak se dívá skrz obra.
    hra.posunKamery(k).add(hra.h.poz);
    const naPazi = /paze|predlokti|dlan|hlava|oboci|nausnice/.test((hra.h.na ?? hra.h.liana).cast.name);
    const d = Math.hypot(hra.h.poz.x, hra.h.poz.z) - Math.hypot(k.x, k.z);
    if (!naPazi && d > nej.d) Object.assign(nej, { d, kde: `${b.cas.toFixed(0)} s, trasa ${hra.trasa.toFixed(1)}` });
  };
  for (const m of Object.values(MECH)) b.dolez(m);
  assert.ok(nej.d < 1, `kamera uvnitř těla o ${nej.d.toFixed(1)} m: ${nej.kde}`);
});

test('duch chytí pětkrát, pak hrdinu udrží až o mech níž, a nový mech mu sílu přidá', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.naMech(2);
  const spadni = () => { const p = hra.pady; hra.h.stav = 'vzduch'; hra.h.na = null; hra.h.poz.y += 1; hra.h.opora = hra.h.poz.y + 99; b.krok(); assert.equal(hra.pady, p + 1); b.cekejNaZem(); };
  for (const sily of [4, 3, 2, 1, 0]) { spadni(); assert.deepEqual([hra.mech, hra.sily], [2, sily]); }
  for (const stav of [[1, 1], [1, 0], [0, 1], [0, 1]]) { // na chodidle už není o co přijít
    spadni();
    assert.deepEqual([hra.mech, hra.sily], stav);
  }
  b.dolez(0);
  assert.deepEqual([hra.mech, hra.sily], [1, 2]);
});

// Mezery, které se smí překonat jen v pravou chvíli: [mech, odkud, kam, na čem se smí přistát].
for (const [jmeno, mech, odkud, kam, cizi] of [
  ['houpačku', MECH.opasek, ['trup', ZADY, [9.3, 2, -11.2]], ['trup', ZADY, [-10, 2, -11.2]], 'houpacka'],
  ['lana', MECH.bok, ['trup', CELEM, [11.3, 20.4, -11.4]], ['trup', CELEM, [-15, 20.4, -11.4]], 'lano0'],
  ['náušnice', MECH.oboci, ['hlava', BOK, [-9.3, 25, -19.4]], ['hlava', BOK, [15, 25, -19.4]], 'nausnice0'],
]) test(`${jmeno} nejde přeletět jen s podrženým mezerníkem`, () => {
  for (let zpozdeni = 0; zpozdeni < 390; zpozdeni += 26) {
    const hra = vytvorHru(), b = bot(hra), { h } = hra;
    hra.naMech(mech);
    for (let i = 0; i < 30 + zpozdeni; i++) b.krok();
    postav(b, hra, odkud); b.cekejNaZem();
    b.krok({ ...b.paka(kam), skok: true, drzi: true });
    const cil = kam[0], od = b.svet(odkud).clone();
    for (let i = 0; i < 400 && h.stav === 'vzduch'; i++) b.krok({ ...b.paka(kam), drzi: true });
    const pristal = (h.na ?? h.liana)?.cast?.name;
    assert.ok(pristal !== cil || h.poz.distanceTo(od) < 6, `zpoždění ${zpozdeni}: rovnou na ${pristal}, čekal jsem ${cizi} nebo pád`);
  }
});

test('pěsti se dá uhnout ze stoje i půl vteřiny po zčervenání, kdo stojí, dostane', () => {
  for (const kde of ['zada', 'temeno']) for (const uteka of [true, false]) for (let podil = -0.92; podil < 0.93; podil += 0.23) {
    const hra = vytvorHru(), b = bot(hra), { h, obr, ruka } = hra;
    hra.naMech(MECH[kde]);
    if (kde === 'temeno') Object.assign(hra.krkavcice, { stav: 'pest', kolo: 3 });
    const p = obr[kde], L = LADENI.ruka, v = new Vector3(), mistne = () => v.copy(h.poz).applyMatrix4(p.inv);
    h.poz.set(podil * p.pul.x, p.pul.y + 0.1, 0).applyMatrix4(p.m); h.opora = h.poz.y;
    let rana = false, smer = 0;
    for (let i = 0; i < 500 && ruka.stav !== 'lezi'; i++) {
      if (uteka && ruka.stav === 'miri' && ruka.cas > L.zamek + 0.5 && !smer) {
        const x = mistne().x; // na kraji utíká dovnitř, jinak na bližší stranu od středu stínu
        smer = Math.abs(x) > p.pul.x - 5 ? -Math.sign(x) : Math.sign(x - ruka.x) || 1;
      }
      const cil = h.poz.clone().add(v.set(smer, 0, 0).transformDirection(p.m).multiplyScalar(smer ? 5 : 0));
      const paka = b.pakaKe(cil);
      b.krok(smer ? { x: paka.x, y: paka.y } : {});
      rana ||= hra.udalosti.includes('rana');
    }
    assert.equal(ruka.stav, 'lezi');
    assert.equal(rana, !uteka, `${kde} ${podil.toFixed(2)}, utíká ${uteka}`);
  }
});

// Postaví hrdinu na temeno `x, z` a Krkavčici těsně před útok v daném kole.
function souboj(kolo, utok, x = -6, z = 2) {
  const hra = vytvorHru(), b = bot(hra), { h, obr, krkavcice: k } = hra;
  hra.naMech(MECH.temeno); b.cekejNaZem(); b.krok();
  h.poz.set(x, obr.temeno.pul.y + 0.05, z).applyMatrix4(obr.temeno.m);
  Object.assign(k, { stav: 'kouzli', cas: 0, kolo, utok });
  k.poz.set(11, BOJ.vyska, 0);
  hra.runy.forEach((r, i) => { r.zije = i >= kolo - 1; });
  const vyska = new Vector3(), dal = () => vyska.copy(h.poz).setY(h.poz.y + 1).applyMatrix4(obr.temeno.inv).setY(vyska.y - obr.temeno.pul.y).distanceTo(k.koule.poz);
  return { hra, b, k, dal };
}

test('Krkavčičinu kouli jde odpálit s rezervou aspoň půl vteřiny, a kdo jen stojí, dostane', t => {
  const okna = [];
  for (const kolo of [1, 2, 3]) {
    let dobre = 0;
    for (let kdy = 0; kdy < 180; kdy += 2) { // zkusí seknout jen jednou, v různou chvíli po hodu
      const { hra, b, k } = souboj(kolo, 'koule');
      while (!k.koule.zije) b.krok();
      let odpalil = false;
      for (let i = 0; i < 240 && k.koule.zije && !k.koule.zpet; i++) { b.krok({ sek: i === kdy }); odpalil ||= hra.udalosti.includes('odpal'); }
      if (odpalil) dobre++; else assert.equal(hra.sily, LADENI.duch.sily - 1, 'kdo netrefil, přijde o jednu sílu');
    }
    okna.push((dobre / 30).toFixed(2));
    assert.ok(dobre / 30 >= 0.45, `kolo ${kolo}: okno ${dobre / 30} s`);
  }
  t.diagnostic('okna na odpal: ' + okna.join(' ') + ' s');
});

test('kouli se dá i uhnout během do strany', () => {
  for (const kolo of [1, 2, 3]) for (const x of [-1, 1]) {
    const { hra, b, k, dal } = souboj(kolo, 'koule', -6, 0);
    while (!k.koule.zije) b.krok();
    let kroku = 0; // čeká, až je koule osm metrů daleko, a teprve pak uteče
    for (let i = 0; i < 300 && k.koule.zije; i++) b.krok({ x: (dal() < 8 || kroku) && kroku++ < 75 ? x : 0 });
    assert.deepEqual([hra.sily, hra.pady], [LADENI.duch.sily, 0], `kolo ${kolo}, směr ${x}`);
  }
});

test('kouli Krkavčice v každém kole vrátí o jednou víckrát, pak spadne', () => {
  for (const kolo of [1, 2, 3]) {
    const { hra, b, k, dal } = souboj(kolo, 'koule');
    let vratila = 0;
    for (let i = 0; i < 1200 && k.stav !== 'omracena'; i++) { b.krok({ sek: k.koule.zije && !k.koule.zpet && dal() < 2.4 }); if (hra.udalosti.includes('vratila')) vratila++; }
    assert.equal(k.stav, 'omracena'); assert.equal(vratila, kolo - 1); assert.equal(hra.sily, LADENI.duch.sily);
  }
});

test('vlnu jde přeskočit s rezervou aspoň půl vteřiny, a kdo stojí, dostane', t => {
  let dobre = 0;
  for (let kdy = 0; kdy < 180; kdy += 2) {
    const { hra, b, k } = souboj(2, 'vlna');
    while (!k.vlna.zije) b.krok();
    for (let i = 0; i < 240 && k.vlna.zije; i++) b.krok({ skok: i === kdy, drzi: i >= kdy && i < kdy + 12 });
    if (hra.sily === LADENI.duch.sily) dobre++;
  }
  assert.ok(dobre < 90, 'bez skoku ve správnou chvíli vlna zasáhne');
  assert.ok(dobre / 30 >= 0.5, `okno ${dobre / 30} s`);
  t.diagnostic(`okno na skok: ${(dobre / 30).toFixed(2)} s`);
});

test('jedno seknutí rozbije jednu runu a letící Krkavčici meč neublíží', () => {
  const { hra, b, k } = souboj(1, 'koule', 11, 0); // hrdina stojí rovnou pod ní
  Object.assign(k, { stav: 'leti', cas: 0 }); k.od.copy(k.poz); k.kam.copy(k.poz);
  for (let i = 0; i < 60; i++) b.krok({ sek: true });
  assert.equal(hra.runy.filter(r => r.zije).length, 3);
  Object.assign(k, { stav: 'omracena', cas: 0 }); k.koule.zije = false; k.poz.set(11, 0, 0); k.od.copy(k.poz); k.kam.copy(k.poz);
  for (let i = 0; i < 60; i++) b.krok({ sek: true });
  assert.equal(hra.runy.filter(r => r.zije).length, 2);
});

test('k omráčené Krkavčici se dá doběhnout z kteréhokoli rohu a ještě zbude vteřina', t => {
  let nejdyl = 0;
  for (const [kx, kz] of [[11, 0], [9, 8], [9, -7], [-2, 10], [-2, -10]]) for (const x of [-12, 12]) for (const z of [-12.6, 12.6]) {
    const { hra, b, k } = souboj(1, 'koule', x, z), p = hra.obr.temeno, v = new Vector3();
    Object.assign(k, { stav: 'omracena', cas: 0 }); k.poz.set(kx, 0, kz); k.od.copy(k.poz); k.kam.copy(k.poz);
    let i = 0;
    for (; hra.runy[0].zije && i < 600; i++) { const q = b.pakaKe(v.set(kx, p.pul.y, kz).applyMatrix4(p.m)); b.krok({ x: q.x, y: q.y, sek: q.d < 2.5 }); }
    nejdyl = Math.max(nejdyl, i / 60);
  }
  assert.ok(nejdyl < BOJ.omracena - 1, `${nejdyl} s`);
  t.diagnostic(`okno na doběhnutí: nejdelší cesta ${nejdyl.toFixed(1)} z ${BOJ.omracena} s`);
});

test('kolo oživí jen kostrče na temeni', () => {
  const { hra, b, k } = souboj(1, 'koule');
  for (const q of hra.kostrci) q.zije = false;
  Object.assign(k, { stav: 'zasazena', cas: 0 });
  for (let i = 0; i < 60 * 3; i++) b.krok();
  assert.deepEqual(hra.kostrci.map(q => q.zije && !q.kolo).filter(Boolean), []);
  assert.equal(hra.kostrci.filter(q => q.zije).length, 2);
});

test('kdo v souboji jen stojí, nevyhraje, ale o mech ani o rozbité runy nepřijde', () => {
  const { hra, b, k } = souboj(2, 'koule', 0, 2);
  for (let i = 0; i < 120 * 60; i++) b.krok();
  assert.ok(!hra.konec && hra.pady > 1);
  assert.deepEqual([hra.mech, k.kolo, hra.runy.filter(r => r.zije).length], [MECH.temeno, 2, 2]);
});

test('na druhé koleno se dá skočit, kdykoli je níž', () => {
  for (const z of [-12, -9.3, -6]) for (let t = 0; t < 9; t += 0.15) {
    const hra = vytvorHru(), b = bot(hra), { h, obr } = hra, P = obr.cast.kolenoP, L = obr.cast.kolenoL;
    hra.naMech(MECH.koleno);
    const niz = cas => { obr.cas = cas; obr.poza(); return L.position.y < P.position.y; };
    if (!niz(t + 1.2) || !niz(t)) continue; // níž musí být i při dopadu
    h.poz.set(11, 0.05, z).applyMatrix4(P.matrixWorld); h.opora = h.poz.y;
    b.cekejNaZem();
    // Hráč drží jen směr do strany. Nad kolenem pustí.
    for (let i = 0; i < 6 || h.stav === 'vzduch'; i++) b.krok({ ...(h.poz.x < L.position.x - 9 ? b.pakaKe(new Vector3(h.poz.x + 5, 0, h.poz.z)) : {}), skok: i === 0, drzi: true });
    assert.equal(hra.pady, 0, `spadl: t ${t.toFixed(2)}, z ${z}`);
  }
});

test('přes šev dvou stejně vysokých říms se dá přejít tam i zpátky', () => {
  for (const [mech, cast, v, u, z1, z2] of [[MECH.koleno, 'kolenoL', 0, -9.5, 2, -9], [MECH.rameno, 'trup', 63.9, -27, -7, -11]])
    for (const [od, kam] of [[z1, z2], [z2, z1]]) for (let t = 0; t < 9; t++) {
      const hra = vytvorHru(), b = bot(hra), cil = [cast, ZADY, [u, v, kam]];
      hra.naMech(mech);
      hra.obr.cas = t; hra.obr.poza();
      postav(b, hra, [cast, ZADY, [u, v, od]]); b.cekejNaZem();
      for (let i = 0; i < 240 && b.paka(cil).d > 0.5; i++) b.krok(b.paka(cil));
      assert.ok(b.paka(cil).d <= 0.5 && !hra.pady, `${cast}: z ${od} na ${kam} v čase ${t} nedošel`);
    }
});

test('kamení: kdo leze rovně, dostane, a kdo uhýbá, projde', () => {
  const hra = vytvorHru(), b = bot(hra), { h, obr } = hra;
  hra.naMech(MECH.koleno);
  postav(b, hra, ['kolenoL', ZADY, [0, 0, -9]]); b.cekejNaZem();
  let ran = 0;
  for (let i = 0; i < 400; i++) { b.krok({ y: 1 }); if (h.stav === 'leze' && hra.udalosti.includes('rana')) ran++; }
  assert.ok(ran >= 1, 'kamení nikdy netrefí');
  assert.equal(obr.plochy.filter(p => p.kameny).length, 2);
});

test('za každým úkrytem je dost velký stín, kam se hrdina vejde, a vedle něj oko vidí', t => {
  const mapa = [];
  const mista = [...UKRYTY.map(([cast, x, z]) => ({ cast, strana: ZADY, y: 3.75, oko: 'paze', x: [x - 6, x - 1.1], z: [-5.5, 5.5] })),
    { cast: 'hlava', strana: CELEM, y: 4.05, oko: 'tvar', x: [-5, -1.6], z: [-19.4, -14.5] },   // pod pyskem
    { cast: 'hlava', strana: CELEM, y: 4.05, oko: 'tvar', x: [-11, -8.8], z: [-19.4, -14.5] }]; // za klem
  for (const { cast, strana, y, oko, x: [x1, x2], z: [z1, z2] } of mista) {
    const hra = vytvorHru(), b = bot(hra), { h, obr } = hra;
    if (oko === 'tvar') hra.naMech(MECH.tlama);
    const plocha = obr.plochy.find(p => p.oko === oko && p.cast === obr.cast[cast]);
    const stuj = (x, z) => { h.poz.copy(b.svet([cast, strana, [x, y, z]])); h.stav = 'zem'; h.na = plocha; h.opora = h.poz.y; };
    for (let i = 0; i < 600; i++) { stuj(x2, 0.5 * (z1 + z2)); hra.oko.stav = 'klid'; hra.oko.cas = 0; b.krok(); } // hlava se otočí
    let stin = 0, svetlo = 0;
    for (let x = x1; x <= x2; x += 0.2) for (let z = z1; z <= z2; z += 0.2) { stuj(x, z); hra.oko.stav = 'klid'; hra.oko.cas = 0; b.krok(); if (hra.oko.vidi) svetlo++; else stin++; }
    mapa.push((stin * 0.04).toFixed(1));
    assert.ok(stin * 0.04 > 2 && svetlo > 0, `${cast} ${x2}: stín ${(stin * 0.04).toFixed(1)} m²`);
  }
  t.diagnostic('stíny m²: ' + mapa.join(' '));
});

test('před okem se na volném místě nedá stát', () => {
  const hra = vytvorHru(), b = bot(hra);
  hra.naMech(MECH.rameno);
  postav(b, hra, ['pazeP', ZADY, [-8, 3.7, 0]]);
  for (let i = 0; i < 12 * 60 && !hra.pady; i++) b.krok();
  assert.equal(hra.pady, 1);
});

test('z dlaně k obličeji doletí skoro každý, kdo jen drží dopředu a mezerník', t => {
  let doletel = 0, celkem = 0;
  for (const rozbeh of [48, 54, 60]) for (let zpozdeni = 0; zpozdeni < 540; zpozdeni += 60) {
    const hra = vytvorHru(), b = bot(hra);
    hra.naMech(MECH.dlan);
    for (let i = 0; i < 480 + zpozdeni; i++) b.krok({});
    for (let i = 0; i < rozbeh; i++) b.krok({ y: 1 });
    b.krok({ y: 1, skok: true, drzi: true });
    for (let i = 0; i < 900 && hra.mech < MECH.tlama && !hra.pady; i++) b.krok({ y: 1, drzi: true, skok: hra.h.stav === 'zem' });
    celkem++; if (hra.mech === MECH.tlama) doletel++;
  }
  t.diagnostic(`doletělo ${doletel} z ${celkem}`);
  assert.ok(doletel / celkem > 0.85, `${doletel} z ${celkem}`);
});

test('výdech z tlamy vynese na obočí toho, kdo do něj skočí a drží mezerník', () => {
  for (const doprava of [15, 35, 90]) for (const faze of [0.2, 1.5, 3]) for (let zpozdeni = 0; zpozdeni < 360; zpozdeni += 90) {
    const hra = vytvorHru(), b = bot(hra), { h, obr } = hra;
    hra.naMech(MECH.tlama);
    for (let i = 0; i < 60 + zpozdeni; i++) b.krok();
    postav(b, hra, ['hlava', CELEM, [-10, 4, -17]]); hra.trasa = obr.trasa.findIndex(u => u.mech === MECH.tlama) + 1; b.krok();
    while (Math.abs(obr.cas % 6 - faze) > 0.02) { hra.oko.stav = 'klid'; hra.oko.cas = 0; b.krok(); }
    b.krok({ x: 1, skok: true, drzi: true });
    for (let i = 0; i < 500 && h.stav === 'vzduch'; i++) {
      const nahore = obr.cast.hlava.worldToLocal(h.poz.clone()).y > 25;
      b.krok({ x: i < doprava ? 1 : nahore ? -1 : 0, drzi: true });
    }
    assert.equal(hra.mech, MECH.oboci, `doprava ${doprava}, fáze ${faze}, zpoždění ${zpozdeni}`);
  }
});

test('síť těla je celá platná: žádná nulová normála ani neplatná poloha', async () => {
  const { dily, sit } = await import('../src/telo.js');
  for (const D of dily(vytvorObra())) {
    const { position: p, normal: n } = sit(D.d, D.meze, D.krok * 1.6, D.barva).attributes;
    for (let i = 0; i < p.count; i++) {
      assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)), D.jmeno);
      assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.99, D.jmeno + ': normála');
    }
  }
});

test('kůže nezasahuje tam, kde hrdina stojí nebo leze, a chodí se po jejím vršku', async () => {
  const { dily } = await import('../src/telo.js'), obr = vytvorObra(), D = dily(obr), v = new Vector3(), w = new Vector3();
  // V klidové póze a jen proti dílu, na kterém plocha visí: ostatní díly se vůči ní hýbou.
  const chyby = [];
  for (const p of obr.plochy) {
    if (p.volna || ['roh', 'telo', 'zebro'].includes(p.typ)) continue; // žebra a obratle v klidu zajíždějí do těla schválně
    const rodic = D.find(d => d.cast === p.cast) ?? D.find(d => d.cast === p.cast.parent);
    if (!rodic) continue;
    const m = rodic.cast.userData.klid.clone().invert().multiply(p.cast.userData.klid).multiply(p.mistni), { x, y, z } = p.pul;
    for (let i = -4; i <= 4; i++) for (const k of [0.1, 0.6, 1.2, 1.7]) {
      if (p.typ === 'liana') v.set(i / 4 * x * 0.8, (k - 0.9) * y, -0.45); else v.set(i / 4 * Math.max(0, x - 0.4), y + k, -z * 0.5);
      const d = rodic.d(...w.copy(v).applyMatrix4(m).toArray());
      if (d < -0.05) chyby.push(`${p.typ} na ${p.cast.name}: ${d.toFixed(2)} v ${w.toArray().map(q => q.toFixed(1))}`);
    }
  }
  assert.deepEqual(chyby, []);
  // Vršky, po kterých se chodí bez římsy: kůže je přesně v rovině kvádru.
  for (const [jmeno, body] of [['pazeP', [[-10, 0], [-22, 4], [-30, -4]]], ['predloktiP', [[-5, 0], [-16, 4], [-28, -4]]], ['chodidloP', [[-5.5, -10], [5.5, 5]]]]) {
    const q = D.find(d => d.jmeno === jmeno), vrsek = obr.plochy.find(p => p.typ === 'telo' && p.cast === q.cast), y = vrsek.pul.y + vrsek.mistni.elements[13];
    for (const [x, z] of body) { assert.ok(q.d(x, y - 0.12, z) < 0, `${jmeno} díra v ${x}, ${z}`); assert.ok(q.d(x, y + 0.02, z) > 0, `${jmeno} vyčnívá v ${x}, ${z}`); }
  }
});

test('během rozhledu kamery pěst ani kostrči hrdinu neohrozí', () => {
  const hra = vytvorHru(), stoj = { x: 0, y: 0, skok: false, drzi: false, sek: false, dopredu: new Vector3(0, 0, 1) };
  hra.naMech(MECH.zada);
  hra.h.poz.set(0, hra.obr.zada.pul.y + 0.1, 0).applyMatrix4(hra.obr.zada.m); // na římsu, po které pěst buší
  hra.rozhled = true;
  for (let i = 0; i < 60 * 10; i++) { hra.krok(1 / 60, stoj); assert.ok(!hra.udalosti.includes('placnuti') && !hra.udalosti.includes('rana')); }
  assert.equal(hra.ruka.stav, 'klid'); assert.equal(hra.h.stav, 'zem'); assert.equal(hra.pady, 0);
  hra.rozhled = false;
  let buchla = false;
  for (let i = 0; i < 60 * 8 && !buchla; i++) { hra.krok(1 / 60, stoj); buchla = hra.udalosti.includes('placnuti'); }
  assert.ok(buchla, 'po rozhledu pěst zase buší');
});
