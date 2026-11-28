// Bot na vyvážení hry: odehraje partii bez prohlížeče a řekne, jestli jde vyhrát.
// Hraje jako člověk, který pochopil, o co jde — řeší toho, kdo je nejblíž stromu.
// `obratnost` je šance, že v dané chvíli seknutí opravdu stihne: 1,0 je dokonalý
// hráč, 0,12 někdo, kdo se moc nesnaží.
// `poslusny` říká, jestli při Poklopově pohledu zamrzne. Hrabivý bot slouží
// jako kontrola, že oko opravdu něco znamená — ten vyhrát nemá.
//
//   node tools/bot.mjs
import * as r from '../src/rules.js';
const N = r.NASTAVENI;

const hraj = (obratnost, poslusny = true) => {
  const s = r.novaHra();
  let utokCooldown = 0;
  for (let i = 0; i < 60 * 400 && !s.konec && !s.vyhra; i++) {
    const h = s.hraci[0];
    // jako člověk: řeš toho, kdo je nejblíž stromu, ne toho nejblíž mně
    const cile = s.neprately.filter(n => n.zivot > 0 && r.dosazitelny(n, s.cas));
    cile.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    const c = cile[0];
    let smer = 0, utok = false;
    if (h.srdce <= 2 && s.jablka.some(j => s.cas >= j.zraleOd)) {
      smer = Math.sign(0 - h.x);                       // dojdi si pro jablko
    } else if (c) {
      const d = c.x - h.x;
      if (Math.abs(d) > N.dosahSeknuti * 0.75) smer = Math.sign(d);
      else { h.smer = Math.sign(d) || h.smer; utok = Math.random() < obratnost; }
    }
    if (Math.abs(h.x + smer * 0.1) > N.bazinaOd) smer = 0;   // do bažiny ne
    if (poslusny && s.oko?.faze === 'diva') { smer = 0; utok = false; }
    r.krok(s, 1 / 60, [{ smer, utok }]);
  }
  return { vyhra: s.vyhra, cas: +s.cas.toFixed(1), vlna: s.vlna, strom: s.zivotStromu, skore: s.skore, srdce: s.hraci[0].srdce };
};

const PARTII = 20;
const radek = (popis, obratnost, poslusny) => {
  const vysledky = Array.from({ length: PARTII }, () => hraj(obratnost, poslusny));
  const vyher = vysledky.filter(v => v.vyhra).length;
  const v = vysledky.find(x => x.vyhra) ?? vysledky[0];
  console.log(`${popis.padEnd(34)} výher ${String(vyher).padStart(2)}/${PARTII}   ` +
    `ukázka: vlna ${v.vlna}, strom ${v.strom}/${N.zivotStromu}, čas ${v.cas}s, duše ${v.skore}`);
};

for (const o of [1.0, 0.6, 0.3, 0.12]) radek(`obratnost ${o.toFixed(2)}, poslouchá oko`, o, true);
console.log();
radek('obratnost 1.00, oko ignoruje', 1.0, false);
