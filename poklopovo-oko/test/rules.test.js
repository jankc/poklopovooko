import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NASTAVENI as N, DRUHY, VLNY, POZICE_JABLEK,
  novaHra, krok, seknuti, dosazitelny, vyskaNepritele, stredNepritele, stredHrdiny, vyskySedi, rekni,
} from '../src/rules.js';

const DT = 1 / 60;
const nic = { smer: 0, utok: false };

// Čistá hra: vlny nepřicházejí samy, ať jsou testy předvídatelné.
function nova() {
  const s = novaHra();
  s.dalsiVlnaV = Infinity;
  s.spawnyVlny = [];
  return s;
}

// Nechá uběhnout `sekundy` pevnými kroky s jedním a týmž vstupem hráče.
function kroky(stav, sekundy, vstup = nic) {
  for (let i = 0, n = Math.round(sekundy / DT); i < n; i++) krok(stav, DT, [vstup]);
}

// Nepřítel ve stejném tvaru, jaký dělá prichod() v rules.js. `extra` přebije pole.
let cislo = 1000;
function pridej(s, druh, x, extra = {}) {
  const d = DRUHY[druh];
  const n = {
    id: cislo++, druh, x,
    smer: x > 0 ? -1 : 1,                       // jde ke stromu
    zivot: d.zivot,
    odhozDo: 0, odhozSmer: 0,
    kousneV: 0,
    strelbaV: s.cas + (d.strilicKazdych ?? 0),
    ...extra,
  };
  s.neprately.push(n);
  return n;
}

// Hrdina, který se v testu o seknutí nesmí nechat zranit dotykem ani rozhodit jablkem.
function hrdinaSeknuti(x = -1.2, smer = 1) {
  const s = nova();
  const h = s.hraci[0];
  h.x = x;
  h.smer = smer;
  h.srdce = N.srdceNaStart;
  h.nezranitelnyDo = Infinity;
  return { s, h };
}

// --- 1. pohyb ---

test('hrdina jde doprava a doleva podle vstupu a otáčí se', () => {
  const s = nova();
  const h = s.hraci[0];
  const x0 = h.x;
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.ok(Math.abs(h.x - (x0 + N.rychlostHrace * DT)) < 1e-9);
  assert.equal(h.smer, 1);
  krok(s, DT, [{ smer: -1, utok: false }]);
  assert.ok(Math.abs(h.x - x0) < 1e-9);
  assert.equal(h.smer, -1);
});

for (const strana of [1, -1]) {
  test(`hrdina nevyjede za dráhu (${strana > 0 ? 'doprava' : 'doleva'})`, () => {
    const s = nova();
    s.hraci[0].srdce = N.srdceNaStart;                 // bažina ho cestou neskládá
    kroky(s, 3, { smer: strana, utok: false });
    assert.equal(s.hraci[0].x, strana * N.draha);
  });
}

test('nepřátelé jdou po stromu, ne po hrdinovi', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = -4; h.srdce = N.srdceNaStart;                  // hrdina je za nepřítelem, dál od stromu
  const n = pridej(s, 'kostrc', -3);
  kroky(s, 0.5);
  assert.ok(Math.abs(n.x - (-3 + DRUHY.kostrc.rychlost * 0.5)) < 1e-6);
});

// --- 2. seknutí ---

// [popis, x hrdiny, směr, vzdálenost nepřítele PŘED hrdinou (záporná = za zády), zasáhne?]
const seknutiPripady = [
  ['před hrdinou (doprava)', -1.2, 1, 0.8, true],
  ['před hrdinou (doleva)', 1, -1, 0.8, true],
  ['těsně v dosahu', -1.2, 1, N.dosahSeknuti - 0.05, true],
  ['těsně za dosahem', -1.2, 1, N.dosahSeknuti + 0.05, false],
  ['za zády', 0, 1, -1.0, false],
  ['těsně za zády', 0, 1, -0.1, false],
  ['za zády při pohledu doleva', 0, -1, -1.0, false],
];
for (const [popis, x, smer, rozdil, zasah] of seknutiPripady) {
  test(`seknutí ${zasah ? 'zasáhne' : 'nezasáhne'} nepřítele ${popis}`, () => {
    const { s, h } = hrdinaSeknuti(x, smer);
    const n = pridej(s, 'kostrc', h.x + smer * rozdil);
    krok(s, DT, [{ smer: 0, utok: true }]);
    assert.equal(n.zivot, DRUHY.kostrc.zivot - (zasah ? 1 : 0));
  });
}

test('druhé seknutí dřív než po prodlevě se neprovede', () => {
  const { s, h } = hrdinaSeknuti();
  const n = pridej(s, 'kostrc', h.x + 0.4, { zivot: 5 });
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 4);
  kroky(s, N.prodlevaSeknuti / 2);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(n.zivot, 4);
});

test('po uplynutí prodlevy jde seknout znovu', () => {
  const { s, h } = hrdinaSeknuti();
  const n = pridej(s, 'kostrc', h.x + 0.4, { zivot: 5 });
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

// --- 3. strom ---

test('nepřítel u kmene ubírá stromu život každých prodlevaKousnuti', () => {
  const s = nova();
  pridej(s, 'kostrc', N.polomerKmene - 0.2);
  krok(s, DT, [nic]);
  assert.equal(s.zivotStromu, N.zivotStromu - 1);
  kroky(s, N.prodlevaKousnuti - 0.2);
  assert.equal(s.zivotStromu, N.zivotStromu - 1);
  kroky(s, 0.4);
  assert.equal(s.zivotStromu, N.zivotStromu - 2);
});

test('nepřítel mimo polomerKmene strom neničí, dokud k němu nedojde', () => {
  const s = nova();
  pridej(s, 'kostrc', N.polomerKmene + 1);
  kroky(s, 0.5);
  assert.equal(s.zivotStromu, N.zivotStromu);
  kroky(s, 1.5);
  assert.ok(s.zivotStromu < N.zivotStromu);
});

test('pád stromu ukončí hru, ztráta všech srdcí ne', () => {
  const s = nova();
  s.zivotStromu = 1;
  pridej(s, 'kostrc', N.polomerKmene - 0.2);
  krok(s, DT, [nic]);
  assert.equal(s.zivotStromu, 0);
  assert.equal(s.konec, true);
});

test('po konci hry krok už stav nemění', () => {
  const s = nova();
  s.zivotStromu = 1;
  pridej(s, 'kostrc', N.polomerKmene - 0.2);
  krok(s, DT, [nic]);
  const pred = structuredClone(s);
  krok(s, DT, [{ smer: 1, utok: true }]);
  assert.deepEqual(s, pred);
});

// --- 4. duch je letec ---

test('vyskaNepritele(): pozemní má pevnou výšku, duch ji plynule ztrácí blížením ke kmeni', () => {
  const d = DRUHY.duch;
  assert.equal(vyskaNepritele({ druh: 'kostrc', x: 3 }, 0), DRUHY.kostrc.vyska);
  assert.equal(vyskaNepritele({ druh: 'jelen', x: 0.1 }, 0), DRUHY.jelen.vyska);
  for (const strana of [1, -1]) {
    const v = x => vyskaNepritele({ druh: 'duch', x: strana * x }, 0);
    assert.equal(v(N.prichod), d.vyska);                // daleko: plná výška
    assert.equal(v(d.klesaOd), d.vyska);
    assert.equal(v(N.polomerKmene), 0);                 // u kmene: zem
    assert.equal(v(0), 0);
    assert.ok(Math.abs(v((N.polomerKmene + d.klesaOd) / 2) - d.vyska / 2) < 1e-9);
    let predtim = Infinity;
    for (let x = d.klesaOd; x > N.polomerKmene + 0.01; x -= 0.05) {
      assert.ok(v(x) < predtim, `x = ${x}`);            // mezi tím ostře klesá
      predtim = v(x);
    }
  }
});

test('vyskaNepritele() ducha závisí jen na poloze, ne na čase', () => {
  const n = { druh: 'duch', x: 1.5 };
  assert.equal(vyskaNepritele(n, 0), vyskaNepritele(n, 123));
});

test('dosazitelny(): pozemní vždy, duch jen když je dost nízko (výška pod 0,9)', () => {
  assert.equal(dosazitelny({ druh: 'kostrc', x: 3 }, 5), true);
  assert.equal(dosazitelny({ druh: 'jelen', x: 3 }, 5), true);
  assert.equal(dosazitelny({ druh: 'duch', x: N.prichod }, 5), false);
  assert.equal(dosazitelny({ druh: 'duch', x: 2 }, 5), false);                   // výška 1,1
  assert.equal(dosazitelny({ druh: 'duch', x: 1.2 }, 5), true);                  // výška 0,45
  assert.equal(dosazitelny({ druh: 'duch', x: N.polomerKmene }, 5), true);
});

test('duch letí vysoko a klesá, až se blíží ke kmeni', () => {
  // Měří se poloha, ne čas: kdyby se čekal pevný počet vteřin, test by padal
  // při každé změně rychlosti ducha, i když pravidlo zůstalo stejné.
  const s = nova();
  const n = pridej(s, 'duch', N.prichod);
  kroky(s, 0.2);
  assert.equal(vyskaNepritele(n, s.cas), DRUHY.duch.vyska);   // daleko = plná výška
  assert.equal(dosazitelny(n, s.cas), false);

  let predchozi = vyskaNepritele(n, s.cas);
  for (let i = 0; i < 60 * 30 && Math.abs(n.x) > N.polomerKmene + 0.05; i++) {
    kroky(s, DT);
    const ted = vyskaNepritele(n, s.cas);
    assert.ok(ted <= predchozi, 'duch nesmí po cestě ke kmeni stoupat');
    predchozi = ted;
  }
  assert.ok(vyskaNepritele(n, s.cas) < DRUHY.duch.vyska);
  assert.equal(dosazitelny(n, s.cas), true);                  // u kmene = dole
});

test('duch daleko od kmene nejde seknout ze země, ve výskoku ano; u kmene i ze země', () => {
  // [x hrdiny, jeho výška nad zemí, zasáhne?] — duch stojí 0,8 před hrdinou
  for (const [x, y, zasah] of [[2, 0, false], [2, 0.5, true], [-0.4, 0, true]]) {
    const { s, h } = hrdinaSeknuti(x, 1);
    h.y = y;
    const n = pridej(s, 'duch', h.x + 0.8);
    krok(s, DT, [{ smer: 0, utok: true }]);
    assert.equal(n.zivot, DRUHY.duch.zivot - (zasah ? 1 : 0), `x ${x}, y ${y}`);
  }
});

test('duch daleko od kmene neubližuje stromu, u kmene ano', () => {
  const s = nova();
  pridej(s, 'duch', N.prichod);
  kroky(s, 0.5);
  assert.equal(s.zivotStromu, N.zivotStromu);

  const t = nova();
  pridej(t, 'duch', N.polomerKmene - 0.2);
  kroky(t, 0.5);
  assert.ok(t.zivotStromu < N.zivotStromu);
});

test('vysoko letící duch neubližuje hrdinovi, nízký ano', () => {
  for (const [duchX, hracX, srdce] of [
    [N.prichod - 3.6, 2.3, N.srdceNaStart],              // x 2,6: plná výška
    [1.6, 1.3, N.srdceNaStart - 1],                      // výška 0,78
  ]) {
    const s = nova();
    s.jablka.forEach(j => { j.zraleOd = Infinity; });    // jablko ať srdce nevrací
    const h = s.hraci[0];
    h.x = hracX;
    pridej(s, 'duch', duchX);
    kroky(s, 0.5);
    assert.equal(h.srdce, srdce, `duch na ${duchX}`);
  }
});

// --- 4b. svislý rozměr: skok ---

test('seknutí ve výskoku dosáhne výš: stredNepritele, stredHrdiny a vyskySedi', () => {
  const duch = { druh: 'duch', x: 3 };
  const h = { y: 0 };
  assert.equal(stredNepritele(duch, 0), DRUHY.duch.vyska + DRUHY.duch.polovicniVyska);
  assert.equal(stredHrdiny(h), N.vyskaHrdiny / 2);
  assert.equal(vyskySedi(duch, h, 0), false);
  h.y = 0.5;
  assert.equal(vyskySedi(duch, h, 0), true);
  assert.equal(vyskySedi({ druh: 'kostrc', x: 3 }, { y: 0 }, 0), true);
});

test('skok ze země dá hrdinovi vzlet, vystoupá zhruba na skokRychlost²/2g a spadne zpět na zem', () => {
  const s = nova();
  const h = s.hraci[0];
  krok(s, DT, [{ smer: 0, utok: false, skok: true }]);
  assert.ok(h.vy > 0);
  assert.ok(h.y > 0);
  let nejvys = h.y;
  for (let i = 0; i < 2 * 60; i++) {
    krok(s, DT, [nic]);
    nejvys = Math.max(nejvys, h.y);
    if (h.y === 0) break;
  }
  const ocekavano = N.skokRychlost ** 2 / (2 * N.gravitace);
  assert.ok(Math.abs(nejvys - ocekavano) < 0.1, `výška ${nejvys}`);
  assert.equal(h.y, 0);
  assert.equal(h.vy, 0);
});

test('bez skoku hrdina zůstává na zemi', () => {
  const s = nova();
  kroky(s, 1);
  assert.equal(s.hraci[0].y, 0);
  assert.equal(s.hraci[0].vy, 0);
});

test('druhý skok ve vzduchu nic neudělá', () => {
  const s = nova();
  const h = s.hraci[0];
  krok(s, DT, [{ smer: 0, utok: false, skok: true }]);
  kroky(s, 0.2);
  assert.ok(h.y > 0);
  const vyOcekavano = h.vy - N.gravitace * DT;           // jen gravitace, žádný nový vzlet
  krok(s, DT, [{ smer: 0, utok: false, skok: true }]);
  assert.ok(Math.abs(h.vy - vyOcekavano) < 1e-9);
});

test('nepřítel na zemi neublíží hrdinovi, který je ve výskoku dost vysoko', () => {
  const { s, h } = sDotykem();
  s.jablka.forEach(j => { j.zraleOd = Infinity; });
  h.y = 1.19;                                            // těsně pod vrcholem skoku
  krok(s, DT, [nic]);
  assert.equal(h.srdce, N.srdceNaStart);

  const t = sDotykem();                                  // stejně, ale na zemi
  krok(t.s, DT, [nic]);
  assert.equal(t.h.srdce, N.srdceNaStart - 1);
});

test('jelenova střela mine hrdinu ve výskoku a na zemi ho zasáhne', () => {
  const vyska = DRUHY.jelen.vyska * 0.8;                 // jak ji jelen vystřelí
  for (const [y, srdce] of [[1.2, N.srdceNaStart], [0, N.srdceNaStart - 1]]) {
    const s = nova();
    const h = s.hraci[0];
    h.x = 2;                                             // mimo dosah jablek
    h.y = y;
    s.strely.push({ id: 1, x: 2.55, smer: -1, vyska });
    kroky(s, 0.5);
    assert.equal(s.strely.length, 0, `y ${y}: střela proletěla`);
    assert.equal(h.srdce, srdce, `y ${y}`);
  }
});

// --- 5. jelen ---

for (const strana of [1, -1]) {
  test(`jelen se zastaví na zastavNa a dál nejde (${strana > 0 ? 'zprava' : 'zleva'})`, () => {
    const s = nova();
    const n = pridej(s, 'jelen', strana * N.prichod);
    kroky(s, 5);
    const x = n.x;
    assert.ok(Math.abs(x) <= DRUHY.jelen.zastavNa);
    assert.ok(Math.abs(x) > DRUHY.jelen.zastavNa - 0.1);
    kroky(s, 3);
    assert.equal(n.x, x);
  });
}

test('jelen střílí každých strilicKazdych směrem ke stromu', () => {
  const k = DRUHY.jelen.strilicKazdych;
  const s = nova();
  pridej(s, 'jelen', DRUHY.jelen.zastavNa);
  const videne = new Set();
  const casy = [];
  for (let i = 0; i < 5 * 60; i++) {
    krok(s, DT, [nic]);
    for (const st of s.strely) {
      if (videne.has(st.id)) continue;
      videne.add(st.id);
      casy.push(s.cas);
      assert.equal(st.smer, -1);
    }
  }
  assert.equal(casy.length, 2);
  assert.ok(Math.abs(casy[0] - k) < 0.05);
  assert.ok(Math.abs(casy[1] - casy[0] - k) < 0.05);
});

test('střela letí rychlostí rychlostStrely', () => {
  const s = nova();
  s.strely.push({ id: 1, x: 3.5, smer: -1, vyska: 1 });
  kroky(s, 0.2);
  assert.ok(Math.abs(s.strely[0].x - (3.5 - N.rychlostStrely * 0.2)) < 1e-6);
});

// --- 6. střela, kmen a hrdina ---

test('kmen zastaví střelu, hrdina za ním není zasažen', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = -1; h.srdce = N.srdceNaStart;                      // plná srdce: jablko ho nerozhodí
  s.strely.push({ id: 1, x: 1.5, smer: -1, vyska: 1 });
  kroky(s, 1.5);
  assert.equal(s.strely.length, 0);
  assert.equal(h.srdce, N.srdceNaStart);
});

test('střela zasáhne hrdinu v dráze a ubere mu srdce', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = 2;                                             // mimo dosah jablek
  s.strely.push({ id: 1, x: 3.5, smer: -1, vyska: 1 });
  kroky(s, 0.5);
  assert.equal(s.strely.length, 0);
  assert.equal(h.srdce, N.srdceNaStart - 1);
});

// --- 7. bažina ---

test('v bažině se hrdina hýbe rychlostVBazine, mimo ni rychlostHrace', () => {
  for (const strana of [1, -1]) {
    const s = nova();
    const h = s.hraci[0];
    h.x = strana * (N.bazinaOd + 0.2);
    const x0 = h.x;
    krok(s, DT, [{ smer: strana, utok: false }]);
    assert.ok(Math.abs(h.x - (x0 + strana * N.rychlostVBazine * DT)) < 1e-9);
  }
  const s = nova();
  s.hraci[0].x = N.bazinaOd - 0.4;
  const x0 = s.hraci[0].x;
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.ok(Math.abs(s.hraci[0].x - (x0 + N.rychlostHrace * DT)) < 1e-9);
});

test('bažina ubírá srdce každých bazinaKazdych, i když je hrdina nezranitelný', () => {
  for (const strana of [1, -1]) {
    const s = nova();
    const h = s.hraci[0];
    h.x = strana * (N.bazinaOd + 0.6);
    h.srdce = N.srdceNaStart;
    h.nezranitelnyDo = Infinity;
    kroky(s, N.bazinaKazdych - 0.1);
    assert.equal(h.srdce, N.srdceNaStart);
    kroky(s, 0.3);
    assert.equal(h.srdce, N.srdceNaStart - 1);
    kroky(s, N.bazinaKazdych);
    assert.equal(h.srdce, N.srdceNaStart - 2);
  }
});

test('mimo bažinu srdce neubývá', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = N.bazinaOd - 0.1;
  kroky(s, 3 * N.bazinaKazdych);
  assert.equal(h.srdce, N.srdceNaStart);
});

// --- 8. srdce a sražení ---

// Hrdina mimo dosah jablek, přes něj se k stromu blíží kostrč.
function sDotykem() {
  const s = nova();
  const h = s.hraci[0];
  h.x = 2;
  const n = pridej(s, 'kostrc', h.x + 0.3);
  return { s, h, n };
}

test('dotyk nepřítele ubere srdce a zapne nezranitelnost', () => {
  const { s, h } = sDotykem();
  krok(s, DT, [nic]);
  assert.equal(h.srdce, N.srdceNaStart - 1);
  assert.ok(Math.abs(h.nezranitelnyDo - (s.cas + N.nesmrtelnostPoZasahu)) < 1e-9);
});

test('během nezranitelnosti další dotyk srdce neubere', () => {
  const { s, h, n } = sDotykem();
  krok(s, DT, [nic]);
  kroky(s, N.nesmrtelnostPoZasahu - 0.2);
  assert.ok(Math.abs(n.x - h.x) <= N.dosahDotyku);     // nepřítel opravdu dotírá
  assert.equal(h.srdce, N.srdceNaStart - 1);
});

test('po skončení nezranitelnosti dotyk srdce znovu ubere', () => {
  const { s, h } = sDotykem();
  krok(s, DT, [nic]);
  kroky(s, N.nesmrtelnostPoZasahu + 0.3);
  assert.equal(h.srdce, N.srdceNaStart - 2);
});

test('nepřítel neublíží hrdinovi za sebou ani mimo dosahDotyku', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = 2;
  pridej(s, 'kostrc', h.x - 0.3);                      // jde ke stromu, hrdina je za ním
  kroky(s, 0.5);
  assert.equal(h.srdce, N.srdceNaStart);

  const t = nova();
  t.hraci[0].x = 2;
  pridej(t, 'kostrc', 2 + N.dosahDotyku + 0.1);        // hrdina mu stojí v cestě, ale dál
  krok(t, DT, [nic]);
  assert.equal(t.hraci[0].srdce, N.srdceNaStart);
});

test('ztráta posledního srdce hru neukončí: hrdina leží a neovládá se', () => {
  const { s, h } = sDotykem();
  h.srdce = 1;
  krok(s, DT, [nic]);
  assert.equal(h.srdce, 0);
  assert.equal(s.konec, false);
  assert.ok(Math.abs(h.leziDo - (s.cas + N.srazenNa)) < 1e-9);
  const x0 = h.x;
  kroky(s, 1, { smer: 1, utok: true });
  assert.equal(h.x, x0);
  assert.equal(h.srdce, 0);
});

test('po srazenNa se hrdina zvedne s jedním srdcem, nezranitelný a ovladatelný', () => {
  const { s, h } = sDotykem();
  h.srdce = 1;
  krok(s, DT, [nic]);
  kroky(s, h.leziDo - s.cas - 0.2);
  assert.equal(h.srdce, 0);                            // ještě leží
  kroky(s, 0.4);
  assert.equal(h.srdce, 1);
  assert.ok(h.nezranitelnyDo > s.cas);
  const x0 = h.x;
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.ok(h.x > x0);
});

test('hrdina sražený v bažině se zvedne s jedním srdcem (bažina ho nesmí hned složit znovu)', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = N.bazinaOd + 0.6;
  h.srdce = 1;
  kroky(s, N.bazinaKazdych + 0.1);
  assert.equal(h.srdce, 0);                            // bažina ho složila
  assert.ok(h.leziDo > s.cas);
  kroky(s, h.leziDo - s.cas + 0.1);
  assert.equal(h.srdce, 1);
  assert.ok(s.cas >= h.leziDo);
});

// --- 9. jablka ---

test('nová hra: jablka visí na POZICE_JABLEK a jsou zralá', () => {
  const s = novaHra();
  assert.equal(s.jablka.length, POZICE_JABLEK.length);
  assert.ok(s.jablka.every(j => j.zraleOd === 0));
});

test('hrdina s 1 srdcem u kmene sní obě zralá jablka (1 → 3) a obě dozrají za dorustJablka', () => {
  const s = nova();
  const h = s.hraci[0];
  h.x = 0;
  h.srdce = 1;
  kroky(s, 0.1);
  assert.equal(h.srdce, 1 + POZICE_JABLEK.length);
  for (const j of s.jablka) {
    assert.ok(j.zraleOd >= N.dorustJablka && j.zraleOd <= s.cas + N.dorustJablka);
  }
  h.srdce = 1;
  kroky(s, N.dorustJablka - 0.5);
  assert.equal(h.srdce, 1);                            // ještě nedozrála
  kroky(s, 1);
  assert.equal(h.srdce, 1 + POZICE_JABLEK.length);     // dozrála obě
});

test('jablko hrdina nevezme mimo dosahJablka ani s plnými srdci (i přímo u kmene)', () => {
  for (const [x, srdce] of [
    [N.dosahJablka + 0.1, 1],
    [1, N.srdceNaStart],
    [0, N.srdceNaStart],
  ]) {
    const s = nova();
    s.hraci[0].x = x;
    s.hraci[0].srdce = srdce;
    kroky(s, 1);
    assert.equal(s.hraci[0].srdce, srdce);
    assert.ok(s.jablka.every(j => j.zraleOd === 0));
  }
});

test('jablko doplní srdce jen do srdceNaStart, ne nad něj', () => {
  const s = nova();
  s.hraci[0].x = N.dosahJablka - 0.1;
  s.hraci[0].srdce = N.srdceNaStart - 1;
  kroky(s, 0.5);
  assert.equal(s.hraci[0].srdce, N.srdceNaStart);
  assert.equal(s.jablka.filter(j => j.zraleOd === 0).length, POZICE_JABLEK.length - 1);
});

test('hrdina na startu (plná srdce) si jablka neutrhne', () => {
  const s = nova();
  kroky(s, 1);
  assert.equal(s.hraci[0].srdce, N.srdceNaStart);
  assert.ok(s.jablka.every(j => j.zraleOd === 0));
});

// --- 10. duše ---

for (const druh of Object.keys(DRUHY)) {
  test(`zabitý ${druh} nechá tolik duší, kolik má DRUHY.${druh}.duse`, () => {
    const { s, h } = hrdinaSeknuti();
    pridej(s, druh, h.x + 0.8, { zivot: 1 });
    krok(s, DT, [{ smer: 0, utok: true }]);
    assert.equal(s.neprately.length, 0);
    assert.equal(s.duse.length, DRUHY[druh].duse);
  });
}

function sDuseNaHraci() {
  const s = nova();
  s.duse.push({ id: 1, x: s.hraci[0].x, vzniklo: s.cas });
  return s;
}

test('duši nejde sebrat dřív než po prodlevě sběru, i když na ní hrdina stojí', () => {
  const s = sDuseNaHraci();
  kroky(s, N.prodlevaSberu - 0.1);
  assert.equal(s.skore, 0);
  assert.equal(s.duse.length, 1);
});

test('po prodlevě se duše sebere a zvýší skóre', () => {
  const s = sDuseNaHraci();
  kroky(s, N.prodlevaSberu + 0.1);
  assert.equal(s.skore, 1);
  assert.equal(s.duse.length, 0);
});

test('duše blíž než dosahSberu se sebere, dál ne', () => {
  const blizko = nova();
  blizko.duse.push({ id: 1, x: blizko.hraci[0].x + N.dosahSberu - 0.05, vzniklo: 0 });
  kroky(blizko, N.prodlevaSberu + 0.1);
  assert.equal(blizko.skore, 1);

  const daleko = nova();
  daleko.duse.push({ id: 1, x: daleko.hraci[0].x + N.dosahSberu + 0.05, vzniklo: 0 });
  kroky(daleko, N.prodlevaSberu + 0.5);
  assert.equal(daleko.skore, 0);
  assert.equal(daleko.duse.length, 1);
});

test('nesebraná duše zmizí po zivotDuse', () => {
  const s = nova();
  s.duse.push({ id: 1, x: N.draha, vzniklo: s.cas });  // hrdina je daleko
  kroky(s, N.zivotDuse - 0.1);
  assert.equal(s.duse.length, 1);
  kroky(s, 0.3);
  assert.equal(s.duse.length, 0);
  assert.equal(s.skore, 0);
});

// --- 11. vlny ---

test('první vlna začne až po dalsiVlnaV', () => {
  const s = novaHra();
  kroky(s, s.dalsiVlnaV - 0.1);
  assert.equal(s.vlna, -1);
  assert.equal(s.neprately.length + s.spawnyVlny.length, 0);
  kroky(s, 0.2);
  assert.equal(s.vlna, 0);
  assert.equal(s.neprately.length + s.spawnyVlny.length, VLNY[0].spawny.length);
  assert.equal(s.hlaska.text, VLNY[0].hlaska);
});

test('spawn z vlny přijde v daný čas jako nepřítel svého druhu', () => {
  const s = nova();
  s.vlna = 0;
  s.spawnyVlny.push({ druh: 'jelen', kdy: 1 });
  kroky(s, 0.9);
  assert.equal(s.neprately.length, 0);
  kroky(s, 0.2);
  assert.equal(s.neprately.length, 1);
  assert.equal(s.neprately[0].druh, 'jelen');
  assert.equal(s.neprately[0].zivot, DRUHY.jelen.zivot);
});

for (const [kdy, priprav] of [
  ['jsou na place nepřátelé', s => pridej(s, 'kostrc', 5)],
  ['jsou nevyčerpané spawny', s => s.spawnyVlny.push({ druh: 'kostrc', kdy: Infinity })],
]) {
  test(`další vlna nezačne, dokud ${kdy}`, () => {
    const s = nova();
    s.vlna = 0;
    s.vlnaDobehla = true;
    s.dalsiVlnaV = 0;                                  // jinak by už byla na řadě
    priprav(s);
    kroky(s, 5);
    assert.equal(s.vlna, 0);
  });
}

test('po vyčištění vlny je pauza prodlevaMeziVlnami a pak začne další', () => {
  const s = nova();
  s.vlna = 0;
  kroky(s, N.prodlevaMeziVlnami - 0.3);
  assert.equal(s.vlna, 0);
  kroky(s, 0.6);
  assert.equal(s.vlna, 1);
});

// Poslední vlna je vyčištěná: jeden krok a přijde Poklop (jinak nic nechtěného).
function sFinale() {
  const s = nova();
  s.vlna = VLNY.length - 1;
  krok(s, DT, [nic]);
  const poklop = s.neprately[0];
  poklop.kousneV = Infinity;                           // strom ať neřeší, dokud to test nechce
  return { s, poklop };
}

function postav(n, x) {
  n.x = x;
  n.smer = x > 0 ? -1 : 1;
}

test('po vyčištění poslední vlny přijde Poklop a oko, výhra ještě ne', () => {
  const s = nova();
  s.vlna = VLNY.length - 1;
  krok(s, DT, [nic]);
  assert.equal(s.finale, true);
  assert.equal(s.vyhra, false);
  assert.equal(s.neprately.length, 1);
  assert.equal(s.neprately[0].druh, 'poklop');
  assert.equal(s.neprately[0].zivot, DRUHY.poklop.zivot);
  assert.equal(s.oko.faze, 'klid');
  assert.ok(Math.abs(s.oko.do - (s.cas + N.okoKlid)) < 1e-9);
});

test('výhra je až po smrti Poklopa', () => {
  const { s, poklop } = sFinale();
  const h = s.hraci[0];
  h.x = -3; h.smer = 1;
  h.nezranitelnyDo = Infinity;
  postav(poklop, -2);
  poklop.zivot = 1;
  kroky(s, 1);                                         // oko je v klidu, Poklop žije
  assert.equal(s.vyhra, false);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(s.neprately.length, 0);
  assert.equal(s.duse.length, DRUHY.poklop.duse);
  krok(s, DT, [nic]);
  assert.equal(s.vyhra, true);
});

test('výhra nenastane, dokud v poslední vlně zbývá nepřítel, ani před poslední vlnou', () => {
  const s = nova();
  s.vlna = VLNY.length - 1;
  pridej(s, 'kostrc', 5);
  kroky(s, 1);
  assert.equal(s.vyhra, false);

  const t = nova();
  t.vlna = VLNY.length - 2;
  kroky(t, 1);
  assert.equal(t.vyhra, false);
});

test('po výhře krok už stav nemění', () => {
  const { s, poklop } = sFinale();
  const h = s.hraci[0];
  h.x = -3; h.smer = 1;
  h.nezranitelnyDo = Infinity;
  postav(poklop, -2);
  poklop.zivot = 1;
  krok(s, DT, [{ smer: 0, utok: true }]);
  krok(s, DT, [nic]);
  assert.equal(s.vyhra, true);
  const pred = structuredClone(s);
  krok(s, DT, [{ smer: 1, utok: true }]);
  assert.deepEqual(s, pred);
});

// --- 13. Poklop a oko ---

test('oko cyklí klid → varování → dívá se → klid podle okoKlid, okoVarovani, okoDiva', () => {
  const { s, poklop } = sFinale();
  postav(poklop, 5);                                   // hrdina je na druhé straně stromu
  const prechody = [];
  let faze = s.oko.faze, od = s.cas;
  for (let i = 0; i < 12 * 60; i++) {
    krok(s, DT, [nic]);
    if (s.oko.faze !== faze) { prechody.push([faze, s.cas - od]); faze = s.oko.faze; od = s.cas; }
  }
  const ocekavano = [['klid', N.okoKlid], ['varovani', N.okoVarovani], ['diva', N.okoDiva], ['klid', N.okoKlid]];
  assert.deepEqual(prechody.slice(0, 4).map(([f]) => f), ocekavano.map(([f]) => f));
  prechody.slice(0, 4).forEach(([, trvani], i) => {
    assert.ok(Math.abs(trvani - ocekavano[i][1]) < 2 * DT, `fáze ${i}: ${trvani}`);
  });
  // Cyklus se opakuje donekonečna. Nekontroluje se, jaká fáze je ve dvanácté
  // vteřině — to by padalo při každé změně délek, i když pravidlo platí dál.
  const poradi = ['klid', 'varovani', 'diva'];
  prechody.forEach(([f], i) => {
    assert.equal(f, poradi[i % 3], `přechod ${i} má být ${poradi[i % 3]}`);
  });
});

test('oko je null, dokud Poklop nepřišel', () => {
  const s = nova();
  assert.equal(s.oko, null);
  kroky(s, 1);
  assert.equal(s.oko, null);
});

// Hrdina mimo dosah jablek a bažiny, na dosah seknutí k Kostrči před ním.
function sOkem(faze) {
  const { s, poklop } = sFinale();
  postav(poklop, 5);
  s.oko = { faze, do: s.cas + 100 };
  const h = s.hraci[0];
  h.x = -3; h.smer = 1;
  const kostrc = pridej(s, 'kostrc', -2.2);
  return { s, h, kostrc, poklop };
}

test('během dívání pohyb ubere srdce a neprovede se, druhý hned nic nebere', () => {
  const { s, h } = sOkem('diva');
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.equal(h.srdce, N.srdceNaStart - 1);
  assert.equal(h.x, -3);
  krok(s, DT, [{ smer: -1, utok: false }]);
  assert.equal(h.srdce, N.srdceNaStart - 1);           // nezranitelnost
  assert.equal(h.x, -3);
});

test('během dívání seknutí ubere srdce a neprovede se', () => {
  const { s, h, kostrc } = sOkem('diva');
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(h.srdce, N.srdceNaStart - 1);
  assert.equal(kostrc.zivot, DRUHY.kostrc.zivot);
  assert.equal(h.sekalOd, -99);
});

test('během dívání hrdina s prázdným vstupem o srdce nepřijde', () => {
  const { s, h } = sOkem('diva');
  kroky(s, 1.5);
  assert.equal(h.srdce, N.srdceNaStart);
});

test('přistižený hrdina je omámený omameni: vstup nic nedělá, i když oko přejde do klidu', () => {
  const { s, h, kostrc } = sOkem('diva');
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.equal(h.srdce, N.srdceNaStart - 1);
  assert.ok(Math.abs(h.omamenDo - (s.cas + N.omameni)) < 1e-9);
  s.oko = { faze: 'klid', do: s.cas + 100 };           // Poklop se už nedívá
  kroky(s, N.omameni - 0.1, { smer: 1, utok: true, skok: true });
  assert.equal(h.x, -3);
  assert.equal(h.y, 0);
  assert.equal(h.sekalOd, -99);
  assert.equal(kostrc.zivot, DRUHY.kostrc.zivot);
  kroky(s, 0.2);                                       // omámení vypršelo
  krok(s, DT, [{ smer: 1, utok: false }]);
  assert.ok(h.x > -3);
});

for (const faze of ['klid', 'varovani']) {
  test(`v ${faze} se hrdina hýbe i seká normálně a nikdo ho netrestá`, () => {
    const { s, h, kostrc } = sOkem(faze);
    krok(s, DT, [{ smer: 1, utok: true }]);
    assert.ok(Math.abs(h.x - (-3 + N.rychlostHrace * DT)) < 1e-9);
    assert.equal(kostrc.zivot, DRUHY.kostrc.zivot - 1);
    assert.equal(h.srdce, N.srdceNaStart);
  });
}

test('během dívání Poklop stojí a nekouše strom ani nedotírá na hrdinu, jinak ano', () => {
  for (const [faze, stoji] of [['diva', true], ['klid', false]]) {
    const s = sOkem(faze).s;
    const poklop = s.neprately.find(n => n.druh === 'poklop');
    s.neprately = [poklop];                            // jen Poklop
    poklop.kousneV = 0;
    const h = s.hraci[0];
    h.x = 2;                                           // Poklop mu jde přímo vstříc
    postav(poklop, 2.3);
    kroky(s, 0.5);
    assert.equal(h.srdce === N.srdceNaStart, stoji, `hrdina ${faze}`);

    const t = sOkem(faze).s;
    const p2 = t.neprately.find(n => n.druh === 'poklop');
    t.neprately = [p2];
    p2.kousneV = 0;
    postav(p2, 3);                                     // zatím daleko od kmene
    const x0 = p2.x;
    kroky(t, 1.5);
    assert.equal(p2.x === x0, stoji, `pohyb ${faze}`);
    postav(p2, 1.2);                                   // u kmene, v dosahu kousnutí
    kroky(t, 1.5);
    assert.equal(t.zivotStromu === N.zivotStromu, stoji, `strom ${faze}`);
  }
});

test('Poklop se po zásahu neodhodí, Kostrč ano', () => {
  const { s, poklop, kostrc } = sOkem('klid');
  const h = s.hraci[0];
  h.nezranitelnyDo = Infinity;
  postav(poklop, -1.5);
  krok(s, DT, [{ smer: 0, utok: true }]);
  assert.equal(poklop.zivot, DRUHY.poklop.zivot - 1);
  assert.equal(poklop.odhozDo, 0);
  assert.equal(poklop.odhozSmer, 0);
  assert.ok(kostrc.odhozDo > s.cas);
  kroky(s, 0.3);
  assert.equal(poklop.x, -1.5);
});

test('do Poklopa jde seknout z větší dálky než do Kostrče (polomer), ale ne dál než dosah + polomer', () => {
  const r = DRUHY.poklop.polomer;
  for (const [druh, rozdil, zasah] of [
    ['kostrc', N.dosahSeknuti + 0.5, false],
    ['poklop', N.dosahSeknuti + 0.5, true],
    ['poklop', N.dosahSeknuti + r + 0.05, false],
  ]) {
    const { s, h } = hrdinaSeknuti(-3, 1);
    const n = pridej(s, druh, h.x + rozdil, { kousneV: Infinity });
    krok(s, DT, [{ smer: 0, utok: true }]);
    assert.equal(n.zivot, DRUHY[druh].zivot - (zasah ? 1 : 0), `${druh} ${rozdil}`);
  }
});

test('rekni() nastaví hlášku na trvani a ta po čase zmizí', () => {
  const s = nova();
  rekni(s, 'Ahoj', 2);
  assert.deepEqual(s.hlaska, { text: 'Ahoj', do: s.cas + 2 });
  rekni(s, 'Znovu');
  assert.equal(s.hlaska.do, s.cas + 4);
  kroky(s, 4.1);
  assert.equal(s.hlaska, null);
});

// --- 12. chybějící vstup ---

test('prázdné vstupy znamenají žádný vstup: hra nespadne a hrdina stojí', () => {
  const s = nova();
  const x0 = s.hraci[0].x;
  assert.doesNotThrow(() => {
    for (let i = 0; i < 60; i++) krok(s, DT, []);
  });
  assert.equal(s.hraci[0].x, x0);
});

// --- 14. NPC parťák ---
//
// Parťák se řídí vnitřní funkcí npcVstup(), která se neexportuje, takže se
// testuje jen přes krok(). Hráč v těchhle testech nedělá nic (prázdný vstup).

const SESTAVA_S_PARTAKEM = [{ postava: 'luke' }, { postava: 'anabeth', npc: true }];

// Hra pro člověka (slot 0, vlevo) a parťáka (slot 1, vpravo). Vlny samy nechodí.
function sPartakem(postava = 'anabeth') {
  const s = novaHra([{ postava: 'luke' }, { postava, npc: true }]);
  s.dalsiVlnaV = Infinity;
  s.spawnyVlny = [];
  return s;
}

// Nepřítel, který stojí na místě, dokud ho něco neodhodí: nikam nejde ani nekouše.
const stoji = { odhozDo: Infinity };

test('novaHra() bez argumentu: jeden hráč, Luke, vlevo od stromu, ne NPC', () => {
  const s = novaHra();
  assert.equal(s.hraci.length, 1);
  assert.equal(s.hraci[0].x, -1.2);
  assert.equal(s.hraci[0].postava, 'luke');
  assert.equal(s.hraci[0].npc, false);
});

test('novaHra() se sestavou: slot 0 vlevo, slot 1 vpravo a označený jako NPC', () => {
  const s = novaHra(SESTAVA_S_PARTAKEM);
  assert.equal(s.hraci.length, 2);
  assert.equal(s.hraci[0].x, -1.2);
  assert.equal(s.hraci[0].npc, false);
  assert.equal(s.hraci[1].x, 1.2);
  assert.equal(s.hraci[1].postava, 'anabeth');
  assert.equal(s.hraci[1].npc, true);
});

for (const postava of ['luke', 'anabeth']) {
  test(`parťák (${postava}) si sám poradí s Kostrčem, který přijde zprava`, () => {
    const s = sPartakem(postava);
    const hrac = s.hraci[0];
    const x0 = hrac.x;
    pridej(s, 'kostrc', N.prichod);
    for (let i = 0; i < 20 * 60 && s.neprately.length; i++) krok(s, DT, [nic]);
    assert.equal(s.neprately.length, 0);
    assert.equal(s.duse.length, DRUHY.kostrc.duse);      // zabitý, ne jen zmizelý
    assert.equal(hrac.x, x0);                            // člověk nehnul prstem
  });
}

test('parťák nejde za npcAzK, ani když je cíl dál', () => {
  const s = sPartakem('luke');
  const npc = s.hraci[1];
  // Kostrč mimo dosah seknutí z npcAzK, který nikam nejde.
  const n = pridej(s, 'kostrc', N.npcAzK + N.dosahSeknuti + 0.5, stoji);
  let nejdal = npc.x;
  for (let i = 0; i < 5 * 60; i++) {
    krok(s, DT, [nic]);
    nejdal = Math.max(nejdal, npc.x);
  }
  assert.equal(n.zivot, DRUHY.kostrc.zivot);             // opravdu byl mimo dosah
  assert.ok(nejdal > N.npcAzK - 0.1, `šel k mezi: ${nejdal}`);   // jinak by test nic neměřil
  // krok je diskrétní, takže o jeden krok chůze může mez přeběhnout
  assert.ok(nejdal <= N.npcAzK + N.rychlostNpc * DT + 1e-9, `nejdál x = ${nejdal}`);
});

test('parťák nejde nalevo od kmene za nepřítelem na hráčově straně', () => {
  const s = sPartakem('luke');
  const npc = s.hraci[1];
  const n = pridej(s, 'kostrc', -3, stoji);
  let nejblizKmeni = npc.x;
  for (let i = 0; i < 5 * 60; i++) {
    krok(s, DT, [nic]);
    nejblizKmeni = Math.min(nejblizKmeni, npc.x);
  }
  assert.ok(nejblizKmeni > 0, `nejblíž k nepříteli x = ${nejblizKmeni}`);
  assert.equal(n.zivot, DRUHY.kostrc.zivot);
});

test('strom vydrží s parťákem déle než bez něj', () => {
  // Měří se v okamžiku, kdy bez parťáka strom padne: kolik to je vteřin, na
  // tom nezáleží, hlavně ať jsou kroky v obou hrách stejné.
  const bez = novaHra();
  let kroku = 0;
  while (!bez.konec && kroku < 600 * 60) { krok(bez, DT, [nic]); kroku++; }
  assert.equal(bez.konec, true);

  const s = novaHra(SESTAVA_S_PARTAKEM);
  for (let i = 0; i < kroku; i++) krok(s, DT, [nic]);
  assert.ok(s.zivotStromu > bez.zivotStromu, `s parťákem ${s.zivotStromu}, bez ${bez.zivotStromu}`);
});

test('parťák hru za hráče nevyhraje: s prázdným vstupem pořád prohraje', () => {
  const s = novaHra(SESTAVA_S_PARTAKEM);
  for (let i = 0; i < 600 * 60 && !s.konec && !s.vyhra; i++) krok(s, DT, [nic]);
  assert.equal(s.vyhra, false);
  assert.equal(s.konec, true);
});

test('NPC Anabeth místo seknutí hází sekeru a nepřítel před ní o život přijde', () => {
  const s = sPartakem('anabeth');
  const n = pridej(s, 'kostrc', N.npcAzK + 0.5, { ...stoji, zivot: 5 });
  krok(s, DT, [nic]);
  assert.ok(s.strely.some(st => st.komu === 'nepritel'), 'sekera ve strely');
  assert.equal(n.zivot, 5);                              // ještě letí
  kroky(s, 1);
  assert.ok(n.zivot < 5, `zivot ${n.zivot}`);
});

test('sekera letí rychlostSekery a kmen ji nemaže (letí od stromu pryč)', () => {
  const s = sPartakem('anabeth');
  s.hraci[1].x = N.draha;                                // mimo dosah, ať ji nic nezasáhne
  // U kmene by střelu bez `komu` smazalo; sekeru ne.
  s.strely.push({ id: 1, x: 0.2, smer: 1, vyska: 1, komu: 'nepritel' });
  krok(s, DT, [nic]);
  assert.equal(s.strely.length, 1);
  assert.ok(Math.abs(s.strely[0].x - (0.2 + N.rychlostSekery * DT)) < 1e-9);
});

test('jelenova střela (bez komu) pořád zraní hráče', () => {
  const s = sPartakem();
  s.hraci[0].x = -2;                                     // mimo dosah jablek
  pridej(s, 'jelen', -DRUHY.jelen.zastavNa);
  let strela = null;
  for (let i = 0; i < 5 * 60 && !strela; i++) { krok(s, DT, [nic]); strela = s.strely[0]; }
  assert.ok(strela, 'jelen vystřelil');
  assert.equal(strela.komu, undefined);
  kroky(s, 1);
  assert.equal(s.strely.length, 0);
  assert.equal(s.hraci[0].srdce, N.srdceNaStart - 1);
});

test('jelenovu střelu (bez komu) pořád zastaví kmen', () => {
  const s = sPartakem();
  s.hraci[0].x = 1;                                      // za kmenem, plná srdce
  pridej(s, 'jelen', -DRUHY.jelen.zastavNa);
  let strela = null;
  for (let i = 0; i < 5 * 60 && !strela; i++) { krok(s, DT, [nic]); strela = s.strely[0]; }
  assert.ok(strela, 'jelen vystřelil');
  kroky(s, 1);
  assert.equal(s.strely.length, 0);
  for (const h of s.hraci) assert.equal(h.srdce, N.srdceNaStart);
});

test('když se Poklop dívá, parťák se hýbe i útočí a o srdce nepřijde, člověk za totéž ano', () => {
  const s = sPartakem('luke');
  const [clovek, npc] = s.hraci;
  clovek.x = -3;
  s.oko = { faze: 'diva', do: Infinity };
  pridej(s, 'kostrc', N.prichod - 1);
  const x0 = npc.x;
  kroky(s, 1, { smer: 1, utok: true });                  // vstup patří člověku
  assert.notEqual(npc.x, x0, 'parťák se hnul');
  assert.ok(npc.sekalOd > -99, 'parťák sekl');
  assert.equal(npc.srdce, N.srdceNaStart);
  assert.equal(clovek.srdce, N.srdceNaStart - 1);        // stejný vstup ho přistihl
});

test('NPC nesebere jablko, ani když stojí u kmene s jedním srdcem', () => {
  const s = sPartakem();
  const npc = s.hraci[1];
  npc.x = 0;
  npc.srdce = 1;
  kroky(s, 1.5);
  assert.equal(npc.srdce, 1);
  assert.ok(s.jablka.every(j => j.zraleOd === 0));
});

// Nepřítel, který ke stromu došel, stojí právě na poloměru kmene a kouše.
// Parťák ho musí vidět jako cíl — jinak stojí kousek od něj a dívá se.
test('parťák se pustí i do nepřítele, který už stojí u kmene a kouše', () => {
  for (const postava of ['luke', 'anabeth']) {
    const s = sPartakem(postava);
    const kostrc = pridej(s, 'kostrc', N.polomerKmene);   // došel, kouše
    const strom0 = s.zivotStromu;
    kroky(s, 6);
    assert.ok(kostrc.zivot < DRUHY.kostrc.zivot || !s.neprately.includes(kostrc),
      `${postava} jako parťák nepřítele u kmene zasáhl`);
    assert.ok(s.zivotStromu > strom0 - 6, `${postava}: strom neujídá donekonečna`);
  }
});

test('sekera parťáka nepřeletí na druhou stranu stromu', () => {
  const s = sPartakem('anabeth');
  const npc = s.hraci[1];
  npc.x = 0.4;
  // Cíl těsně napravo od kmene: parťák se otočí doleva a hodí směrem ke stromu.
  pridej(s, 'kostrc', 0.05, stoji);
  let nejvicVlevo = Infinity;
  for (let i = 0; i < Math.round(8 / DT); i++) {
    krok(s, DT, [nic]);
    for (const x of s.strely.filter(t => t.komu === 'nepritel')) {
      nejvicVlevo = Math.min(nejvicVlevo, x.x);
    }
  }
  assert.ok(nejvicVlevo >= 0 || nejvicVlevo === Infinity,
    `sekera zůstala napravo od kmene (nejvíc vlevo ${nejvicVlevo})`);
});

// V prohlížeči není snímkování pevné, takže odhoz urazí při každém snímku jinak.
// Nepřítele u kmene nesmí přehodit na druhou stranu ani při nejdelším kroku —
// tam by ho parťák přestal vidět a kousal by dál.
test('odhoz nepřehodí nepřítele u kmene přes kmen, ať je snímkování jakékoliv', () => {
  for (const dt of [1 / 60, 1 / 30, 0.05]) {
    for (const postava of ['luke', 'anabeth']) {
      const s = sPartakem(postava);
      const kostrc = pridej(s, 'kostrc', N.polomerKmene);
      let nejvicVlevo = kostrc.x;
      for (let i = 0, n = Math.round(10 / dt); i < n; i++) {
        krok(s, dt, [nic]);
        if (s.neprately.includes(kostrc)) nejvicVlevo = Math.min(nejvicVlevo, kostrc.x);
      }
      assert.ok(!s.neprately.includes(kostrc), `dt ${dt}, ${postava}: parťák ho dorazil`);
      assert.ok(nejvicVlevo >= N.polomerKmene - 1e-9,
        `dt ${dt}, ${postava}: zůstal na své straně (nejvíc vlevo ${nejvicVlevo})`);
    }
  }
});
