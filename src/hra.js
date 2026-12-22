// Pravidla: hrdina, který chodí, skáče, leze a plachtí po pohyblivém obrovi.
// Nekreslí a nečte klávesy, takže jde celá odehrát testem v node.
import { Vector3, Matrix4, CatmullRomCurve3 } from '../vendor/three.core.js';
import { vytvorObra, PEST, TRASA, TRASA_MECHU } from './obr.js';

export const LADENI = {
  beh: 6.5, plachteni: 9, lezeni: 4.4, rozjezd: 12,
  skok: 10.8, tihaNahoru: 24, tihaDolu: 32, padMax: 26, klesani: 2.1, klesaniNadMechem: 6,
  kojot: 0.13, zasoba: 0.14,      // odpustí skok chvíli po hraně i chvíli před dopadem
  sek: 0.32, dosah: 2.3,          // jak dlouho seknutí trvá a kam dosáhne
  limit: 600,                     // za kolik vteřin dojde Poklop ke stromu života
  drobeni: 0.9, dorust: 3.5,      // za jak dlouho se sláma pod nohama utrhne a kdy zas naroste
  oko: { klid: 2.7, varovani: 1.1, diva: 1.7, vydrz: 0.4 },
  // Stín hrdinu sleduje do `zamek`, pak se zastaví a do `miri` je čas utéct.
  ruka: { klid: 1.6, zamek: 0.9, miri: 1.9, pada: 0.14, lezi: 0.55, sirka: 2.2 },
  duch: { sily: 3, nese: 0.35 },  // kolikrát chytí, než je potřeba nový mech, a jak dlouho v jednom skoku nese
  zachrana: 14,                   // o kolik metrů pod posledním mechem duch zasáhne
};
export const OKO = [0, 6.5, 8]; // odkud se oko dívá, v souřadnicích hlavy
const R = 0.4, VYSKA = 1.7;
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
    kojot: 0, zasoba: 0, pauzaLiany: 0, poskok: 0, cas: 0, doba: 0,
    od: new Vector3(), cil: null, bylCil: new Vector3(), cesta: null, sek: 0, omracen: 0,
  };
  for (const p of drobive) p.cas = 0;

  // Kostrči přecházejí po římse; poloha je v souřadnicích její části obra.
  const kostrc = (p, x) => ({ p, x0: x, poz: new Vector3(), smer: 1, zije: true, omracen: 0 });
  const kostrci = [kostrc(obr.bedra, -3.4), kostrc(obr.bedra, 0)];
  const temeno = mechy.find(p => p.mech === 5);
  kostrci.push(kostrc(temeno, -1), kostrc(temeno, 1.5), kostrc(temeno, 4));
  // Krkavčiny runy drží Poklopa v hypnóze. Kdo je všechny rozseká, vyhrál.
  const runy = [[-4.5, 3.4], [4.8, 3.2], [0, -3.6]].map(([x, z]) => ({ poz: new Vector3(x, 12.1, z), zije: true }));
  const ozivKostrce = () => { for (const k of kostrci) { k.zije = true; k.omracen = 0; k.poz.set(k.x0, k.p.stred.y + 0.35, k.p.stred.z); } };
  ozivKostrce();

  const hra = {
    obr, h, kostrci, runy, mech: 0, trasa: 0, cas: 0, pady: 0, sily: LADENI.duch.sily, konec: false, prohra: false, udalosti: [], napis: '',
    oko: { stav: 'klid', cas: 0, zasah: 0, vidi: true, dosah: 1 }, ruka: { stav: 'klid', cas: 0 },
  };

  const bodMechu = (cil = new Vector3()) => {
    const p = mechy.find(m => m.mech === hra.mech);
    return cil.copy(p.bod).applyMatrix4(p.cast.matrixWorld);
  };

  function presun(stav, doba, cil) {
    h.stav = stav; h.doba = doba; h.cas = 0; h.cil = cil;
    h.od.copy(h.poz); h.rych.set(0, 0, 0); h.unos.set(0, 0, 0);
    h.na = h.liana = null; h.plachti = false;
    if (!cil) h.cil = mechy.find(m => m.mech === hra.mech);
    // Římsu přelézá zvenku: ven zpod ní, nahoru podél hrany a teprve pak dovnitř.
    if (cil) {
      const { x, y } = cil.bod, v = cil.okraj - 0.75;
      h.cesta = new CatmullRomCurve3([
        cil.cast.worldToLocal(h.od.clone()), new Vector3(x, y - cil.pod, v), new Vector3(x, y - 0.6, v - 0.05), new Vector3(x, y + 0.35, v + 0.25), cil.bod,
      ], false, 'centripetal');
      h.doba = h.cesta.getLength() / 8;
    }
    h.bylCil.copy(h.cil.bod).applyMatrix4(h.cil.cast.matrixWorld);
  }

  // Vytlačí hrdinu z těles. Ze šikmé podlahy jen svisle, jinak by po ní klouzal.
  function srazky() {
    let zem = null;
    for (let kolo = 0; kolo < 2; kolo++) for (const p of pevne) if (!p.pryc) for (const vy of [R, VYSKA - R]) {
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
      } else {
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
    return Math.abs(a.x) < p.pul.x - 0.5 && Math.abs(a.z) < p.pul.z - 0.5 && a.y > 0 && a.y < 7;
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
    // Unavený duch hrdinu udrží až o mech níž a tam zas trochu sebere sílu. Na chodidle není o co přijít, tam chytá zadarmo.
    if (!hra.mech || hra.sily-- > 0) return presun('duch', 1.7, null);
    hra.mech--; hra.sily = 1;
    hra.udalosti.push('dolu');
    presun('duch', 2.4, null);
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
      a.copy(h.poz).applyMatrix4(M.copy(p.cast.matrixWorld).invert()).sub(k.poz);
      const blizko = Math.abs(a.y) < 2.4 && Math.abs(a.x) < 5 && Math.abs(a.z) < 4;
      k.omracen -= dt;
      if (k.omracen <= 0) {
        if (blizko) k.smer = Math.sign(a.x) || 1;
        k.poz.x += k.smer * (blizko ? 2.7 : 1.4) * dt;
        if (blizko) k.poz.z += Math.sign(a.z) * Math.min(Math.abs(a.z), 1.5 * dt);
        const kraj = p.pul.x - 0.6;
        if (Math.abs(k.poz.x - p.stred.x) > kraj) { k.poz.x = p.stred.x + Math.sign(k.poz.x - p.stred.x) * kraj; k.smer *= -1; }
      }
      const d = Math.hypot(a.x, a.z);
      if (h.sek > 0 && d < LADENI.dosah && Math.abs(a.y) < 1.8) {
        b.copy(h.smer).transformDirection(M);
        if (d < 1 || (b.x * -a.x + b.z * -a.z) / d > -0.2) { k.zije = false; hra.udalosti.push('kosti'); continue; }
      }
      const zasazitelny = h.stav === 'zem' || h.stav === 'vzduch';
      if (zasazitelny && h.omracen <= 0 && k.omracen <= 0 && d < 0.85 && Math.abs(a.y) < 1.5) {
        k.omracen = 1;
        b.set(a.x, 0, a.z).normalize().transformDirection(p.cast.matrixWorld);
        odhod(b.x * 7, 6, b.z * 7 - 2.5, 0.45);
      }
    }
  }

  function runyKrok() {
    if (hra.mech < 5 || h.sek <= 0) return;
    a.copy(h.poz); obr.cast.hlava.worldToLocal(a);
    for (const r of runy) if (r.zije && Math.hypot(a.x - r.poz.x, a.z - r.poz.z) < LADENI.dosah && Math.abs(a.y - r.poz.y) < 2.5) {
      r.zije = false;
      hra.udalosti.push('runa');
      if (!runy.some(q => q.zije)) {
        hra.konec = true; hra.udalosti.push('cil');
        for (const k of kostrci) k.zije = false; // kouzlo pominulo, rozpadnou se
      }
    }
  }

  // Pěst buší po zádech jako po bleše: zaměří se, zastaví a teprve pak dopadne.
  function rukaKrok(dt) {
    const r = hra.ruka, L = LADENI.ruka, cil = obr.ruka;
    const naZadech = h.stav === 'zem' && h.na === obr.zada;
    r.cas += dt;
    const jdi = stav => { r.stav = stav; r.cas = 0; };
    const vrch = obr.zada.stred.y + 0.35, dole = vrch + PEST;
    // Kdo na římsu teprve přijde, má chvilku na rozhled.
    if (r.stav === 'klid' && h.na && !naZadech) r.cas = L.klid - 0.5;
    if (r.stav === 'klid') {
      cil.mira += (0 - cil.mira) * Math.min(1, dt * 4);
      if (naZadech && r.cas > L.klid) { jdi('miri'); hra.udalosti.push('ruka'); }
    } else if (r.stav === 'miri') {
      if (r.cas < L.zamek) {
        a.copy(h.poz); obr.cast.trup.worldToLocal(a);
        const cx = Math.max(-9, Math.min(2.6, a.x));
        if (cil.mira < 0.05) cil.bod.x = cx;
        cil.bod.x += (cx - cil.bod.x) * Math.min(1, dt * 8);
      }
      cil.bod.y = dole + 6; cil.bod.z = obr.zada.stred.z;
      cil.mira += (1 - cil.mira) * Math.min(1, dt * 7);
      if (r.cas >= L.miri) jdi('pada');
    } else if (r.stav === 'pada') {
      cil.mira = 1;
      cil.bod.y = dole + 6 * Math.max(0, 1 - r.cas / L.pada);
      if (r.cas >= L.pada) {
        jdi('lezi');
        hra.udalosti.push('placnuti');
        a.copy(h.poz); obr.cast.trup.worldToLocal(a);
        if ((h.stav === 'zem' || h.stav === 'vzduch') && Math.abs(a.x - cil.bod.x) < L.sirka && a.x < 3 && a.y > vrch - 1 && a.y < vrch + 3)
          odhod((Math.sign(a.x - cil.bod.x) || 1) * 3, 6, -11, 0.7);
      }
    } else if (r.cas > L.lezi) jdi('klid');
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
    const nese = h.na?.cast;
    if (nese) o.naPazi = nese === obr.cast.pazeP || nese === obr.cast.predloktiP;
    if (!o.naPazi || h.stav === 'duch') { o.stav = 'klid'; o.cas = o.zasah = 0; return; }
    o.cas += dt;
    if (o.cas > L[o.stav]) {
      o.stav = { klid: 'varovani', varovani: 'diva', diva: 'klid' }[o.stav];
      o.cas = o.zasah = 0;
      if (o.stav !== 'klid') hra.udalosti.push('oko-' + o.stav);
    }
    o.dosah = videt();
    o.vidi = o.dosah === 1;
    if (o.vidi && o.stav === 'diva') o.zasah += dt;
    if (o.zasah > L.vydrz) { hra.udalosti.push('hypnoza'); spadl(); }
  }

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
    if (naDlani) obr.zdvih = Math.min(1, obr.zdvih + dt / 6);
    else if (h.stav === 'zem' && hra.mech < 5) obr.zdvih = Math.max(0, obr.zdvih - dt / 4);
    obr.tras += ((naPazi ? 1 : 0) - obr.tras) * Math.min(1, dt * 0.8);
    obr.otoceni += ((obr.zdvih > 0.15 || hra.oko.naPazi ? 1 : 0) - obr.otoceni) * Math.min(1, dt * 0.7);
    obr.poza();
    for (const s of obr.dopady) hra.udalosti.push('dup' + s);
    if (nosic) {
      a.copy(h.poz);
      h.poz.applyMatrix4(M).applyMatrix4(nosic.matrixWorld);
      h.unos.subVectors(h.poz, a).divideScalar(dt);
    }

    drobeni(dt);
    rukaKrok(dt);
    kostrciKrok(dt);
    runyKrok();
    okoKrok(dt);

    h.zasoba = vstup.skok ? LADENI.zasoba : h.zasoba - dt;
    h.pauzaLiany -= dt;

    // 2. Pohyby, které řídí hra: vyhoupnutí na římsu a záchrana duchem.
    if (h.stav === 'vyhoup' || h.stav === 'duch') {
      h.cas += dt;
      h.nahoru.lerp(b.set(0, 1, 0), 1 - Math.exp(-12 * dt)).normalize();
      const k = Math.min(1, h.cas / h.doba), s = k * k * (3 - 2 * k);
      const cil = b.copy(h.cil.bod).applyMatrix4(h.cil.cast.matrixWorld);
      h.unos.subVectors(cil, h.bylCil).divideScalar(dt);
      h.bylCil.copy(cil);
      if (h.stav === 'duch') {
        a.lerpVectors(h.od, cil, 0.5);
        a.y = Math.max(h.od.y, cil.y) + 8; a.z -= 9;
        h.poz.copy(h.od).multiplyScalar((1 - s) ** 2).addScaledVector(a, 2 * s * (1 - s)).addScaledVector(cil, s * s);
      } else h.cesta.getPointAt(1 - (1 - k) ** 2, h.poz).applyMatrix4(h.cil.cast.matrixWorld);
      // Přistane rovnou na nohách: koleno se hýbe tak rychle, že by mu jinak ujelo.
      if (k >= 1) { h.stav = 'zem'; h.na = h.cil; h.pauzaLiany = 0.25; }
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
      h.lok.x = Math.max(-l.pul.x, Math.min(l.pul.x, h.lok.x + stranou * vstup.x * LADENI.lezeni * dt));
      h.lok.y += (h.poskok > 0 ? 1 : vstup.y) * rychle * dt;
      a.copy(h.poz);
      h.poz.copy(h.lok).applyMatrix4(l.m);
      h.unos.subVectors(h.poz, a).divideScalar(dt);
      h.nahoru.set(0, 1, 0).transformDirection(l.m);
      h.smer.set(0, 0, 1).transformDirection(l.m).setY(0).normalize();
      b.copy(h.poz); l.cil.cast.worldToLocal(b);
      if (b.y > l.cil.bod.y - l.cil.pod || h.lok.y > l.pul.y) { // hlava je těsně pod římsou
        presun('vyhoup', 0, l.cil);
        hra.udalosti.push('skok');
        return;
      }
      if (vstup.y < 0 && h.lok.y < -l.pul.y - 0.9) { h.stav = 'vzduch'; h.pauzaLiany = 0.4; h.rych.set(0, 0, 0); return; }
      if (h.zasoba > 0) {
        h.zasoba = 0;
        if (vstup.y > 0.3) { h.poskok = 0.22; hra.udalosti.push('skok'); }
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

    const max = h.plachti ? LADENI.plachteni : LADENI.beh;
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
      h.rych.y -= (h.rych.y > 0 && vstup.drzi ? LADENI.tihaNahoru : LADENI.tihaDolu) * dt;
      h.rych.y = Math.max(h.rych.y, h.plachti ? -(nadMechem() ? LADENI.klesaniNadMechem : LADENI.klesani) : -LADENI.padMax);
      h.poz.y += h.rych.y * dt;
    } else {
      h.rych.y = 0;
      h.poz.y -= 0.3; // drží hrdinu u země, která mu klesá pod nohama
    }

    const zem = srazky();
    if (zem) {
      if (letel && pad < -3) hra.udalosti.push('dopad');
      h.stav = 'zem'; h.na = zem; h.rych.y = 0; h.plachti = false;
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
    const mez = bodMechu(b).y - LADENI.zachrana;
    // Z levého chodidla nevede cesta nahoru, takže ani tam hrdinu duch nenechá.
    if (h.poz.y < 0.2 || h.na?.cast === obr.cast.chodidloL || (h.stav === 'vzduch' && !h.plachti && h.poz.y < mez) || Math.hypot(h.poz.x, h.poz.z) > 80) spadl();
  }

  // Kde na trase hrdina je. Ve vzduchu se nemění, aby kamera při skoku neuhnula.
  function postup() {
    const nese = h.stav === 'zem' ? h.na.cast : h.stav === 'leze' ? h.liana.cast : null;
    if (!nese) return;
    a.copy(h.poz).applyMatrix4(M.copy(nese.matrixWorld).invert()).applyMatrix4(nese.userData.klid);
    // Zvednutá dlaň: kamera míří na hlavu a nesmí uhnout, ani když hrdina jde ke kraji.
    if (nese === obr.cast.dlanP && obr.zdvih > 0.1) { hra.trasa = TRASA_MECHU[4]; return; }
    let nej = Infinity, kde = hra.trasa;
    for (let i = 0; i < TRASA.length - 1; i++) {
      n.subVectors(TRASA[i + 1].p, TRASA[i].p);
      const t = Math.max(0, Math.min(1, b.subVectors(a, TRASA[i].p).dot(n) / n.lengthSq()));
      const d = b.copy(TRASA[i].p).addScaledVector(n, t).distanceToSquared(a);
      if (d < nej) { nej = d; kde = i + t; }
    }
    hra.trasa = kde;
  }

  hra.krok = (dt, vstup) => {
    hra.udalosti.length = 0;
    const kusu = Math.max(1, Math.ceil(dt * 60 - 0.01));
    for (let i = 0; i < kusu; i++) {
      podkrok(dt / kusu, i ? { ...vstup, skok: false, sek: false } : vstup);
      if (!hra.konec) hra.cas += dt / kusu;
    }
    if (!hra.konec && hra.cas > LADENI.limit) { hra.konec = hra.prohra = true; hra.udalosti.push('prohra'); }
    postup();
  };

  hra.posunKamery = cil => {
    const i = Math.min(TRASA.length - 2, Math.floor(hra.trasa));
    return cil.lerpVectors(TRASA[i].k, TRASA[i + 1].k, hra.trasa - i);
  };

  /** Přenese hrdinu na mech číslo `m` — pro ladění a pokračování. */
  hra.naMech = m => {
    hra.mech = m;
    bodMechu(h.poz); h.poz.y += 0.1;
    h.stav = 'vzduch'; h.na = h.liana = null;
    h.rych.set(0, 0, 0); h.unos.set(0, 0, 0);
    hra.trasa = TRASA_MECHU[m];
  };
  hra.naMech(0);
  return hra;
}

/** Vodorovný směr pohledu kamery posazené na `posun` od hrdiny. */
export const pohledZ = (posun, cil = new Vector3()) => cil.copy(posun).setY(0).normalize().negate();
