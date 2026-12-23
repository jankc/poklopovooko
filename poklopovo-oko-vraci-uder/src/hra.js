// Pravidla: hrdina, který chodí, skáče, leze a plachtí po pohyblivém obrovi.
// Nekreslí a nečte klávesy, takže jde celá odehrát testem v node.
import { Vector3, Matrix4 } from '../vendor/three.core.js';
import { vytvorObra, PEST, OKO, MECH } from './obr.js';
import { vytvorBoj } from './boj.js';
import { vytvorFinale } from './finale.js';

export const LADENI = {
  beh: 6.5, plachteni: 9, lezeni: 4.4, prulez: 5, vytah: 0.42, // průlezem leze o něco rychleji, pak se vytáhne na římsu
  rozjezd: 12,
  skok: 10.8, tihaNahoru: 24, tihaDolu: 32, padMax: 26, klesani: 2.1, klesaniNadMechem: 6,
  kojot: 0.13, zasoba: 0.14,      // odpustí skok chvíli po hraně i chvíli před dopadem
  sek: 0.32, dosah: 2.3,          // jak dlouho seknutí trvá a kam dosáhne
  limit: 1350,                    // za kolik vteřin dojde Poklop ke stromu života
  drobeni: 0.9, dorust: 3.5,      // za jak dlouho se sláma pod nohama utrhne a kdy zas naroste
  // Na zubech oko v klidu spí, na přeskok na další zelené místo je čas akorát.
  oko: { klid: { paze: 2.4, tvar: 2.2 }, varovani: 1.1, diva: 1.7, vydrz: 0.4 },
  // Stín hrdinu sleduje do `zamek`, pak se zastaví a do `miri` je čas utéct.
  ruka: { klid: 1.6, zamek: 0.9, miri: 2.1, pada: 0.16, lezi: 0.6, sirka: 3.3 },
  kamen: { prvni: 0.6, kazdych: 1.5, rychlost: 9, polomer: 0.8, srazi: 0.5 },
  duch: { sily: 5, nese: 0.35 },  // kolikrát chytí, než je potřeba nový mech, a jak dlouho v jednom skoku nese
  zachrana: 15,                   // kolik metrů volného pádu, než duch zasáhne
};
const R = 0.4, VYSKA = 1.7, SVISLE = new Vector3(0, 1, 0);
const a = new Vector3(), b = new Vector3(), n = new Vector3(), M = new Matrix4();

export function vytvorHru() {
  const obr = vytvorObra();
  const mechy = obr.plochy.filter(p => p.typ === 'mech');
  const liany = obr.plochy.filter(p => p.typ === 'liana');
  const pevne = obr.plochy.filter(p => p.typ !== 'liana' && !p.volna);
  const drobive = obr.plochy.filter(p => p.typ === 'drobiva');
  const ukryty = obr.plochy.filter(p => p.typ === 'ukryt');

  const h = {
    poz: new Vector3(), rych: new Vector3(), unos: new Vector3(), smer: new Vector3(0, 0, 1),
    nahoru: new Vector3(0, 1, 0), // osa těla: na nakloněné liáně leží podél ní, jinak svisle
    stav: 'zem', // zem | vzduch | leze | vyhoup | duch
    na: null, liana: null, lok: new Vector3(), plachti: false, dech: 0,
    unasen: false, kojot: 0, zasoba: 0, pauzaLiany: 0, poskok: 0, cas: 0, doba: 0,
    opora: 0, srazen: 0, stranou: 0, od: new Vector3(), cil: null, bylCil: new Vector3(), prulez: null, sek: 0, omracen: 0,
  };
  for (const p of drobive) p.cas = 0;

  // Kostrči přecházejí po římse; poloha je v souřadnicích té římsy, od `kde` se vzdálí nejvýš o `dal`.
  // Ty na temeni vyčaruje až Krkavčice v kole `kolo`.
  const kostrc = (p, kde, dal = p.pul.x, kolo = 0) => ({ p, kde, dal, kolo, poz: new Vector3(), smer: 1, zije: true, omracen: 0 });
  const predlokti = obr.plochy.find(p => p.cast === obr.cast.predloktiP && p.typ === 'telo');
  const kostrci = [
    kostrc(obr.pas, -5, 3), kostrc(obr.pas, 0, 3), kostrc(obr.pas, 3, 3), // u houpačky nečekají, aby se dalo dopadnout
    kostrc(predlokti, 6, 4), kostrc(predlokti, -13, 3),
    ...[[-10, 2], [10, 2], [0, 3]].map(([x, kolo]) => kostrc(obr.temeno, x, undefined, kolo)),
  ];
  // Krkavčiny runy drží Poklopa v hypnóze a ji samu chrání. Každé kolo souboje jednu rozbije.
  const runy = [1, 2, 3].map(() => ({ zije: true }));
  const ozivKostrce = () => { for (const k of kostrci) { k.zije = !k.kolo; k.omracen = 0; k.poz.set(k.kde, k.p.pul.y, 0); } };
  ozivKostrce();
  const kameny = liany.filter(l => l.kameny).flatMap(l => Array.from({ length: 3 }, () => ({ l, poz: new Vector3(), zije: false })));

  const hra = {
    obr, h, kostrci, runy, kameny, mech: 0, trasa: 0, cas: 0, pady: 0, sily: LADENI.duch.sily, konec: false, prohra: false, rozhled: false, udalosti: [], napis: '',
    oko: { stav: 'klid', cas: 0, zasah: 0, vidi: true, dosah: 1 }, ruka: { stav: 'klid', cas: 0, kde: obr.zada, x: 0, z: 0 },
  };

  const mechCislo = m => mechy.find(p => p.mech === m);
  /** Místo na mechu nebo cíl liány ve světě. */
  const mistoCile = (c, v) => v.copy(c.bod).applyMatrix4(c.ram).applyMatrix4(c.cast.matrixWorld);

  function presun(stav, doba, cil) {
    h.stav = stav; h.doba = doba; h.cas = 0; h.cil = cil;
    h.od.copy(h.poz); h.rych.set(0, 0, 0); h.unos.set(0, 0, 0);
    h.na = h.liana = null; h.plachti = h.unasen = false;
    if (!cil) h.cil = mechCislo(hra.mech);
    mistoCile(h.cil, h.bylCil);
  }

  // Vytlačí hrdinu z těles. Ze šikmé podlahy jen svisle, jinak by po ní klouzal.
  function srazky() {
    let zem = null;
    // V prvním kole jen podlahy: hrdina je kousek zabořený, a na švu dvou stejně vysokých říms by ho
    // bok té druhé zastavil jako zeď.
    for (let kolo = 0; kolo < 3; kolo++) for (const p of pevne) if (!p.pryc) for (const vy of [R, VYSKA - R]) {
      a.copy(h.poz); a.y += vy;
      a.applyMatrix4(p.inv);
      b.set(Math.max(-p.pul.x, Math.min(p.pul.x, a.x)),
        Math.max(-p.pul.y, Math.min(p.pul.y, a.y)),
        Math.max(-p.pul.z, Math.min(p.pul.z, a.z)));
      n.subVectors(a, b);
      const d = n.length();
      if (d >= R) continue;
      let hloubka = R - d;
      if (d > 1e-6) n.divideScalar(d);
      else { // střed je uvnitř: ven nejbližší stěnou
        const m = ['x', 'y', 'z'].map(o => [p.pul[o] - Math.abs(a[o]), o]).sort((q, r) => q[0] - r[0])[0];
        n.set(0, 0, 0)[m[1]] = Math.sign(a[m[1]]) || 1;
        hloubka = R + m[0];
      }
      n.transformDirection(p.m);
      if (n.y > 0.6) {
        h.poz.y += hloubka / n.y;
        if (h.rych.y < 2) zem = p; // opření o nakloněnou zeď dá nepatrnou rychlost vzhůru
      } else if (kolo) {
        h.poz.addScaledVector(n, hloubka);
        const v = h.rych.dot(n);
        if (v < 0) h.rych.addScaledVector(n, -v);
      }
    }
    return zem;
  }

  // Nad mechem duch klesá rychleji. Kdo mezerník jen drží, by jinak cíl přeletěl.
  const nadMechem = () => mechy.some(p => {
    a.copy(h.poz).applyMatrix4(p.inv);
    return Math.abs(a.x) < p.pul.x - 0.3 && Math.abs(a.z) < p.pul.z - 0.3 && a.y > 0 && a.y < 14;
  });

  function chytLianu(smer) {
    if (h.pauzaLiany > 0) return false;
    for (const l of liany) {
      a.copy(h.poz); a.y += 1;
      a.applyMatrix4(l.inv);
      if (Math.abs(a.x) > l.pul.x + 0.35 || a.y > l.pul.y + 0.5 || a.y < -l.pul.y - 1.4 || Math.abs(a.z) > 0.95) continue;
      // Ze země jen když k ní hráč míří, ve vzduchu se chytí sám.
      if (h.stav === 'zem') {
        b.set(0, 0, 1).transformDirection(l.m);
        if (smer.dot(b) < 0.4) continue;
      }
      h.dech = LADENI.duch.nese;
      h.srazen = 0; l.cas = 0;
      h.stav = 'leze'; h.liana = l; h.na = null; h.plachti = false; h.poskok = 0;
      h.lok.set(a.x, a.y - 1, -(l.pul.z + R));
      hra.udalosti.push('chyt');
      return true;
    }
    return false;
  }

  /** Něco hrdinu trefilo: odletí daným směrem a chvíli neposlouchá. */
  function odhod(x, y, z, doba) {
    h.stav = 'vzduch'; h.na = h.liana = null; h.plachti = false;
    h.rych.set(x, y, z); h.unos.set(0, 0, 0);
    h.omracen = doba; h.kojot = 0; h.pauzaLiany = 0.5; h.sek = 0;
    hra.udalosti.push('rana');
  }
  function spadl() {
    hra.pady++;
    hra.udalosti.push('duch');
    ozivKostrce();
    hra.oko.stav = 'klid'; hra.oko.cas = hra.oko.zasah = 0;
    // Unavený duch hrdinu udrží až o mech níž a tam zas trochu sebere sílu. Na chodidle není o co přijít.
    const unaven = hra.mech > 0 && hra.sily === 0;
    if (unaven && hra.mech === MECH.temeno) hra.sily = LADENI.duch.sily; // souboj se opakuje jen od začátku kola
    else if (unaven) { hra.mech--; hra.sily = 1; hra.udalosti.push('dolu'); } else if (hra.mech) hra.sily--;
    hra.trasa = uzelMechu(hra.mech);
    // Čím dál to má, tím déle letí.
    presun('duch', 1.7, null);
    h.doba = Math.min(3.5, 1.2 + h.od.distanceTo(h.bylCil) / 28);
  }

  function drobeni(dt) {
    for (const p of drobive) {
      if (p.cas > 0 || h.na === p) p.cas += dt;
      const pryc = p.cas > LADENI.drobeni;
      if (pryc && !p.pryc) hra.udalosti.push('praskla');
      p.pryc = pryc;
      if (p.cas > LADENI.drobeni + LADENI.dorust) { p.cas = 0; p.pryc = false; }
    }
  }

  function kostrciKrok(dt) {
    for (const k of kostrci) {
      if (!k.zije) continue;
      const { p } = k;
      a.copy(h.poz).applyMatrix4(p.inv).sub(k.poz);
      const blizko = Math.abs(a.y) < 2.4 && Math.abs(a.x) < 6 && Math.abs(a.z) < 6;
      k.omracen -= dt;
      if (k.omracen <= 0) {
        if (blizko) k.smer = Math.sign(a.x) || 1;
        k.poz.x += k.smer * (blizko ? 2.7 : 1.4) * dt;
        if (blizko) k.poz.z += Math.sign(a.z) * Math.min(Math.abs(a.z), 1.7 * dt);
        const od = Math.max(k.kde - k.dal, 0.6 - p.pul.x), po = Math.min(k.kde + k.dal, p.pul.x - 0.6);
        if (k.poz.x < od || k.poz.x > po) { k.poz.x = Math.max(od, Math.min(po, k.poz.x)); k.smer *= -1; }
        k.poz.z = Math.max(0.6 - p.pul.z, Math.min(p.pul.z - 0.6, k.poz.z));
      }
      const d = Math.hypot(a.x, a.z);
      if (h.sek > 0 && d < LADENI.dosah && Math.abs(a.y) < 1.8) {
        b.copy(h.smer).transformDirection(p.inv);
        if (d < 1 || (b.x * -a.x + b.z * -a.z) / d > -0.2) { k.zije = false; hra.udalosti.push('kosti'); continue; }
      }
      const zasazitelny = h.stav === 'zem' || h.stav === 'vzduch';
      if (zasazitelny && h.omracen <= 0 && k.omracen <= 0 && d < 0.85 && Math.abs(a.y) < 1.5) {
        k.omracen = 1;
        b.set(a.x, 0, a.z - 0.35).normalize().transformDirection(p.m); // trochu ven od těla
        odhod(b.x * 7, 6, b.z * 7, 0.45);
      }
    }
  }

  // Kamení padá širokou liánou vždycky tam, kde hrdina zrovna leze, takže stačí uhnout stranou.
  function kamenyKrok(dt) {
    const L = LADENI.kamen, l = h.stav === 'leze' && h.liana.kameny ? h.liana : null;
    if (l) {
      const pred = l.cas;
      l.cas += dt;
      const kolikaty = t => Math.floor((t - L.prvni) / L.kazdych);
      // Vždycky musí být čas uhnout. Při lezení stranou padá kámen kus před hrdinu.
      const stranou = l.kameny === 'stranou', daleko = l.pul.y - h.lok.y > (stranou ? 3.5 : 7);
      const novy = daleko && kolikaty(l.cas) > kolikaty(pred) && kameny.find(k => k.l === l && !k.zije);
      if (novy) { novy.zije = true; novy.poz.set(Math.max(-l.pul.x, Math.min(l.pul.x, h.lok.x + (stranou ? h.stranou * LADENI.lezeni * 0.5 : 0))), l.pul.y + 1, -0.6); hra.udalosti.push('kamen'); }
    }
    h.srazen -= dt;
    for (const k of kameny) if (k.zije) {
      k.poz.y -= L.rychlost * dt;
      if (k.poz.y < -k.l.pul.y - 1) k.zije = false;
      if (k.l === l && h.srazen <= 0 && Math.abs(k.poz.x - h.lok.x) < L.polomer + R && Math.abs(k.poz.y - h.lok.y - VYSKA / 2) < L.polomer + VYSKA / 2) {
        k.zije = false; h.srazen = L.srazi; h.poskok = 0;
        hra.udalosti.push('rana');
      }
    }
  }

  // Pěst buší po zádech jako po bleše: zaměří se, zastaví a teprve pak dopadne. Na temeni
  // mu to poručí Krkavčice, takže se buší do vlastní hlavy a rozdrtí i její kostrče.
  const busi = () => h.na === obr.zada ? obr.zada : h.na === obr.temeno && !hra.konec && hra.krkavcice.stav === 'pest' ? obr.temeno : null;
  function rukaKrok(dt) {
    const r = hra.ruka, L = LADENI.ruka, cil = obr.ruka, kde = busi();
    r.cas += dt;
    const jdi = stav => { r.stav = stav; r.cas = 0; };
    // Kdo na římsu teprve přijde, má chvilku na rozhled.
    if (r.stav === 'klid' && h.na && !kde) r.cas = L.klid - 0.5;
    let vyska = 7;
    if (r.stav === 'klid') {
      cil.mira += (0 - cil.mira) * Math.min(1, dt * 4);
      if (kde && r.cas > L.klid) { jdi('miri'); r.kde = kde; r.x = r.z = NaN; hra.udalosti.push('ruka'); }
      else if (cil.mira < 0.01) return;
    }
    const p = r.kde, uzke = p.pul.z <= L.sirka; // na úzké římse zabere pěst celou hloubku
    if (r.stav === 'miri') {
      if (r.cas < L.zamek) {
        a.copy(h.poz).applyMatrix4(p.inv);
        const cx = Math.max(-p.pul.x, Math.min(p.pul.x, a.x)), cz = uzke ? 0 : Math.max(-p.pul.z, Math.min(p.pul.z, a.z));
        if (Number.isNaN(r.x)) { r.x = cx; r.z = cz; }
        const k = Math.min(1, dt * 8);
        r.x += (cx - r.x) * k; r.z += (cz - r.z) * k;
      }
      cil.mira += (1 - cil.mira) * Math.min(1, dt * 7);
      if (r.cas >= L.miri) jdi('pada');
    } else if (r.stav === 'pada') {
      cil.mira = 1;
      vyska = 7 * Math.max(0, 1 - r.cas / L.pada);
      if (r.cas >= L.pada) {
        jdi('lezi');
        hra.udalosti.push('placnuti');
        const zasah = (x, z) => Math.abs(x - r.x) < L.sirka && (uzke || Math.abs(z - r.z) < L.sirka);
        for (const k of kostrci) if (k.zije && k.p === p && zasah(k.poz.x, k.poz.z)) { k.zije = false; hra.udalosti.push('kosti'); }
        a.copy(h.poz).applyMatrix4(p.inv);
        if ((h.stav === 'zem' || h.stav === 'vzduch') && zasah(a.x, a.z) && Math.abs(a.x) < p.pul.x + 0.4 && a.y > p.pul.y - 1 && a.y < p.pul.y + 3) {
          b.set((Math.sign(a.x - r.x) || 1) * (uzke ? 3 : 8), 0, uzke ? -11 : (Math.sign(a.z - r.z) || 1) * 8).transformDirection(p.m).multiplyScalar(11);
          odhod(b.x, 6, b.z, 0.7);
        }
      }
    } else if (r.stav === 'lezi') { vyska = 0; if (r.cas > L.lezi) jdi('klid'); }
    cil.bod.set(r.x, p.pul.y + PEST + vyska, r.z).applyMatrix4(p.m);
    obr.cast.trup.worldToLocal(cil.bod);
  }

  /**
   * Jak daleko k hrdinovi pohled oka dojde: 1 = vidí ho, míň = zastaví ho úkryt.
   * Počítají se nohy, takže platí přesně to, co je vidět na zemi: kdo stojí ve stínu, je skrytý.
   */
  const od = new Vector3(), kam = new Vector3();
  function videt() {
    let dosah = 1;
    for (const p of ukryty) {
      od.set(...OKO).applyMatrix4(obr.cast.hlava.matrixWorld).applyMatrix4(p.inv);
      kam.copy(h.poz); kam.y += 0.2; kam.applyMatrix4(p.inv).sub(od);
      let t0 = 0, t1 = 1;
      for (const o of ['x', 'y', 'z']) {
        if (Math.abs(kam[o]) < 1e-9) { if (Math.abs(od[o]) > p.pul[o]) t1 = -1; continue; }
        const u = (-p.pul[o] - od[o]) / kam[o], v = (p.pul[o] - od[o]) / kam[o];
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 < t1) dosah = Math.min(dosah, t0);
    }
    return dosah;
  }
  function okoKrok(dt) {
    const o = hra.oko, L = LADENI.oko;
    if (h.na) o.kde = h.na.oko;
    if (!o.kde || h.stav === 'duch' || h.vDechu) { o.stav = 'klid'; o.cas = o.zasah = 0; return; }
    o.cas += dt;
    if (o.cas > (o.stav === 'klid' ? L.klid[o.kde] : L[o.stav])) {
      o.stav = { klid: 'varovani', varovani: 'diva', diva: 'klid' }[o.stav];
      o.cas = o.zasah = 0;
      if (o.stav !== 'klid') hra.udalosti.push('oko-' + o.stav);
    }
    o.dosah = videt();
    o.vidi = o.dosah === 1;
    if (o.vidi && o.stav === 'diva') o.zasah += dt;
    if (o.zasah > L.vydrz) { hra.udalosti.push('hypnoza'); spadl(); }
  }

  hra.krkavcice = vytvorBoj(hra, { sily: LADENI.duch.sily, odhod, spadl });

  const skoc = () => {
    // Skok si nese rychlost toho, z čeho se odrazil — jinak by chodidlo hrdinovi ujelo.
    h.rych.y = LADENI.skok + Math.max(-1, Math.min(2, h.unos.y));
    h.unos.y = 0;
    h.stav = 'vzduch'; h.na = null; h.kojot = h.zasoba = 0;
    hra.udalosti.push('skok');
  };

  /** vstup: { x, y, skok, drzi, dopredu } — x/y je páčka, dopredu vodorovný směr pohledu */
  function podkrok(dt, vstup) {
    h.omracen -= dt; h.sek -= dt;
    if (h.omracen > 0) vstup = { ...vstup, x: 0, y: 0, skok: false, sek: false };
    if (vstup.sek && h.sek < -0.12 && (h.stav === 'zem' || h.stav === 'vzduch')) { h.sek = LADENI.sek; hra.udalosti.push('sek'); }
    const f = vstup.dopredu;
    const smer = new Vector3(-f.z * vstup.x + f.x * vstup.y, 0, f.x * vstup.x + f.z * vstup.y);
    if (smer.lengthSq() > 1) smer.normalize();

    // 1. Obr se pohne a vezme hrdinu s sebou.
    const nosic = h.na?.cast ?? null;
    if (nosic) M.copy(nosic.matrixWorld).invert();
    obr.cas += dt;
    const naDlani = nosic === obr.cast.dlanP;
    const naPazi = nosic === obr.cast.predloktiP || nosic === obr.cast.pazeP;
    if (naDlani) obr.zdvih = Math.min(1, obr.zdvih + dt / 7);
    else if (h.stav === 'zem') obr.zdvih = Math.max(0, obr.zdvih - dt / 5);
    obr.tras += ((naPazi ? 1 : 0) - obr.tras) * Math.min(1, dt * 0.8);
    obr.otoceni += ((obr.zdvih > 0.15 || naPazi || hra.oko.kde === 'paze' || hra.mech >= MECH.tlama ? 1 : 0) - obr.otoceni) * Math.min(1, dt * 0.7);
    obr.poza();
    for (const s of obr.dopady) hra.udalosti.push('dup' + s);
    if (nosic) {
      a.copy(h.poz);
      h.poz.applyMatrix4(M).applyMatrix4(nosic.matrixWorld);
      h.unos.subVectors(h.poz, a).divideScalar(dt);
    }

    if (!hra.rozhled) { // když kamera ukazuje kraj, nic hrdinu neohrozí
      drobeni(dt);
      kamenyKrok(dt);
      rukaKrok(dt);
      kostrciKrok(dt);
      hra.krkavcice.krok(dt);
      okoKrok(dt);
    }

    h.zasoba = vstup.skok ? LADENI.zasoba : h.zasoba - dt;
    h.pauzaLiany -= dt;

    // 2. Pohyby, které řídí hra: vyhoupnutí na římsu a záchrana duchem.
    if (h.stav === 'vyhoup' || h.stav === 'duch') {
      h.cas += dt;
      if (h.stav === 'duch') h.nahoru.lerp(b.set(0, 1, 0), 1 - Math.exp(-12 * dt)).normalize();
      const k = Math.min(1, h.cas / h.doba), s = k * k * (3 - 2 * k);
      const cil = mistoCile(h.cil, b);
      h.unos.subVectors(cil, h.bylCil).divideScalar(dt);
      h.bylCil.copy(cil);
      if (h.stav === 'duch') {
        a.lerpVectors(h.od, cil, 0.5);
        // Oblouk vede ven od těla, ať hrdina neproletí skrz obra.
        const ven = Math.hypot(a.x, a.z) || 1;
        a.x += a.x / ven * 16; a.z += a.z / ven * 16; a.y = Math.max(h.od.y, cil.y) + 6;
        h.poz.copy(h.od).multiplyScalar((1 - s) ** 2).addScaledVector(a, 2 * s * (1 - s)).addScaledVector(cil, s * s);
      } else { // po liáně průlezem, tělo podél ní; nahoře se vytáhne a vykročí na římsu
        const cesta = obr.prulez(h.prulez, h.lok), lezl = Math.min(1, h.cas / (h.doba - LADENI.vytah));
        h.vytah = Math.max(0, 1 - (h.doba - h.cas) / LADENI.vytah);
        if (h.vytah > 0 && h.cas - dt <= h.doba - LADENI.vytah) hra.udalosti.push('prulez');
        const v = Math.min(1, h.vytah), t = v * v * (3 - 2 * v);
        cesta.getPointAt(lezl, h.poz).lerp(cil, t).addScaledVector(SVISLE, 0.3 * Math.sin(Math.PI * t));
        // Tělo míří tam, kudy za chvíli projde hlava, takže se trefí do otvoru.
        const L = cesta.getLength(), hlava = lezl * L + VYSKA;
        cesta.getPointAt(Math.min(1, hlava / L), a).addScaledVector(SVISLE, Math.max(0, hlava - L)).sub(cesta.getPointAt(lezl, b)).normalize();
        h.nahoru.lerp(a.lerp(SVISLE, t), 1 - Math.exp(-14 * dt)).normalize();
      }
      // Přistane rovnou na nohách: koleno se hýbe tak rychle, že by mu jinak ujelo.
      if (k >= 1) { h.stav = 'zem'; h.na = h.cil.deska ?? h.cil; h.pauzaLiany = 0.25; h.opora = h.poz.y; }
      return;
    }

    if (h.stav !== 'leze') h.nahoru.set(0, 1, 0);

    // 3. Lezení: hrdina žije v souřadnicích liány, takže se s ní hýbe sám.
    if (h.stav === 'leze') {
      const l = h.liana;
      b.set(1, 0, 0).transformDirection(l.m);
      const stranou = Math.sign(-f.z * b.x + f.x * b.z) || 1;
      const rychle = LADENI.lezeni * (h.poskok > 0 ? 2.4 : 1);
      h.poskok -= dt;
      h.stranou = stranou * vstup.x;
      h.lok.x = Math.max(-l.pul.x, Math.min(l.pul.x, h.lok.x + stranou * vstup.x * LADENI.lezeni * dt));
      h.lok.y += (h.srazen > 0 ? -2.1 : h.poskok > 0 ? 1 : vstup.y) * rychle * dt;
      if (h.srazen > 0) h.lok.y = Math.max(h.lok.y, -l.pul.y - 0.6);
      if (!l.cil) h.lok.y = Math.min(h.lok.y, l.pul.y - 1);
      a.copy(h.poz);
      h.poz.copy(h.lok).applyMatrix4(l.m);
      h.unos.subVectors(h.poz, a).divideScalar(dt);
      h.nahoru.set(0, 1, 0).transformDirection(l.m);
      h.smer.set(0, 0, 1).transformDirection(l.m).setY(0).normalize();
      h.opora = h.poz.y;
      if (l.cil) l.cil.cast.worldToLocal(b.copy(h.poz));
      if (l.cil && (b.y > l.cil.bod.y - l.cil.pod || h.lok.y > l.pul.y)) { // hlava je těsně pod římsou
        presun('vyhoup', obr.prulez(l, h.lok).getLength() / LADENI.prulez + LADENI.vytah, l.cil);
        h.prulez = l; h.vytah = 0;
        return;
      }
      if (vstup.y < 0 && h.lok.y < -l.pul.y - 0.9) { h.stav = 'vzduch'; h.pauzaLiany = 0.4; h.rych.set(0, 0, 0); return; }
      if (h.zasoba > 0) {
        h.zasoba = 0;
        if (Math.abs(vstup.x) > 0.3) { // stranou podél stěny, třeba na vedlejší liánu
          b.set(1, 0, 0).transformDirection(l.m).multiplyScalar(stranou * Math.sign(vstup.x) * 7);
          h.pauzaLiany = 0.35; h.unos.multiplyScalar(0.5);
          h.rych.copy(b);
          skoc();
        } else if (vstup.y > 0.3) { h.poskok = 0.22; hra.udalosti.push('skok'); }
        else {
          h.pauzaLiany = 0.45;
          h.unos.set(0, 0, 0);
          h.rych.copy(smer).multiplyScalar(5).addScaledVector(h.smer, -3.5);
          skoc();
        }
      }
      return;
    }

    // 4. Chůze a let.
    if (chytLianu(smer)) return;
    h.kojot = h.stav === 'zem' ? LADENI.kojot : h.kojot - dt;
    if (h.zasoba > 0 && h.kojot > 0) skoc();
    const letel = h.stav === 'vzduch', pad = h.rych.y;
    // Duch unese hrdinu jen kousek. Z dlaně na hlavu ho ale nese celou cestu.
    if (!letel) h.dech = h.na?.cast === obr.cast.dlanP ? Infinity : LADENI.duch.nese;
    h.plachti = letel && vstup.drzi && h.rych.y < 0 && h.omracen <= 0 && h.dech > 0;
    if (h.plachti) h.dech -= dt;
    // Výdech z tlamy: kdo v něm drží mezerník, toho duch vynese nahoru. Koho jednou chytil, toho
    // donese, i když mezitím skončí — jinak by musel hráč trefit první vteřinu.
    if (!letel) h.unasen = false;
    const { dech } = obr;
    a.copy(h.poz).applyMatrix4(M.multiplyMatrices(dech.cast.matrixWorld, dech.ram).invert());
    const byl = h.vDechu;
    h.vDechu = letel && vstup.drzi && (dech.fouka || h.unasen) && ['x', 'y', 'z'].every(o => a[o] > dech.od[o] && a[o] < dech.do[o]);
    if (h.vDechu) {
      if (!byl && !h.unasen) hra.udalosti.push('dech');
      h.unasen = true;
      // Cestou ho srovná do hloubky římsy nahoře, jinak by ji zepředu minul.
      h.poz.addScaledVector(b.set(0, 0, 1).transformDirection(M.invert()), (-16.3 - a.z) * Math.min(1, dt * 2.5));
      h.plachti = true; h.dech = LADENI.duch.nese * 3; h.opora = h.poz.y;
      h.rych.y += (9.5 - h.rych.y) * (1 - Math.exp(-5 * dt));
    }

    const max = h.vDechu ? 4 : h.plachti ? LADENI.plachteni : LADENI.beh;
    const k = 1 - Math.exp(-(h.omracen > 0 ? 1 : letel ? LADENI.rozjezd * 0.5 : LADENI.rozjezd) * dt);
    h.rych.x += (smer.x * max - h.rych.x) * k;
    h.rych.z += (smer.z * max - h.rych.z) * k;
    if (smer.lengthSq() > 0.02) h.smer.lerp(smer, 1 - Math.exp(-14 * dt)).setY(0).normalize();

    h.poz.x += h.rych.x * dt;
    h.poz.z += h.rych.z * dt;
    if (letel) {
      h.unos.multiplyScalar(Math.exp(-dt / 1.2));
      h.poz.x += h.unos.x * dt;
      h.poz.z += h.unos.z * dt;
      if (!h.vDechu) h.rych.y -= (h.rych.y > 0 && vstup.drzi ? LADENI.tihaNahoru : LADENI.tihaDolu) * dt;
      h.rych.y = Math.max(h.rych.y, h.plachti ? -(nadMechem() ? LADENI.klesaniNadMechem : LADENI.klesani) : -LADENI.padMax);
      h.poz.y += h.rych.y * dt;
    } else {
      h.rych.y = 0;
      h.poz.y -= 0.3; // drží hrdinu u země, která mu klesá pod nohama
    }

    const zem = srazky();
    if (zem) {
      if (letel && pad < -3) hra.udalosti.push('dopad');
      h.stav = 'zem'; h.na = zem; h.rych.y = 0; h.plachti = false; h.opora = h.poz.y;
      if (zem.mech > hra.mech) {
        hra.mech = zem.mech; hra.napis = zem.napis;
        hra.sily = Math.min(LADENI.duch.sily, hra.sily + 1);
        hra.udalosti.push('mech');
      }
    } else if (!letel) {
      h.poz.y += 0.3;
      h.stav = 'vzduch'; h.na = null; h.unos.y = 0;
    }

    // 5. Pád není smrt.
    const mez = h.opora - LADENI.zachrana - (h.dech === Infinity ? 25 : 0); // z dlaně se letí hluboko
    // Z levého chodidla nevede cesta nahoru, takže ani tam hrdinu duch nenechá.
    if (h.poz.y < 0.2 || h.na?.cast === obr.cast.chodidloL || (h.stav === 'vzduch' && !h.plachti && h.poz.y < mez) || Math.hypot(h.poz.x, h.poz.z) > 170) spadl();
  }

  // Kde na trase hrdina je. Ve vzduchu se nemění, aby kamera při skoku neuhnula. Hledá se jen
  // poblíž posledního místa, jinak by kamera přeskočila na protější stranu těla.
  const { trasa } = obr, uzelMechu = m => trasa.findIndex(u => u.mech === m);
  function postup() {
    const nese = h.stav === 'zem' ? h.na.cast : h.stav === 'leze' ? h.liana.cast : null;
    if (!nese) return;
    a.copy(h.poz).applyMatrix4(M.copy(nese.matrixWorld).invert()).applyMatrix4(nese.userData.klid);
    // Zvednutá dlaň: kamera míří na obličej a nesmí uhnout, ani když hrdina jde ke kraji.
    if ((nese === obr.cast.dlanP || nese === obr.cast.predloktiP) && obr.zdvih > 0.1) { hra.trasa = uzelMechu(MECH.dlan); return; }
    let nej = Infinity, kde = hra.trasa;
    for (let i = Math.max(0, Math.floor(kde) - 4); i < Math.min(trasa.length - 1, Math.floor(hra.trasa) + 4); i++) {
      n.subVectors(trasa[i + 1].p, trasa[i].p);
      const t = Math.max(0, Math.min(1, b.subVectors(a, trasa[i].p).dot(n) / n.lengthSq()));
      const d = b.copy(trasa[i].p).addScaledVector(n, t).distanceToSquared(a);
      if (d < nej) { nej = d; kde = i + t; }
    }
    hra.trasa = kde;
  }

  hra.finale = vytvorFinale(hra);
  hra.krok = (dt, vstup) => {
    hra.udalosti.length = 0;
    if (hra.konec && !hra.prohra) { hra.finale.krok(dt, vstup.skok); obr.cas += dt; return obr.poza(); }
    const kusu = Math.max(1, Math.ceil(dt * 60 - 0.01));
    for (let i = 0; i < kusu; i++) {
      podkrok(dt / kusu, i ? { ...vstup, skok: false, sek: false } : vstup);
      if (!hra.konec) hra.cas += dt / kusu;
    }
    if (!hra.konec && hra.cas > LADENI.limit) { hra.konec = hra.prohra = true; hra.udalosti.push('prohra'); }
    postup();
  };

  const ka = new Vector3(), kb = new Vector3();
  const pohledUzlu = (u, v) => u.hlava ? v.copy(u.k).applyAxisAngle(SVISLE, obr.cast.hlava.rotation.y) : v.copy(u.k);
  hra.posunKamery = cil => {
    const i = Math.min(trasa.length - 2, Math.floor(hra.trasa));
    return cil.lerpVectors(pohledUzlu(trasa[i], ka), pohledUzlu(trasa[i + 1], kb), hra.trasa - i);
  };

  /** Přenese hrdinu na mech číslo `m` — pro ladění a pokračování. */
  hra.naMech = m => {
    hra.mech = m;
    if (m >= MECH.dlan) obr.otoceni = 1;
    obr.poza();
    mistoCile(mechCislo(m), h.poz); h.poz.y += 0.1;
    h.stav = 'vzduch'; h.na = h.liana = null; h.opora = h.poz.y;
    h.rych.set(0, 0, 0); h.unos.set(0, 0, 0);
    hra.trasa = uzelMechu(m);
  };
  hra.naMech(0);
  return hra;
}

/** Vodorovný směr pohledu kamery posazené na `posun` od hrdiny. */
export const pohledZ = (posun, cil = new Vector3()) => cil.copy(posun).setY(0).normalize().negate();
