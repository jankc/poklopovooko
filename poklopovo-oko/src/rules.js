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

  vyskaHrdiny: 1.8,
  // Výskok 1,62 m. Níž to nejde: aby hrdina přeskočil Kostrče, musí se dostat
  // nad 1,1 m, a při nižším skoku je to okno jen dvě desetiny vteřiny — skok
  // by působil, jako že nefunguje.
  skokRychlost: 7.2,
  gravitace: 16,
  dosahSvisle: 1.15,          // jak daleko nad sebe a pod sebe hrdina dosáhne

  dosahSeknuti: 1.45,
  trvaniSeknuti: 0.22,
  prodlevaSeknuti: 0.42,
  dosahDotyku: 0.42,
  nesmrtelnostPoZasahu: 1.6,
  srazenNa: 4,                // jak dlouho hrdina leží, než se zvedne

  dosahSberu: 0.95,
  prodlevaSberu: 0.4,
  zivotDuse: 9,

  srdceNaStart: 3,
  zivotStromu: 16,
  prodlevaKousnuti: 1.5,

  dosahJablka: 1.5,
  dorustJablka: 13,

  rychlostStrely: 5.5,
  prodlevaMeziVlnami: 3.5,

  // Poklopovo oko. Kresba je zepředu a oko se na ní otočit nedá, takže
  // "dívá se" je stav celé hry, ne směr pohledu. Varování musí být dost
  // dlouhé, aby se stihl pustit ovladač — zvuk ve hře zatím není.
  okoKlid: 3.4,
  okoVarovani: 1.6,
  okoDiva: 2.0,
  omameni: 1.1,               // jak dlouho hrdina po přistižení nic nezmůže

  // NPC parťák. Jeho práce je ZDRŽET, ne uklidit — pomalejší chůze i útok jsou
  // ta hlavní páka na obtížnost, až se hra zkusí na dětech.
  rychlostNpc: 2.4,
  npcProdlevaSeknuti: 1.1,
  // Sekera bere jeden život jako seknutí, zato lítá častěji. Zkoušel jsem místo
  // toho těžší sekeru za dva životy: tím Anabeth začala každého drobného
  // nepřítele skládat jedním hodem, pravá strana byla čistá a hráč tam neměl co
  // dělat. Takhle na Kostrče potřebuje dva hody a občas jí někdo proklouzne.
  npcProdlevaSekery: 1.3,
  npcPost: 1.2,               // kde stojí, když se nic neděje
  // Dál než sem nejde: za 3,4 začíná bažina a parťák, který se v ní utopí,
  // nedrží nic. Jelen se zastavuje na 3,4, takže na něj odsud ještě dosáhne.
  npcAzK: 3.3,
  dohledNpc: 5.5,             // dál po svém cíli ani nevyrazí ani nehodí
  rychlostSekery: 7.0,
};

/** Druhy nepřátel. `letec` je ve vzduchu a dá se zasáhnout jen při střemhlavu. */
// Rychlosti jsou vyladěné botem, ne odhadnuté: při 1,75 vyhraje zkušený hráč
// vždy, průměrný většinou, nepozorný občas a ten, kdo ignoruje Poklopovo oko,
// nikdy. Při 2,05 už nestíhá skoro nikdo. Měnit je znamená znovu změřit.
//
// `polomer` je poloviční šířka těla. U drobných nepřátel je nula a počítá se
// s nimi jako s body — na tom stojí celé vyvážení. Má ho jen Poklop, který je
// přes dva a půl metru široký a jinak by do něj šlo seknout, jen když na něm stojíš.
export const DRUHY = {
  kostrc: { zivot: 2, rychlost: 1.35, duse: 1, vyska: 0,   polovicniVyska: 0.85, polomer: 0 },
  // Duch neklesá na časovač, ale podle toho, jak blízko je ke stromu: musí
  // dolů, aby mohl kousnout, takže se vždycky dá zasáhnout dřív, než uškodí.
  // Časovač tu byl a vytvářel rezonanci s dobou letu — obtížnost celé hry pak
  // visela na setinách jeho rychlosti.
  duch:   { zivot: 2, rychlost: 1.95, duse: 2, vyska: 1.6, polovicniVyska: 0.7,  polomer: 0,
            letec: true, klesaOd: 2.6 },
  // Jelen dojde na dostřel a tam se zastaví. Musí zůstat v dosahu hrdiny,
  // jinak by se vlna nedala dohrát — stál by za okrajem dráhy.
  // Jelen se vznáší nízko, aby na něj hrdina dosáhl ze země, a střílí v úrovni
  // hrudi — tedy tak, že se jeho střela dá přeskočit.
  jelen:  { zivot: 3, rychlost: 0.8,  duse: 3, vyska: 1.0, polovicniVyska: 0.75, polomer: 0, strelec: true,
            strilicKazdych: 2.3, zastavNa: 3.4 },
  // Poklop se neodhazuje. Při čtrnácti zásazích by ho odhoz odsunul rychleji,
  // než sám jde, a souboj by se změnil v zametání. Je to závod s životem stromu.
  poklop: { zivot: 12, rychlost: 0.55, duse: 8, vyska: 0, polovicniVyska: 1.8, polomer: 1.25, boss: true },
};

/** Vlny: [druh, kdy od začátku vlny]. Strana se střídá, ať je to předvídatelné. */
// Rozestupy kolem 2,2 s jsou schválně: nepřítel letí ke stromu asi 4 s, takže
// se občas sejdou dva z opačných stran. Právě ta souběžnost dělá obtížnost,
// když hráč hlídá obě strany sám. Řidší vlny nejsou lehčí, jsou nudné.
export const VLNY = [
  { hlaska: 'Jdou po stromu, ne po tobě. Drž je dál!',
    spawny: [['kostrc', 0], ['kostrc', 2.6], ['kostrc', 5.2]] },
  { hlaska: 'Pozor, duch! Vysoko ho nesekneš — počkej, až klesne ke stromu.',
    spawny: [['kostrc', 0], ['kostrc', 2.2], ['duch', 4.4], ['kostrc', 6.6]] },
  { hlaska: 'Jelen střílí z očí. Schovej se za kmen, nebo to přeskoč!',
    spawny: [['kostrc', 0], ['jelen', 2.2], ['kostrc', 4.2], ['kostrc', 6.4]] },
  { hlaska: 'Do bažiny nelez, ať tě bludičky lákají sebevíc.',
    spawny: [['duch', 0], ['kostrc', 2.0], ['kostrc', 4.0], ['jelen', 6.0],
             ['kostrc', 8.0]] },
  { hlaska: 'Poslední vlna. Utrhni si jablko, bude se hodit.',
    spawny: [['kostrc', 0], ['duch', 1.9], ['kostrc', 3.8], ['jelen', 5.7],
             ['kostrc', 7.6], ['duch', 9.5]] },
];

/** Kde na stromě visí jablka (x, y) vůči kmeni. */
export const POZICE_JABLEK = [[-0.6, 3.4], [0.9, 3.0]];

let dalsiId = 1;
const id = () => dalsiId++;
const vzdalenost = (a, b) => Math.abs(a - b);

/**
 * @param sestava pole na hráče: { postava: 'luke'|'anabeth', npc?: boolean }.
 *
 * Bez argumentu je to pořád hra pro jednoho Luka, jako byla — na tom stojí
 * testy i bot, a není důvod jim to měnit kvůli druhému hráči.
 * Místo u stromu se nerozděluje podle toho, kdo je člověk a kdo NPC: slot 0
 * kryje levou stranu, slot 1 pravou.
 */
export function novaHra(sestava = [{ postava: 'luke' }]) {
  return {
    cas: 0,
    konec: false,
    vyhra: false,
    skore: 0,
    zivotStromu: NASTAVENI.zivotStromu,
    hraci: sestava.map((s, i) => novyHrac(i === 0 ? -1.2 : 1.2, s)),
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

function novyHrac(x, { postava = 'luke', npc = false } = {}) {
  return {
    id: id(), postava, npc,
    x, y: 0, vy: 0, smer: 1,
    srdce: NASTAVENI.srdceNaStart,
    sekalOd: -99,
    nezranitelnyDo: 0,
    omamenDo: 0,                // po přistižení Poklopovým okem
    leziDo: 0,                  // dokud leží, neovládá se
    bazinaOd: null,             // kdy naposled bažina ubrala
  };
}

/** Postup právě probíhajícího seknutí: 0 až 1, jinak null. */
export function seknuti(hrac, cas) {
  const t = (cas - hrac.sekalOd) / NASTAVENI.trvaniSeknuti;
  return t >= 0 && t <= 1 ? t : null;
}

/** Střed těla nepřítele nad zemí — podle toho se měří, jestli na něj hrdina dosáhne. */
export function stredNepritele(n, cas) {
  return vyskaNepritele(n, cas) + DRUHY[n.druh].polovicniVyska;
}

/** Střed těla hrdiny nad zemí. Ve výskoku je výš, a tím dosáhne jinam. */
export function stredHrdiny(h) {
  return h.y + NASTAVENI.vyskaHrdiny / 2;
}

/** Dosáhnou na sebe svisle? Platí pro seknutí i pro to, kdo komu ublíží. */
export function vyskySedi(n, h, cas) {
  return Math.abs(stredNepritele(n, cas) - stredHrdiny(h)) < NASTAVENI.dosahSvisle;
}

/** Je duch dost nízko, aby mohl ublížit? (Zasáhnout se dá i výskokem.) */
export function dosazitelny(n, cas) {
  if (!DRUHY[n.druh].letec) return true;
  return vyskaNepritele(n, cas) < 0.9;
}

/** Výška nepřítele nad zemí. Letec klesá, jak se blíží ke kmeni. */
export function vyskaNepritele(n, cas) {
  const d = DRUHY[n.druh];
  if (!d.letec) return d.vyska;
  const od = NASTAVENI.polomerKmene;
  const podil = (Math.abs(n.x) - od) / (d.klesaOd - od);
  return d.vyska * Math.max(0, Math.min(1, podil));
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
    // Parťák se mezi vlnami SCHVÁLNĚ neléčí. Zkusil jsem mu vracet srdce
    // a přestal padat úplně: pravá strana pak byla celou hru čistá a hráč
    // tam neměl co dělat. Takhle vydrží čtyři vlny bez škrábnutí a v páté
    // se začne hroutit — strana se otevře přesně ve chvíli, kdy má být
    // nejhůř. To není porucha, to je finále.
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
  // Rozfázování první střelby jelenů, ať nepálí všichni naráz. Zlatý řez dává
  // dobře rozprostřené hodnoty a přitom je to předvídatelné, takže testy
  // nepotřebují náhodu.
  const rozfaze = (stav.spawnuCelkem * 0.6180339887) % 1;
  stav.spawnuCelkem += 1;
  stav.neprately.push({
    id: id(), druh,
    x: zleva ? -NASTAVENI.prichod : NASTAVENI.prichod,
    smer: zleva ? 1 : -1,
    zivot: d.zivot,
    odhozDo: 0, odhozSmer: 0,
    kousneV: 0,
    strelbaV: stav.cas + (d.strilicKazdych ?? 0) * (0.5 + rozfaze * 0.8),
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

    const v = h.npc ? npcVstup(stav, h) : (vstupy[i] ?? { smer: 0, utok: false });

    // Oko je spirála, tedy hypnóza. Kdo se při pohledu pohne, přijde o srdce
    // A ZŮSTANE chvíli omámený — ten ztracený čas je ten skutečný trest.
    // Bez něj stojí ignorování oka jen srdce, a srdcí je dost.
    //
    // Na NPC spirála neplatí. Není to laskavost: zmrznout je rozhodnutí hráče
    // a trest za ně musí patřit jemu. Parťák, který zmrzne sám od sebe, by
    // hráči bral srdce za něco, co neudělal.
    if (stav.oko?.faze === 'diva' && !h.npc) {
      if ((v.smer !== 0 || v.utok || v.skok) && stav.cas >= h.omamenDo) {
        ubliz(stav, h);
        h.omamenDo = stav.cas + N.omameni;
        rekni(stav, 'Spirála tě chytila!', 1.6);
      }
      return;
    }
    if (stav.cas < h.omamenDo) return;             // ještě omámený

    // skok a pád
    if (v.skok && h.y <= 0) h.vy = N.skokRychlost;
    if (h.vy !== 0 || h.y > 0) {
      h.y += h.vy * dt;
      h.vy -= N.gravitace * dt;
      if (h.y <= 0) { h.y = 0; h.vy = 0; }
    }

    const vBazine = Math.abs(h.x) > N.bazinaOd;

    if (v.smer !== 0) {
      h.smer = v.smer;
      const rychlost = vBazine ? N.rychlostVBazine : (h.npc ? N.rychlostNpc : N.rychlostHrace);
      h.x += v.smer * rychlost * dt;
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

    if (v.utok && stav.cas - h.sekalOd >= prodlevaUtoku(h)) {
      h.sekalOd = stav.cas;
      if (haziSekeru(h)) hodSekeru(stav, h);
      else seknout(stav, h);
    }

    // Jablko doplní jen to, co hrdina ztratil — nad výchozí počet srdcí ne.
    // Jinak si hned na startu utrhne obě a jablka ve hře nic neznamenají.
    // NPC jablka nebere: stojí u kmene celou hru a snědlo by je dřív, než si
    // jich hráč všimne.
    if (!h.npc && vzdalenost(h.x, 0) < N.dosahJablka && h.srdce < N.srdceNaStart) {
      const j = stav.jablka.find(j => stav.cas >= j.zraleOd);
      if (j) { j.zraleOd = stav.cas + N.dorustJablka; h.srdce += 1; rekni(stav, 'Jablko. Jedno srdce zpátky.', 2); }
    }
  });
}

/** Anabeth jako NPC nemá meč na dosah — hází sekeru. Hráčka Anabeth seká. */
function haziSekeru(h) {
  return h.npc && h.postava === 'anabeth';
}

function prodlevaUtoku(h) {
  const N = NASTAVENI;
  if (!h.npc) return N.prodlevaSeknuti;
  return haziSekeru(h) ? N.npcProdlevaSekery : N.npcProdlevaSeknuti;
}

function seknout(stav, h) {
  const N = NASTAVENI;
  for (const n of stav.neprately) {
    // Na ducha ve výšce se dá dosáhnout výskokem — proto se tu měří výšky
    // a ne jen to, jestli zrovna klesá.
    if (!vyskySedi(n, h, stav.cas)) continue;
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

function hodSekeru(stav, h) {
  stav.strely.push({
    id: id(), x: h.x + h.smer * 0.5, smer: h.smer,
    vyska: stredHrdiny(h), komu: 'nepritel',
  });
}

// --- NPC parťák --------------------------------------------------------

/**
 * Mozek parťáka. Drží pravou stranu stromu a dál než na okraj bažiny nejde.
 *
 * Proč jen jednu stranu: bot z `tools/bot.mjs` umí hlídat obě a je tím lepší
 * než jakékoliv dítě — parťák s jeho rozumem by hru odehrál za hráče. Tohle
 * je schválně hloupější. Jeho práce je nepřítele zdržet, ne uklidit.
 *
 * Levá strana je tedy vždycky hráčova a Poklop na ni taky přichází: před ním
 * jde 22 nepřátel a strany se střídají od levé, takže na něj sudé číslo vyjde
 * vždy nalevo. Parťák se s ním proto nikdy nepotká a oko zůstane starost hráče.
 */
function npcVstup(stav, h) {
  const N = NASTAVENI;
  const klid = { smer: 0, utok: false, skok: false };
  if (h.srdce <= 0) return klid;

  // Jen svoje strana. Letec vysoko se ignoruje — sekne se po něm, až klesne.
  //
  // Mez je nula, ne poloměr kmene: nepřítel, který ke stromu došel, se zastaví
  // právě na poloměru a kouše. Kdyby byl pod mezí, parťák by stál kousek od něj
  // a díval se, jak mu strom ujídá před nosem.
  const cil = stav.neprately
    .filter(n => n.zivot > 0 && n.x > 0 &&
                 n.x - h.x < N.dohledNpc && dosazitelny(n, stav.cas))
    .sort((a, b) => a.x - b.x)[0];

  if (!cil) {
    const domu = N.npcPost - h.x;
    return { ...klid, smer: Math.abs(domu) < 0.15 ? 0 : Math.sign(domu) };
  }

  // Otáčení je věc parťáka, ne vstupu: když stojí a seká, `smer` by jinak
  // zůstal z posledního kroku a sekal by do stromu.
  h.smer = Math.sign(cil.x - h.x) || h.smer;

  if (haziSekeru(h)) return { ...klid, utok: true };   // dohodí dál, než dojde

  const rozdil = Math.abs(cil.x - h.x);
  const dosah = N.dosahSeknuti + DRUHY[cil.druh].polomer;
  if (rozdil < dosah && vyskySedi(cil, h, stav.cas)) return { ...klid, utok: true };
  // Za bažinu ne. Nepřítel, co proklouzl ke kmeni, je ale nalevo od parťáka —
  // proto se jde za cílem, ne pořád doprava.
  const kam = Math.sign(cil.x - h.x);
  return { ...klid, smer: kam > 0 && h.x >= N.npcAzK ? 0 : kam };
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
  rekni(stav, h.npc ? 'Parťák je dole! Vem tu stranu za něj.'
                    : 'Vstávej! Strom to sám neubrání.', 3);
}

// --- nepřátelé ---------------------------------------------------------

function nepratele(stav, dt) {
  const N = NASTAVENI;

  for (const n of stav.neprately) {
    if (n.zivot <= 0) continue;
    const d = DRUHY[n.druh];

    // Odhoz nepřehodí nepřítele přes kmen na druhou stranu arény. Dnes k tomu
    // nedojde, protože všechno, co ke kmeni dojde, padne po dvou zásazích a
    // druhý ho zabije dřív — ale rezerva je setina metru a visí na tom, že
    // žádný nepřítel u kmene nemá víc než dva životy. Kdyby ho to přehodilo,
    // parťák by ho přestal vidět (hlídá jen svou stranu) a ten by kousal dál.
    if (stav.cas < n.odhozDo) {
      const strana = Math.sign(n.x) || n.smer;
      const nove = n.x + n.odhozSmer * 3.2 * dt;
      n.x = strana > 0 ? Math.max(nove, N.polomerKmene) : Math.min(nove, -N.polomerKmene);
      continue;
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
      vyskySedi(n, h, stav.cas) &&                    // ve výskoku se dá přeskočit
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
    const sekera = s.komu === 'nepritel';
    s.x += s.smer * (sekera ? N.rychlostSekery : N.rychlostStrely) * dt;
    if (Math.abs(s.x) > N.prichod + 1) return false;

    // Sekera Anabeth letí po svojí straně. Kmen jí nestojí v cestě, ale za něj
    // nesmí: na levé straně je hráč a přichází tam Poklop, a parťák, který by
    // bosse odnikud ostřeloval, by hráči sebral jeho souboj.
    if (sekera) {
      if (s.x < 0) return false;
      const cil = stav.neprately.find(n => n.zivot > 0 && vzdalenost(n.x, s.x) < 0.6 &&
        Math.abs(stredNepritele(n, stav.cas) - s.vyska) < 1.0);
      if (!cil) return true;
      cil.zivot -= 1;
      if (!DRUHY[cil.druh].boss) { cil.odhozDo = stav.cas + 0.18; cil.odhozSmer = s.smer; }
      return false;
    }

    // Kmen střelu zastaví — proto se za něj dá schovat.
    if (vzdalenost(s.x, 0) < N.polomerKmene * 0.55) return false;
    const zasah = stav.hraci.find(h => h.srdce > 0 && vzdalenost(h.x, s.x) < 0.5 &&
      Math.abs(stredHrdiny(h) - s.vyska) < 0.9);      // ve výskoku proletí pod ním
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
