// Pravidla hry: jen čísla. Žádný three.js, žádné DOM.
// Proto jdou spustit testem `node --test` bez prohlížeče — a když se rozbije
// boj, pozná se to dřív, než to uvidí děti.
//
// Souřadnice: strom stojí na x = 0, hraje se po přímce doleva a doprava.

export const NASTAVENI = {
  draha: 4.3,                 // meze pohybu hrdiny
  prichod: 6.2,               // odkud nepřátelé přicházejí (mimo obrazovku)
  bazinaOd: 3.4,              // za touhle hranicí na obou stranách je bažina
  // Dosahy níž se měří k OKRAJI těla: k hodnotě se přičítá `polomer` druhu.
  // Drobní nepřátelé mají polomer 0, takže pro ně platí přímo tahle čísla —
  // jsou vyladěná botem (`node tools/bot.mjs`), ne odhadnutá. Měnit je znamená
  // znovu změřit, jestli jde hra pořád vyhrát.
  polomerKmene: 0.65,         // kam musí nepřítel dojít, aby mohl kousnout

  rychlostHrace: 3.4,
  rychlostVBazine: 1.5,
  bazinaKazdych: 1.6,         // jak často bažina ubere srdce

  dosahSeknuti: 1.05,
  trvaniSeknuti: 0.22,
  prodlevaSeknuti: 0.42,
  dosahDotyku: 0.42,
  nesmrtelnostPoZasahu: 1.2,
  srazenNa: 4,                // jak dlouho hrdina leží, než se zvedne

  dosahSberu: 0.95,
  prodlevaSberu: 0.4,
  zivotDuse: 9,

  srdceNaStart: 3,
  zivotStromu: 12,
  prodlevaKousnuti: 1.2,

  dosahJablka: 1.5,
  dorustJablka: 13,

  rychlostStrely: 5.5,
  prodlevaMeziVlnami: 3.5,

  // Poklopovo oko. Kresba je zepředu a oko se na ní otočit nedá, takže
  // "dívá se" je stav celé hry, ne směr pohledu. Varování musí být dost
  // dlouhé, aby se stihl pustit ovladač — zvuk ve hře zatím není.
  okoKlid: 3.4,
  okoVarovani: 1.2,
  okoDiva: 2.0,
};

/** Druhy nepřátel. `letec` je ve vzduchu a dá se zasáhnout jen při střemhlavu. */
// `polomer` je poloviční šířka těla. U drobných nepřátel je nula a počítá se
// s nimi jako s body — na tom stojí celé vyvážení. Má ho jen Poklop, který je
// přes dva a půl metru široký a jinak by do něj šlo seknout, jen když na něm stojíš.
export const DRUHY = {
  kostrc: { zivot: 2, rychlost: 1.15, duse: 1, vyska: 0, polomer: 0 },
  duch:   { zivot: 2, rychlost: 1.7,  duse: 2, vyska: 1.6, polomer: 0, letec: true,
            stremhlavKazdych: 2.8, stremhlavTrva: 1.0 },
  // Jelen dojde na dostřel a tam se zastaví. Musí zůstat v dosahu hrdiny,
  // jinak by se vlna nedala dohrát — stál by za okrajem dráhy.
  jelen:  { zivot: 3, rychlost: 1.0,  duse: 3, vyska: 1.8, polomer: 0, strelec: true,
            strilicKazdych: 2.3, zastavNa: 3.4 },
  // Poklop se neodhazuje. Při čtrnácti zásazích by ho odhoz odsunul rychleji,
  // než sám jde, a souboj by se změnil v zametání. Je to závod s životem stromu.
  poklop: { zivot: 14, rychlost: 0.5, duse: 8, vyska: 0, polomer: 1.25, boss: true },
};

/** Vlny: [druh, kdy od začátku vlny]. Strana se střídá, ať je to předvídatelné. */
export const VLNY = [
  { hlaska: 'Jdou po stromu, ne po tobě. Drž je dál!',
    spawny: [['kostrc', 0], ['kostrc', 2.0], ['kostrc', 4.0]] },
  { hlaska: 'Pozor, duch! Ve vzduchu ho nesekneš — až když se spustí dolů.',
    spawny: [['kostrc', 0], ['duch', 1.4], ['kostrc', 3.0], ['duch', 5.0]] },
  { hlaska: 'Jelen střílí z očí. Schovej se za kmen!',
    spawny: [['jelen', 0], ['kostrc', 1.6], ['kostrc', 3.2], ['kostrc', 4.8]] },
  { hlaska: 'Do bažiny nelez, ať tě bludičky lákají sebevíc.',
    spawny: [['duch', 0], ['kostrc', 1.2], ['jelen', 2.4], ['kostrc', 3.6], ['duch', 5.0]] },
  { hlaska: 'Poslední vlna. Utrhni si jablko, bude se hodit.',
    spawny: [['kostrc', 0], ['duch', 1.0], ['kostrc', 2.0], ['jelen', 3.0],
             ['kostrc', 4.0], ['duch', 5.2], ['kostrc', 6.2]] },
];

/** Kde na stromě visí jablka (x, y) vůči kmeni. */
export const POZICE_JABLEK = [[-0.6, 3.4], [0.9, 3.0]];

let dalsiId = 1;
const id = () => dalsiId++;
const vzdalenost = (a, b) => Math.abs(a - b);

export function novaHra() {
  return {
    cas: 0,
    konec: false,
    vyhra: false,
    skore: 0,
    zivotStromu: NASTAVENI.zivotStromu,
    hraci: [novyHrac(-1.2)],
    neprately: [],
    strely: [],
    duse: [],
    jablka: POZICE_JABLEK.map((_, i) => ({ id: id(), misto: i, zraleOd: 0 })),
    vlna: -1,                   // -1 = ještě nezačala první
    vlnaDobehla: false,
    finale: false,              // přišel už Poklop?
    oko: null,                  // { faze: 'klid'|'varovani'|'diva', do }
    dalsiVlnaV: 1.5,
    spawnyVlny: [],             // co z téhle vlny ještě nepřišlo
    spawnuCelkem: 0,
    hlaska: null,               // { text, do }
  };
}

function novyHrac(x) {
  return {
    id: id(), x, smer: 1,
    srdce: NASTAVENI.srdceNaStart,
    sekalOd: -99,
    nezranitelnyDo: 0,
    leziDo: 0,                  // dokud leží, neovládá se
    bazinaOd: null,             // kdy naposled bažina ubrala
  };
}

/** Postup právě probíhajícího seknutí: 0 až 1, jinak null. */
export function seknuti(hrac, cas) {
  const t = (cas - hrac.sekalOd) / NASTAVENI.trvaniSeknuti;
  return t >= 0 && t <= 1 ? t : null;
}

/** Je nepřítel právě dole, kde na něj hrdina dosáhne? */
export function dosazitelny(n, cas) {
  const d = DRUHY[n.druh];
  if (!d.letec) return true;
  return cas < n.stremhlavDo;
}

/** Výška nepřítele nad zemí — letec klesá při střemhlavu. */
export function vyskaNepritele(n, cas) {
  const d = DRUHY[n.druh];
  if (!d.letec) return d.vyska;
  if (cas >= n.stremhlavDo) return d.vyska;
  const t = (n.stremhlavDo - cas) / d.stremhlavTrva;   // 1 → 0 během klesání
  return d.vyska * (0.15 + 0.85 * (1 - Math.sin(t * Math.PI)));
}

export function rekni(stav, text, trvani = 4) {
  stav.hlaska = { text, do: stav.cas + trvani };
}

/**
 * Jeden krok hry.
 * @param stav   stav z novaHra(), mění se na místě
 * @param dt     uplynulý čas v sekundách
 * @param vstupy pole na hráče: { smer: -1|0|1, utok: boolean }
 *
 * `utok` znamená "stiskl právě teď", ne "drží". Ovládání ho pošle jednou
 * za stisk. Prodleva mezi seknutími to jistí i tak, ale držená klávesa
 * nemá sekat donekonečna.
 */
export function krok(stav, dt, vstupy) {
  if (stav.konec || stav.vyhra) return stav;
  const N = NASTAVENI;
  stav.cas += dt;

  if (stav.hlaska && stav.cas > stav.hlaska.do) stav.hlaska = null;

  oko(stav);
  vlny(stav);
  hraci(stav, dt, vstupy);
  nepratele(stav, dt);
  strely(stav, dt);
  sber(stav);

  if (stav.zivotStromu <= 0) { stav.konec = true; rekni(stav, 'Strom padl…', 99); }

  return stav;
}

// --- Poklopovo oko -----------------------------------------------------

/** klid → varování → dívá se → klid. Platí pro celou hru, ne pro jednoho hráče. */
function oko(stav) {
  const N = NASTAVENI;
  if (!stav.oko) return;
  if (stav.cas < stav.oko.do) return;
  const dalsi = { klid: 'varovani', varovani: 'diva', diva: 'klid' };
  const trvani = { klid: N.okoKlid, varovani: N.okoVarovani, diva: N.okoDiva };
  const f = dalsi[stav.oko.faze];
  stav.oko = { faze: f, do: stav.cas + trvani[f] };
  if (f === 'varovani') rekni(stav, 'Otáčí se! Nehýbej se!', N.okoVarovani + N.okoDiva);
}

// --- vlny --------------------------------------------------------------

function vlny(stav) {
  const N = NASTAVENI;

  // přivést, co z běžící vlny dozrálo
  while (stav.spawnyVlny.length && stav.cas >= stav.spawnyVlny[0].kdy) {
    const s = stav.spawnyVlny.shift();
    prichod(stav, s.druh);
  }

  if (stav.spawnyVlny.length || stav.neprately.length) return;   // vlna ještě běží

  if (stav.vlna >= 0 && stav.vlna < VLNY.length - 1 && !stav.vlnaDobehla) {
    stav.vlnaDobehla = true;
    stav.dalsiVlnaV = stav.cas + N.prodlevaMeziVlnami;
    rekni(stav, `Vlna ${stav.vlna + 1} odražená. Dýchej.`, 2.5);
    return;
  }
  if (stav.vlna === VLNY.length - 1) {
    if (!stav.finale) {                               // Poklop přichází sám
      stav.finale = true;
      prichod(stav, 'poklop');
      stav.oko = { faze: 'klid', do: stav.cas + NASTAVENI.okoKlid };
      rekni(stav, 'Poklop. Když se na tebe podívá, stůj!', 6);
      return;
    }
    stav.vyhra = true;
    rekni(stav, 'Ubránil jsi strom!', 99);
    return;
  }
  if (stav.cas < stav.dalsiVlnaV) return;

  stav.vlna += 1;
  stav.vlnaDobehla = false;
  const v = VLNY[stav.vlna];
  stav.spawnyVlny = v.spawny.map(([druh, kdy]) => ({ druh, kdy: stav.cas + kdy }));
  rekni(stav, v.hlaska, 5);
}

function prichod(stav, druh) {
  const d = DRUHY[druh];
  const zleva = stav.spawnuCelkem % 2 === 0;
  stav.spawnuCelkem += 1;
  stav.neprately.push({
    id: id(), druh,
    x: zleva ? -NASTAVENI.prichod : NASTAVENI.prichod,
    smer: zleva ? 1 : -1,
    zivot: d.zivot,
    odhozDo: 0, odhozSmer: 0,
    kousneV: 0,
    strelbaV: stav.cas + (d.strilicKazdych ?? 0),
    stremhlavDo: 0,
    dalsiStremhlav: stav.cas + (d.stremhlavKazdych ?? 0),
  });
}

// --- hráči -------------------------------------------------------------

function hraci(stav, dt, vstupy) {
  const N = NASTAVENI;
  stav.hraci.forEach((h, i) => {
    // Sražený hrdina leží a neovládá se. Až čas vyprší, zvedne se s jedním
    // srdcem — nezemře nadobro, jinak by půlku hry jen koukal.
    if (h.srdce <= 0) {
      if (stav.cas < h.leziDo) return;
      h.srdce = 1;
      h.nezranitelnyDo = stav.cas + N.nesmrtelnostPoZasahu;
      // Bez tohohle by sražení v bažině nikdy neskončilo: starý čas by byl
      // dávno za limitem a hrdina by o srdce přišel hned ve chvíli zvednutí.
      h.bazinaOd = stav.cas;
    }

    const v = vstupy[i] ?? { smer: 0, utok: false };

    // Poklop se dívá: kdo se pohne nebo sekne, přijde o srdce — a ten pohyb
    // se stejně neprovede. Kdyby se provedl, srdce by si hráč koupil jako
    // vstupenku k volnému bušení. Seknutí rozjeté při varování se netrestá.
    if (stav.oko?.faze === 'diva') {
      if (v.smer !== 0 || v.utok) ubliz(stav, h);
      return;
    }

    const vBazine = Math.abs(h.x) > N.bazinaOd;

    if (v.smer !== 0) {
      h.smer = v.smer;
      h.x += v.smer * (vBazine ? N.rychlostVBazine : N.rychlostHrace) * dt;
      h.x = Math.max(-N.draha, Math.min(N.draha, h.x));
    }

    // Bažina ubírá, dokud v ní hrdina stojí. Bludičky ho tam lákají, ale
    // zůstat se v ní nevyplatí.
    if (vBazine) {
      if (h.bazinaOd === null) h.bazinaOd = stav.cas;
      if (stav.cas - h.bazinaOd >= N.bazinaKazdych) {
        h.bazinaOd = stav.cas;
        ubliz(stav, h, true);
      }
    } else h.bazinaOd = null;

    if (v.utok && stav.cas - h.sekalOd >= N.prodlevaSeknuti) {
      h.sekalOd = stav.cas;
      for (const n of stav.neprately) {
        if (!dosazitelny(n, stav.cas)) continue;      // letec vysoko se netrefí
        const r = DRUHY[n.druh].polomer;
        const rozdil = (n.x - h.x) * h.smer;          // kladné = před hrdinou
        // Jen dopředu, ale počítá se okraj těla, ne střed — jinak by Poklop
        // šel seknout, jen když na něm hrdina stojí.
        if (rozdil + r > 0 && rozdil - r < N.dosahSeknuti) {
          n.zivot -= 1;
          if (!DRUHY[n.druh].boss) {                  // boss se neodhazuje
            n.odhozDo = stav.cas + 0.18;
            n.odhozSmer = h.smer;
          }
        }
      }
    }

    // Jablko doplní jen to, co hrdina ztratil — nad výchozí počet srdcí ne.
    // Jinak si hned na startu utrhne obě a jablka ve hře nic neznamenají.
    if (vzdalenost(h.x, 0) < N.dosahJablka && h.srdce < N.srdceNaStart) {
      const j = stav.jablka.find(j => stav.cas >= j.zraleOd);
      if (j) { j.zraleOd = stav.cas + N.dorustJablka; h.srdce += 1; rekni(stav, 'Jablko. Jedno srdce zpátky.', 2); }
    }
  });
}

function ubliz(stav, h, zBaziny = false) {
  if (!zBaziny && stav.cas < h.nezranitelnyDo) return false;
  h.srdce -= 1;
  h.nezranitelnyDo = stav.cas + NASTAVENI.nesmrtelnostPoZasahu;
  if (h.srdce <= 0) srazen(stav, h);
  return true;
}

/** Hrdinu to složí k zemi. Zvedne se v hraci() až vyprší leziDo. */
function srazen(stav, h) {
  h.leziDo = stav.cas + NASTAVENI.srazenNa;
  h.srdce = 0;
  rekni(stav, 'Vstávej! Strom to sám neubrání.', 3);
}

// --- nepřátelé ---------------------------------------------------------

function nepratele(stav, dt) {
  const N = NASTAVENI;

  for (const n of stav.neprately) {
    if (n.zivot <= 0) continue;
    const d = DRUHY[n.druh];

    if (stav.cas < n.odhozDo) { n.x += n.odhozSmer * 3.2 * dt; continue; }

    if (d.letec && stav.cas >= n.dalsiStremhlav) {
      n.stremhlavDo = stav.cas + d.stremhlavTrva;
      n.dalsiStremhlav = stav.cas + d.stremhlavKazdych;
    }

    if (d.strelec) {
      if (vzdalenost(n.x, 0) > d.zastavNa) {          // ještě přichází
        n.smer = Math.sign(0 - n.x) || n.smer;
        n.x += n.smer * d.rychlost * dt;
      } else if (stav.cas >= n.strelbaV) {            // na místě: střílí
        n.strelbaV = stav.cas + d.strilicKazdych;
        stav.strely.push({ id: id(), x: n.x, smer: n.smer, vyska: d.vyska * 0.8 });
      }
      continue;
    }

    // Letec ve výšce je neškodný. Ublížit může jen při střemhlavu — tedy
    // přesně tehdy, kdy na něj hrdina dosáhne. Jinak by byl nezasažitelný
    // a zároveň nebezpečný, což je na nic.
    const muzeUblizit = dosazitelny(n, stav.cas);

    // k hrdinovi, který stojí v cestě, jinak ke stromu
    const prekazka = muzeUblizit && stav.oko?.faze !== 'diva' && stav.hraci.find(h =>
      h.srdce > 0 && vzdalenost(h.x, n.x) <= N.dosahDotyku + d.polomer &&
      Math.sign(h.x - n.x) === n.smer);

    if (prekazka) {
      if (ubliz(stav, prekazka)) { n.odhozDo = stav.cas + 0.25; n.odhozSmer = -n.smer; }
      continue;
    }

    // Když se Poklop dívá, sám stojí a nikomu neubližuje — stejné pravidlo
    // férovosti jako u ducha: nebezpečný je jen tehdy, kdy se dá něco dělat.
    if (stav.oko?.faze === 'diva' && d.boss) continue;

    if (vzdalenost(n.x, 0) > N.polomerKmene + d.polomer) {
      n.smer = Math.sign(0 - n.x) || n.smer;
      n.x += n.smer * d.rychlost * dt;
    } else if (muzeUblizit && stav.cas >= n.kousneV) { // došel ke kmeni a kouše
      n.kousneV = stav.cas + N.prodlevaKousnuti;
      stav.zivotStromu -= 1;
      if (stav.zivotStromu === 3) rekni(stav, 'Strom to dlouho nevydrží!', 3);
    }
  }

  for (const n of stav.neprately) {
    if (n.zivot > 0) continue;
    const kolik = DRUHY[n.druh].duse;
    for (let i = 0; i < kolik; i++) {
      stav.duse.push({ id: id(), x: n.x + (i - (kolik - 1) / 2) * 0.35, vzniklo: stav.cas });
    }
  }
  stav.neprately = stav.neprately.filter(n => n.zivot > 0);
}

// --- střely ------------------------------------------------------------

function strely(stav, dt) {
  const N = NASTAVENI;
  stav.strely = stav.strely.filter(s => {
    s.x += s.smer * N.rychlostStrely * dt;
    if (Math.abs(s.x) > N.prichod + 1) return false;
    // Kmen střelu zastaví — proto se za něj dá schovat.
    if (vzdalenost(s.x, 0) < N.polomerKmene * 0.55) return false;
    const zasah = stav.hraci.find(h => h.srdce > 0 && vzdalenost(h.x, s.x) < 0.5);
    if (zasah) { ubliz(stav, zasah); return false; }
    return true;
  });
}

// --- duše --------------------------------------------------------------

function sber(stav) {
  const N = NASTAVENI;
  stav.duse = stav.duse.filter(d => {
    const stari = stav.cas - d.vzniklo;
    if (stari > N.zivotDuse) return false;
    if (stari < N.prodlevaSberu) return true;        // chvíli ji musí být vidět
    const sberac = stav.hraci.find(h => h.srdce > 0 && vzdalenost(h.x, d.x) < N.dosahSberu);
    if (sberac) { stav.skore += 1; return false; }
    return true;
  });
}
