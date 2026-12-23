// Bot, který hru hraje jako hráč: jen páčkou, skokem a sekem. Pozná, jestli se trasa
// dá vylézt. NEPOZNÁ, jestli je zábavná nebo přiměřeně těžká.
import { pohledZ } from '../src/hra.js';
import { BOJ } from '../src/boj.js';
import { UKRYTY, PREKAZKY, MECH, ZADY, BOK, CELEM, naStene } from '../src/obr.js';
import { Vector3 } from '../vendor/three.core.js';

const DT = 1 / 60;
export const klid = { x: 0, y: 0, skok: false, drzi: false, sek: false };

export function vytvorBota(hra) {
  const { h, obr } = hra;
  const dopredu = new Vector3(), kam = new Vector3(), posun = new Vector3(), v = new Vector3();
  const bot = { prunik: 0, kdePrunik: '', cas: 0 };

  // Jak hluboko je hrdina zabořený do obra: osa jeho těla proti všem pevným kvádrům.
  function zmerPrunik() {
    if (h.stav === 'duch') return;
    for (const p of obr.plochy) {
      if (p.typ === 'liana' || p.volna || p.pryc || (h.stav === 'vyhoup' && p === h.cil.deska)) continue; // římsou vede průlez
      for (const y of [0.4, 0.85, 1.3]) {
        v.copy(h.poz).addScaledVector(h.nahoru, y).applyMatrix4(p.inv);
        const d = Math.hypot(Math.max(0, Math.abs(v.x) - p.pul.x), Math.max(0, Math.abs(v.y) - p.pul.y), Math.max(0, Math.abs(v.z) - p.pul.z));
        if (0.4 - d > bot.prunik) { bot.prunik = 0.4 - d; bot.kdePrunik = `${h.stav} do ${p.cast.name}/${p.typ}, ${bot.cas.toFixed(1)} s, mech ${hra.mech}`; }
      }
    }
  }
  bot.krok = (vstup = {}) => {
    // Klávesnice zná jen osm směrů: buď drží naplno, nebo vůbec.
    const osm = q => Math.abs(q) < 0.38 ? 0 : Math.sign(q);
    vstup = { ...vstup, x: osm(vstup.x ?? 0), y: osm(vstup.y ?? 0) };
    hra.krok(DT, { ...klid, ...vstup, dopredu: pohledZ(hra.posunKamery(posun), dopredu) });
    bot.cas += DT;
    zmerPrunik();
  };
  // Místo se zadává stejně jako v obr.js: část, strana a [u, v, z] na stěně.
  const svet = ([cast, strana, bod]) => kam.copy(naStene(strana, ...bod)).applyMatrix4(obr.cast[cast].matrixWorld);
  const pakaKe = cil => {
    kam.copy(cil).sub(h.poz).setY(0);
    const d = kam.length();
    if (d > 0) kam.normalize();
    pohledZ(hra.posunKamery(posun), dopredu);
    return { d, x: -dopredu.z * kam.x + dopredu.x * kam.z, y: dopredu.x * kam.x + dopredu.z * kam.z };
  };
  const paka = misto => pakaKe(svet(misto));
  Object.assign(bot, { paka, svet, pakaKe });
  // Pád nebo uváznutí ukončí pokus; úsek se pak hraje od mechu znovu.
  class Pokus extends Error {}
  const smycka = (co, podminka, tah, limit = 15) => {
    const pady = hra.pady;
    for (let i = 0; !podminka(); i++) {
      if (hra.pady > pady || h.stav === 'duch') throw new Pokus('pád: ' + co);
      if (i > limit * 60) throw new Pokus('uvázl: ' + co);
      bot.krok(tah());
    }
  };
  const kostrcU = () => hra.kostrci.find(k => k.zije && v.copy(k.poz).applyMatrix4(k.p.m).distanceTo(h.poz) < 2.4);
  const sekej = () => ({ sek: !!kostrcU() });
  const T = misto => `${misto[0]} ${misto[2]}`;
  const jdi = (misto, blizko = 0.4) => smycka('jdi ' + T(misto),
    () => h.stav === 'leze' || h.stav === 'vyhoup' || (h.stav === 'zem' && paka(misto).d < blizko),
    () => ({ ...paka(misto), ...sekej() }), 25);
  const cekej = (co, podminka, limit) => smycka(co, podminka, () => sekej(), limit);
  const skoc = (misto, plachti = false) => {
    bot.krok({ ...paka(misto), skok: true, drzi: true });
    smycka('skoc ' + T(misto), () => h.stav !== 'vzduch', () => {
      const p = paka(misto), m = Math.min(1, p.d);
      return { x: p.x * m, y: p.y * m, drzi: plachti || h.rych.y > 0 };
    });
  };
  // Na liáně: vodorovný posun ve směru u dané stěny.
  const stranou = smer => {
    pohledZ(hra.posunKamery(posun), dopredu);
    v.set(1, 0, 0).transformDirection(h.liana.m);
    return smer * (Math.sign(-dopredu.z * v.x + dopredu.x * v.z) || 1);
  };
  const lez = () => {
    smycka('lez', () => h.stav === 'zem', () => {
      if (h.stav !== 'leze') return {};
      // Kamení: uhnout na tu stranu, kde je víc místa.
      const k = hra.kameny.find(q => q.zije && q.l === h.liana && q.poz.y > h.lok.y - 0.5 && q.poz.y < h.lok.y + 9 && Math.abs(q.poz.x - h.lok.x) < 1.5);
      const uhni = k && (Math.abs(k.poz.x) > 1.8 ? -Math.sign(k.poz.x) : Math.sign(h.lok.x - k.poz.x) || 1);
      return { x: uhni ? stranou(uhni) : 0, y: 1 };
    }, 20);
    bot.krok();
  };
  /** Z římsy na liánu: dojít pod ni, a když je výš, vyskočit. */
  const chyt = misto => { jdi(misto, 0.3); if (h.stav === 'zem') skoc(misto); };
  /** Z liány na vedlejší liánu: vylézt k jejímu konci a odskočit stranou. */
  const preskocLianu = (smer, doKolika, kdy = () => true, naZem = false) => {
    smycka('nahoru po liáně', () => h.lok.y > doKolika, () => ({ y: 1 }));
    smycka('čeká na liáně', kdy, () => ({}));
    const z = h.liana;
    bot.krok({ x: stranou(smer), skok: true, drzi: true });
    const x = Math.sign(smer) * 1;
    smycka('přeskok lián', () => naZem ? h.stav === 'zem' : h.stav === 'leze' && h.liana !== z, () => {
      pohledZ(hra.posunKamery(posun), dopredu);
      v.set(x, 0, 0).transformDirection(z.m);
      return { x: Math.sign(-dopredu.z * v.x + dopredu.x * v.z), drzi: true };
    }, 4);
  };
  const vlna = (w, posunF = 0) => Math.sin(obr.cas * w - posunF);
  const utec = () => { // před pěstí: jakmile stín zčervená, stranou od něj
    const r = hra.ruka;
    if (r.stav !== 'miri' && r.stav !== 'pada') return null;
    if (r.stav === 'miri' && r.cas < 0.9) return null;
    v.copy(h.poz).applyMatrix4(r.kde.inv);
    if (Math.abs(v.x - r.x) > 3.9 || (r.kde.pul.z > 4 && Math.abs(v.z - r.z) > 3.9)) return {};
    const smer = Math.abs(r.x) > r.kde.pul.x - 5 ? -Math.sign(r.x) : Math.sign(v.x - r.x) || 1;
    return pakaKe(v.set(v.x + smer * 5, v.y, v.z).applyMatrix4(r.kde.m).clone());
  };

  const usek = {
    [MECH.chodidlo]: () => {
      chyt(['holenP', ZADY, [3.4, -18, 0]]);
      lez();
      jdi(['lytkoP', ZADY, [3, 0, -11]]);
      skoc(['lytkoP', ZADY, [0.7, 0.6, -11]]);
      skoc(['lytkoP', ZADY, [-1.9, 1.2, -11]]);
      skoc(['lytkoP', ZADY, [-5, 1.8, -11]]);
      jdi(['lytkoP', ZADY, [-4.6, 1.8, -10]]);
      chyt(['holenP', ZADY, [-4.4, -13, 0]]);
      lez();
    },
    [MECH.koleno]: () => {
      jdi(['kolenoP', ZADY, [10, 0, -11]]);
      cekej('levé koleno níž', () => {
        const d = obr.cast.kolenoL.position, p = obr.cast.kolenoP.position;
        return d.y - p.y < -2.2 && d.z < p.z;
      });
      skoc(['kolenoL', ZADY, [-7.5, 0, -9.3]], true);
      jdi(['kolenoL', ZADY, [0, 0, -9.5]]);
      chyt(['stehnoL', ZADY, [0, -17, 0]]);
      lez();
    },
    [MECH.opasek]: () => {
      jdi(['trup', ZADY, [9.7, 2, -11.2]]);
      cekej('houpačka u mě', () => vlna(1.25) > 0.5 && Math.cos(obr.cas * 1.25) > 0);
      skoc(['houpacka', ZADY, [0, -8.7, 0]]);
      cekej('houpačka na druhé straně', () => vlna(1.25) < -0.7);
      skoc(['trup', ZADY, [-3.2, 2, -11.2]]);
      chyt(['trup', ZADY, [-17, 2, -9.5]]);
      lez();
    },
    [MECH.bok]: () => {
      jdi(['trup', ZADY, [-24.2, 14, -11]]);
      jdi(['trup', BOK, [4.7, 14, -24]]);
      [[1.4, 15.6], [-3, 17.2], [-7.4, 18.8]].forEach(([u, v], i) => {
        cekej('žebro ' + i, () => vlna(1.15, i * 0.9) > -0.2 && Math.cos(obr.cas * 1.15 - i * 0.9) > 0);
        skoc(['trup', BOK, [u, v, -24.3]]);
      });
      skoc(['trup', BOK, [-11.4, 20.4, -24.3]]);
      jdi(['trup', CELEM, [22.5, 20.4, -11.4]], 1);
      jdi(['trup', CELEM, [11.8, 20.4, -11.4]]);
      cekej('lano u mě', () => vlna(1.1) > 0.75);
      skoc(['lano0', ZADY, [0, -9, 0]]);
      if (h.stav !== 'leze') return cekej('minul lano', () => false);
      preskocLianu(-1, -3, () => vlna(1.1) < -0.6);
      preskocLianu(-1, -3, () => vlna(1.1) > 0.6, true);
    },
    [MECH.bricho]: () => {
      chyt(['trup', CELEM, [-11, 20.4, -9.5]]);
      preskocLianu(-1, 1);
      lez();
      jdi(['trup', CELEM, [-12.4, 32.4, -11.3]]);
      for (let i = 0; i < 5; i++) {
        const y = j => j < 0 || j > 4 ? 0 : 1.6 * vlna(1.3, j * 1.2);
        cekej('knoflík ' + i, () => y(i) - y(i - 1) < 0.6 && y(i) - y(i - 1) > -2.5);
        skoc(['knoflik' + i, CELEM, [-9.3 + i * 4.4, 32.6, -11.3]]);
        jdi(['knoflik' + i, CELEM, [-8.5 + i * 4.4, 32.6, -11.3]]);
      }
      cekej('poslední knoflík nahoře', () => vlna(1.3, 4 * 1.2) > -0.3);
      skoc(['trup', CELEM, [12.8, 32.4, -11.3]]);
      jdi(['trup', CELEM, [24, 32.4, -11.3]], 0.8);
      jdi(['trup', BOK, [-10.4, 32.4, -24.2]]);
      for (let i = 0; i < 6; i++) skoc(['trup', BOK, [-7.9 + i * 3, 32.4, -24.2]]);
      skoc(['trup', BOK, [10.8, 32.4, -24.2]]);
    },
    [MECH.zada]: () => {
      if (paka(['trup', ZADY, [-18, 32.4, -11.2]]).d > 3) jdi(['trup', ZADY, [-23.5, 32.4, -11.2]], 0.8);
      jdi(['trup', ZADY, [-14.8, 32.4, -11.5]]);
      skoc(['trup', ZADY, [-11.4, 33, -11.5]]);
      const cil = ['trup', ZADY, [8.6, 33, -9.5]];
      smycka('běh pod pěstí', () => h.stav === 'leze' || h.stav === 'vyhoup' || paka(cil).d < 0.3, () => utec() ?? paka(cil));
      if (h.stav === 'zem') skoc(cil);
      preskocLianu(-1, 2.6);
      preskocLianu(-1, 2);
      lez();
    },
    [MECH.lopatka]: () => {
      jdi(['trup', ZADY, [6.2, 53, -11.2]]);
      [[8.8, 54.6], [12.4, 56.2], [16, 57.8]].forEach(([u, v], i) => {
        cekej('obratel ' + i, () => vlna(1.4, -(i % 2) * Math.PI) > -0.3 && Math.cos(obr.cas * 1.4 + (i % 2) * Math.PI) > 0);
        skoc(['trup', ZADY, [u, v, -11.3]]);
        if (i < 2) jdi(['trup', ZADY, [u + 0.8, v, -11.3]]);
      });
      if (h.stav === 'zem') skoc(['trup', ZADY, [19.6, 59.4, -11.3]]);
      if (h.stav === 'zem') { jdi(['trup', ZADY, [18.9, 59.4, -9.6]]); skoc(['trup', ZADY, [14, 62, -9.4]]); }
      if (h.stav !== 'leze') return cekej('minul břečťan', () => false);
      // Stranou pod kamením: když padá kámen přede mnou, počkat, až proletí.
      smycka('traverz', () => h.lok.x < -11.5, () => {
        const k = hra.kameny.find(q => q.zije && q.l === h.liana && q.poz.y > h.lok.y - 0.5 && q.poz.x < h.lok.x + 1.4 && q.poz.x > h.lok.x - 2.6);
        return { x: k ? (k.poz.x > h.lok.x - 1.4 ? stranou(1) : 0) : stranou(-1), y: h.lok.y < -1.5 ? 1 : 0 };
      }, 20);
      preskocLianu(-1, -1, () => true, true);
    },
    [MECH.rameno]: () => {
      jdi(['trup', ZADY, [-26, 63.9, -8]], 0.8);
      skoc(['pazeP', ZADY, [-6, 3.7, 0]]);
      const body = [...UKRYTY.map(([c, x, z]) => ({ c, x: x - 1.6, z })), ...PREKAZKY.map(([c, x]) => ({ c, x, skok: true }))]
        .sort((p, q) => (p.c === q.c ? q.x - p.x : p.c === 'pazeP' ? -1 : 1));
      for (const b of body) {
        if (b.skok) { jdi([b.c, ZADY, [b.x + 1.8, 3.6, 0]], 0.6); skoc([b.c, ZADY, [b.x - 1.8, 3.6, 0]]); continue; }
        // Úkryt stojí na jedné půlce paže: projít vedle něj a schovat se za něj.
        jdi([b.c, ZADY, [b.x + 2.6, 3.6, -Math.sign(b.z) * 1.8]], 0.7);
        jdi([b.c, ZADY, [b.x, 3.6, -Math.sign(b.z) * 1.8]], 0.7);
        jdi([b.c, ZADY, [b.x, 3.6, b.z]]);
        cekej('oko zhasne', () => hra.oko.stav === 'klid' && hra.oko.cas < 0.5);
      }
      jdi(['dlanP', ZADY, [-7.5, 3.4, 0]], 1);
    },
    [MECH.dlan]: () => {
      cekej('dlaň nahoře', () => obr.zdvih === 1);
      jdi(['dlanP', ZADY, [-0.6, 3.4, 0]]);
      skoc(['hlava', CELEM, [11, 4, -18]], true);
    },
    [MECH.tlama]: () => {
      const zhasne = () => hra.oko.stav === 'klid' && hra.oko.cas < 0.4 && hra.oko.kde === 'tvar';
      jdi(['hlava', CELEM, [5.4, 4, -17]]);
      skoc(['hlava', CELEM, [3, 4, -17]]);
      jdi(['hlava', CELEM, [0.8, 4, -17]]);
      skoc(['hlava', CELEM, [-2.6, 4, -17]]);
      jdi(['hlava', CELEM, [-4.2, 4, -17]]);
      cekej('oko zhasne', zhasne);
      skoc(['hlava', CELEM, [-7.4, 4, -18.6]]);
      jdi(['hlava', CELEM, [-9.6, 4, -18.6]]);
      jdi(['hlava', CELEM, [-9.8, 4, -15.6]]);
      cekej('výdech', () => obr.cas % 6 < 0.6);
      bot.krok({ ...paka(['hlava', CELEM, [-13.5, 4, -17]]), skok: true, drzi: true });
      smycka('let výdechem', () => h.stav === 'zem', () => {
        const nahore = obr.cast.hlava.worldToLocal(v.copy(h.poz)).y > 25;
        const p = paka(['hlava', CELEM, nahore ? [-8, 24, -16.3] : [-13.6, 4, -17]]), m = Math.min(1, p.d);
        return { x: p.x * m, y: p.y * m, drzi: true };
      });
    },
    [MECH.oboci]: () => {
      jdi(['hlava', CELEM, [-1.7, 24, -16.3]]);
      cekej('obočí dole', () => vlna(1.4) < -0.3 && Math.cos(obr.cas * 1.4) < 0);
      skoc(['oboci', CELEM, [2, 24.5, -16.3]]);
      jdi(['oboci', CELEM, [5.2, 24.5, -16.3]]);
      cekej('obočí nahoře', () => vlna(1.4) > 0.3);
      skoc(['hlava', CELEM, [8.8, 25, -16.3]]);
      jdi(['hlava', CELEM, [19.2, 25, -16.3]], 0.8);
      jdi(['hlava', BOK, [-9.6, 25, -19.4]]);
      // Náušnice: na první, když je u mě; na druhou, když se potkají; dolů, když je druhá daleko.
      cekej('první náušnice', () => vlna(1.3) < -0.4);
      skoc(['nausnice0', ZADY, [0, -8.5, 0]]);
      cekej('náušnice u sebe', () => vlna(1.3) > 0.6);
      skoc(['nausnice1', ZADY, [0, -8.5, 0]]);
      cekej('druhá daleko', () => vlna(1.3) < -0.6);
      skoc(['hlava', BOK, [9, 25, -19.4]]);
      jdi(['hlava', BOK, [16.5, 25, -19.2]], 0.8);
      jdi(['hlava', ZADY, [-15.2, 25, -16]]);
      for (const [u, v_] of [[-12.2, 26.2], [-8.6, 27.4], [-5, 28.5]]) skoc(['hlava', ZADY, [u, v_, -16]]);
      skoc(['hlava', ZADY, [-3, 29.4, -11.5]]);
    },
    [MECH.temeno]: () => {
      const { krkavcice: k, runy } = hra, p = obr.temeno, stred = new Vector3(), ja = new Vector3();
      for (const r of runy) smycka('souboj', () => !r.zije, () => {
        ja.copy(h.poz).applyMatrix4(p.inv); ja.y -= p.pul.y;
        const doVlny = Math.hypot(ja.x - k.vlna.poz.x, ja.z - k.vlna.poz.z) - k.vlna.r;
        if (k.vlna.zije && doVlny > 0 && doVlny < 2.5) return { skok: h.stav === 'zem', drzi: true };
        const kouleU = k.koule.zije && !k.koule.zpet && ja.setY(ja.y + 1).distanceTo(k.koule.poz) < 2.5;
        const kam = pakaKe(stred.set(k.stav === 'omracena' ? k.poz.x : 0, p.pul.y, k.stav === 'omracena' ? k.poz.z : 2).applyMatrix4(p.m));
        const jde = kam.d > 1.8 ? { x: kam.x, y: kam.y } : {};
        return { ...(utec() ?? jde), sek: kouleU || (k.stav === 'omracena' && kam.d < BOJ.sek - 0.3) || !!kostrcU() };
      }, 60);
    },
  };

  /** Hraje úsek od mechu `m`, dokud nedoleze na další. Vrací, na kolik pokusů. */
  bot.cekejNaZem = () => { for (let i = 0; h.stav !== 'zem'; i++) { if (i > 600) throw new Error('nepřistál: ' + h.stav); bot.krok(); } };
  bot.dolez = (m, pokusu = 6) => {
    const potize = [];
    for (let i = 1; i <= pokusu; i++) {
      bot.cekejNaZem();
      try { usek[m](); } catch (e) {
        if (!(e instanceof Pokus)) throw e;
        potize.push(e.message);
        if (h.stav !== 'duch' || hra.mech < m) hra.naMech(m);
      }
      if (hra.mech > m || hra.konec) return i;
    }
    throw new Error(`úsek ${m}: ${potize.join(' | ')}`);
  };
  return bot;
}
