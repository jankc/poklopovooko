// Bot, který hru hraje jako hráč: jen páčkou, skokem a sekem. Pozná, jestli se trasa
// dá vylézt. NEPOZNÁ, jestli je zábavná nebo přiměřeně těžká.
import { pohledZ } from '../src/hra.js';
import { UKRYTY, PREKAZKY } from '../src/obr.js';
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
      if (p.typ === 'liana' || p.volna || p.pryc) continue;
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
  const v_ = (cast, bod) => kam.set(...bod).applyMatrix4(obr.cast[cast].matrixWorld);
  const paka = (cast, bod) => {
    v_(cast, bod).sub(h.poz).setY(0);
    const d = kam.length();
    kam.normalize();
    pohledZ(hra.posunKamery(posun), dopredu);
    return { d, x: -dopredu.z * kam.x + dopredu.x * kam.z, y: dopredu.x * kam.x + dopredu.z * kam.z };
  };
  const mistne = (cast) => obr.cast[cast].worldToLocal(v.copy(h.poz));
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
  const sekej = () => ({ sek: hra.kostrci.some(k => k.zije && v.copy(k.poz).applyMatrix4(k.p.cast.matrixWorld).distanceTo(h.poz) < 2.2) });
  const jdi = (cast, bod, blizko = 0.4) => smycka(`jdi ${cast} ${bod}`,
    () => h.stav === 'leze' || h.stav === 'vyhoup' || (h.stav === 'zem' && paka(cast, bod).d < blizko),
    () => ({ ...paka(cast, bod), ...sekej() }));
  const cekej = (co, podminka) => smycka(co, podminka, () => ({}));
  const skoc = (cast, bod, plachti = false) => {
    bot.krok({ ...paka(cast, bod), skok: true, drzi: true });
    smycka(`skoc ${cast} ${bod}`, () => h.stav !== 'vzduch', () => {
      const p = paka(cast, bod), m = Math.min(1, p.d);
      return { x: p.x * m, y: p.y * m, drzi: plachti || h.rych.y > 0 };
    });
  };
  const lez = () => { smycka('lez', () => h.stav === 'zem', () => ({ y: h.stav === 'leze' ? 1 : 0 })); bot.krok(); };

  const usek = [
    () => { // nohy
      jdi('holenP', [0, -7, 1], 0.3);
      if (h.stav === 'zem') skoc('holenP', [0, -5, 1]);
      lez();
      jdi('kolenoP', [2.3, 0, -5.5]);
      cekej('levé koleno níž a poblíž', () => {
        const d = obr.cast.kolenoL.position, p = obr.cast.kolenoP.position;
        return d.y - p.y < -0.5 && d.z - p.z > -3.3;
      });
      skoc('kolenoL', [-1.2, 0, -5.4], true);
      jdi('stehnoL', [0, -6.5, 1], 0.3);
      if (h.stav === 'zem') skoc('stehnoL', [0, -5, 1]);
      lez();
    },
    () => { // opasek a bedra
      jdi('trup', [3.8, 1.2, -5.9]);
      cekej('houpačka u mě', () => Math.sin(obr.cas * 1.5) > 0.5 && Math.cos(obr.cas * 1.5) > 0);
      skoc('houpacka', [0, -5.7, 0]);
      cekej('houpačka na druhé straně', () => Math.sin(obr.cas * 1.5) < -0.7);
      skoc('trup', [-6.6, 1.2, -5.9]);
      jdi('trup', [-7, 1.2, -4.6], 0.2);
      lez();
      jdi('trup', [0.4, 8, -5.9]);
      skoc('trup', [3.4, 9.2, -5.9]);
      jdi('trup', [4, 9.2, -5.9], 0.5);
      skoc('trup', [6.6, 10.4, -5.9]);
      jdi('trup', [7.4, 10.4, -4.4], 0.3);
      if (h.stav === 'zem') skoc('trup', [7.4, 12, -4.4]);
      lez();
    },
    () => { // záda pod bušící pěstí
      jdi('trup', [5, 15.6, -5.9]);
      skoc('trup', [1.6, 16.2, -5.9]);
      jdi('trup', [-7.5, 16.2, -4.6], 0.2);
      lez();
    },
    () => { // paže s okem
      jdi('trup', [-11, 24.5, -4]);
      skoc('pazeP', [-3, 1.5, 0]);
      const body = [...UKRYTY.map(([c, x, z]) => ({ c, x: x - 1.15, z })), ...PREKAZKY.map(([c, x]) => ({ c, x, skok: true }))]
        .sort((p, q) => (p.c === q.c ? q.x - p.x : p.c === 'pazeP' ? -1 : 1));
      const cekejNaKlid = () => cekej('oko', () => hra.oko.stav === 'klid' && hra.oko.cas < 0.5);
      for (const b of body) {
        if (b.skok) { jdi(b.c, [b.x + 1.5, 1.5, 0]); skoc(b.c, [b.x - 1.6, 1.5, 0]); continue; }
        // Úkryt stojí na jedné půlce paže: projít vedle něj a schovat se za něj.
        jdi(b.c, [b.x + 2, 1.5, -Math.sign(b.z) * 1.4], 0.5);
        jdi(b.c, [b.x, 1.5, -Math.sign(b.z) * 1.4], 0.5);
        jdi(b.c, [b.x, 1.5, b.z], 0.4);
        cekejNaKlid();
      }
      jdi('dlanP', [-3, 1.4, 0]);
    },
    () => { // let
      cekej('dlaň nahoře', () => obr.zdvih === 1);
      jdi('dlanP', [-0.2, 1.4, 0]);
      skoc('hlava', [0, 12, 0], true);
    },
    () => { // runy na temeni
      for (const r of hra.runy) smycka('runa', () => !r.zije, () => {
        const p = paka('hlava', r.poz.toArray());
        return { x: p.x, y: p.y, sek: p.d < 1.8 || sekej().sek };
      });
    },
  ];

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
