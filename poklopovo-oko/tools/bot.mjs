// Bot na vyvážení hry: odehraje partii bez prohlížeče a řekne, jestli jde vyhrát.
// Hraje jako člověk, který pochopil, o co jde — řeší toho, kdo je nejblíž stromu.
// `obratnost` je šance, že v dané chvíli seknutí opravdu stihne: 1,0 je dokonalý
// hráč, 0,12 někdo, kdo se moc nesnaží.
// `poslusny` říká, jestli při Poklopově pohledu zamrzne. Hrabivý bot slouží
// jako kontrola, že oko opravdu něco znamená — ten vyhrát nemá.
// `reakce` je zpoždění v sekundách: jak často se bot vůbec rozhodne a mezitím
// drží poslední vstup. Bez něj bot vidí všechno naráz a reaguje v jednom
// snímku — podle takového bota se hra vyvážit nedá, dítě to není.
//
//   node tools/bot.mjs
import * as r from '../src/rules.js';

// Pro ladění jde rychlost přepsat zvenčí: KOSTRC=1.9 DUCH=2.4 node tools/bot.mjs
if (process.env.KOSTRC) r.DRUHY.kostrc.rychlost = +process.env.KOSTRC;
if (process.env.DUCH) r.DRUHY.duch.rychlost = +process.env.DUCH;
if (process.env.JELEN) r.DRUHY.jelen.rychlost = +process.env.JELEN;
if (process.env.STROM) r.NASTAVENI.zivotStromu = +process.env.STROM;
if (process.env.KOUSNUTI) r.NASTAVENI.prodlevaKousnuti = +process.env.KOUSNUTI;
if (process.env.ZIVOT_KOSTRCE) r.DRUHY.kostrc.zivot = +process.env.ZIVOT_KOSTRCE;
const N = r.NASTAVENI;

const hraj = (obratnost, poslusny = true, reakce = 0.3) => {
  const s = r.novaHra();
  let cil = null, vybranoV = -99;

  for (let i = 0; i < 60 * 400 && !s.konec && !s.vyhra; i++) {
    const h = s.hraci[0];

    // Zpoždění je v tom, KDY si hráč všimne nové hrozby — ne v tom, jak se
    // mezitím hýbe. Člověk sleduje cíl plynule, jen ho nepřepíná každý snímek.
    const cilPrysc = !cil || cil.zivot <= 0 || !s.neprately.includes(cil);
    if (cilPrysc || s.cas - vybranoV >= reakce) {
      vybranoV = s.cas;
      const podleHrozby = s.neprately.filter(n => n.zivot > 0)
        .sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
      const dosazitelni = podleHrozby.filter(n => r.vyskySedi(n, h, s.cas));
      const novy = dosazitelni[0] ?? podleHrozby[0] ?? null;
      // Držet se cíle, dokud není jasně naléhavější jiný. Bez téhle setrvačnosti
      // bot přebíhá mezi dvěma hrozbami a nezabije ani jednu — a vychází pak,
      // že rychlejší hráč prohrává víc než pomalejší, což je nesmysl.
      if (cilPrysc || !cil || !novy || Math.abs(novy.x) < Math.abs(cil.x) - 0.8) cil = novy;
    }

    let smer = 0, utok = false, skok = false;

    if (h.srdce <= 2 && s.jablka.some(j => s.cas >= j.zraleOd)) {
      smer = Math.sign(0 - h.x);                       // dojdi si pro jablko
    } else if (cil) {
      const d = cil.x - h.x;
      if (Math.abs(d) > N.dosahSeknuti * 0.7) {
        smer = Math.sign(d);
      } else {
        h.smer = Math.sign(d) || h.smer;
        // Na vysokého ducha bot schválně neskáče: ve vzduchu je skoro vteřinu
        // a mezitím mu k stromu projde kdokoliv. Dítě spíš počká, až klesne.
        if (r.vyskySedi(cil, h, s.cas)) utok = Math.random() < obratnost;
      }
    }

    if (Math.abs(h.x + smer * 0.1) > N.bazinaOd) smer = 0;   // do bažiny ne

    const strela = s.strely.find(st => Math.abs(st.x - h.x) < 1.4 &&
      Math.sign(st.smer) === -Math.sign(h.x - st.x));
    if (strela && h.y <= 0 && !utok && Math.random() < obratnost) skok = true;

    if (poslusny && s.oko?.faze === 'diva') { smer = 0; utok = false; skok = false; }
    r.krok(s, 1 / 60, [{ smer, utok, skok }]);
  }
  return { vyhra: s.vyhra, cas: +s.cas.toFixed(1), vlna: s.vlna,
           strom: s.zivotStromu, skore: s.skore, srdce: s.hraci[0].srdce };
};

const PARTII = +(process.env.PARTII ?? 20);
const radek = (popis, obratnost, poslusny, reakce) => {
  const vysledky = Array.from({ length: PARTII }, () => hraj(obratnost, poslusny, reakce));
  const vyher = vysledky.filter(v => v.vyhra).length;
  const prumStrom = vysledky.reduce((a, x) => a + Math.max(0, x.strom), 0) / PARTII;
  const prumCas = vysledky.reduce((a, x) => a + x.cas, 0) / PARTII;
  // Kolik stromu zbyde, měří napětí líp než počet výher: bot nikdy nechybuje,
  // takže vyhrává skoro vždycky, ale na stromě je vidět, jak těsné to bylo.
  console.log(`${popis.padEnd(34)} výher ${String(Math.round(100*vyher/PARTII)).padStart(3)} %` +
    `   stromu zbylo ${(100*prumStrom/N.zivotStromu).toFixed(0).padStart(3)} %   ${prumCas.toFixed(0)}s`);
};

// Zpoždění zhruba odpovídá: 0,18 s hráč zvyklý na hry, 0,30 s běžné dítě,
// 0,45 s dítě, které se teprve rozkoukává.
for (const [popis, o, re] of [
  ['hráč zvyklý na hry', 1.0, 0.18],
  ['běžné dítě',         0.8, 0.30],
  ['rozkoukává se',      0.6, 0.45],
  ['vůbec se nesnaží',   0.25, 0.6],
]) radek(`${popis} (reakce ${re}s)`, o, true, re);
console.log();
radek('hráč zvyklý na hry, oko ignoruje', 1.0, false, 0.18);
