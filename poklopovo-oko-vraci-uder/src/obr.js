// Obr: kostra, chůze, plochy k lezení a trasa vzhůru. Nekreslí, jde testovat v node.
//
// Poklop stojí v počátku a hledí k +Z. Neposouvá se on, ale krajina pod ním.
// Tělo je obří, ale všechno, čeho se dotýká hrdina (římsy, mezery, liány), je v jeho měřítku.
//
// Trasa vede kolem těla, proto má každá plocha svou STRANU. Stěna se popisuje vždycky stejně:
//   u = podél stěny (na obrazovce doleva), v = nahoru, z = záporné ven od těla.
import { Object3D, Vector3, Matrix4, Quaternion, CatmullRomCurve3 } from '../vendor/three.core.js';

export const ZADY = 0, BOK = Math.PI / 2, CELEM = Math.PI; // na kterou stranu stěna hledí

const KROK_DELKA = 22, KROK_DOBA = 9, OPORA = 0.6;
export const RYCHLOST = KROK_DELKA / (KROK_DOBA * OPORA);
export const VYSKA_OBRA = 143;
const PAZE = 34, PREDLOKTI = 32, KOST = 19, LYTKO = 0.62;
const KYCEL_X = 13, KYCEL_Y = 42, KOTNIK_Y = 5.6;
const TELO = [22, 35, 9], HLAVA = [17, 14.5, 14]; // poloviční rozměry trupu a hlavy
const SED_Y = 9; // jak vysoko má kyčle, když sedí
const RAMENO = [22, 60, 0], KRK = 71.5, TEMENO_V = 29.4;
export const PEST = 2.6;          // půl výšky pěsti
export const OKO = [0, 16, 18.6]; // odkud se oko dívá, v souřadnicích hlavy

// Mechy podle jména: pravidla ani testy se nesmí opírat o holá čísla.
export const MECH = { chodidlo: 0, koleno: 1, opasek: 2, bok: 3, bricho: 4, zada: 5, lopatka: 6, rameno: 7, dlan: 8, tlama: 9, oboci: 10, temeno: 11 };

const hladce = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const OSA_X = new Vector3(1, 0, 0);
const otoc = strana => new Matrix4().makeRotationY(strana);
/** Bod stěny v souřadnicích její části. */
export const naStene = (strana, u, v, z) => new Vector3(u, v, z).applyMatrix4(otoc(strana));

// Na paži: za úkryt se dá schovat před okem, překážku je potřeba přeskočit.
export const UKRYTY = [['pazeP', -13, -2.6], ['pazeP', -25, 2.6], ['predloktiP', -3.5, -2.6], ['predloktiP', -13.5, 2.6], ['predloktiP', -23.5, -2.6]];
export const PREKAZKY = [['pazeP', -19], ['predloktiP', -8.5], ['predloktiP', -19]];

export function vytvorObra() {
  const koren = new Object3D();
  const cast = { koren };
  const pridej = (jmeno, rodic, x, y, z) => {
    const o = cast[jmeno] = new Object3D();
    o.name = jmeno;
    o.position.set(x, y, z);
    cast[rodic].add(o);
    return o;
  };
  pridej('trup', 'koren', 0, KYCEL_Y, 0);
  pridej('hlava', 'trup', 0, KRK, 1);
  for (const [s, x] of [['P', -1], ['L', 1]]) {
    pridej('stehno' + s, 'koren', x * KYCEL_X, KYCEL_Y, 0);
    pridej('holen' + s, 'koren', x * KYCEL_X, 23.5, 0);
    pridej('koleno' + s, 'koren', x * KYCEL_X, 23.5, 0); // sedí na koleni, ale nenaklání se
    pridej('lytko' + s, 'koren', x * KYCEL_X, 12.5, 0);  // totéž v půlce lýtka
    pridej('chodidlo' + s, 'koren', x * KYCEL_X, KOTNIK_Y, 0);
    pridej('paze' + s, 'trup', x * RAMENO[0], RAMENO[1], 0);
    pridej('predlokti' + s, 'paze' + s, x * PAZE, 0, 0);
    pridej('dlan' + s, 'predlokti' + s, x * PREDLOKTI, 0, 0);
  }
  // Pohyblivé kusy: houpačka, žebra, lana a knoflíky na břiše, obratle, náušnice a obočí.
  pridej('houpacka', 'trup', 3.5, 11, -11);
  for (let i = 0; i < 3; i++) { pridej('zebro' + i, 'trup', 0, 0, 0); pridej('obratel' + i, 'trup', 0, 0, 0); }
  [6, -3].forEach((u, i) => pridej('lano' + i, 'trup', ...naStene(CELEM, u, 31, -11.4)).rotation.y = CELEM);
  for (let i = 0; i < 5; i++) pridej('knoflik' + i, 'trup', 0, 0, 0);
  [-4.6, 3.2].forEach((u, i) => pridej('nausnice' + i, 'hlava', ...naStene(BOK, u, 33.2, -19.5)).rotation.y = BOK);
  pridej('oboci', 'hlava', 0, 0, 0);

  // --- plochy ---------------------------------------------------------------
  const plochy = [];
  function kvadr(c, typ, stred, pul, { strana = 0, ...extra } = {}) {
    const ram = otoc(strana);
    const p = {
      cast: cast[c], typ, pul: new Vector3(...pul), ram,
      mistni: ram.clone().multiply(new Matrix4().makeTranslation(...stred)),
      m: new Matrix4(), inv: new Matrix4(), ...extra,
    };
    plochy.push(p);
    return p;
  }
  // Vršek římsy je ve `v`, ať se dá trasa číst přímo z čísel.
  const rimsa = (c, typ, u1, u2, v, z1, z2, extra) =>
    kvadr(c, typ, [(u1 + u2) / 2, v - 0.35, (z1 + z2) / 2], [(u2 - u1) / 2, 0.35, (z2 - z1) / 2], extra);
  // Liána visí na stěně. `cil` = kam se z ní vyleze: [část, u, v, z, průlez [u, z], jak hluboko pod římsou
  // k němu odbočí]. Liána vede průlezem skrz římsu, takže hrdina nikdy neobchází převis.
  // Liána bez cíle končí ve vzduchu a musí se z ní přeskočit na další.
  const liana = (c, u, v1, v2, z, cil, { sirka = 1.3, strana = 0, ...extra } = {}) =>
    kvadr(c, 'liana', [u, (v1 + v2) / 2, z], [sirka, (v2 - v1) / 2, 0.12], {
      strana, ...extra,
      cil: cil && { cast: cast[cil[0]], ram: otoc(strana), bod: new Vector3(cil[1], cil[2], cil[3]), otvor: cil[4], pod: cil[5] ?? 2.6 },
    });
  // `bod` mechu je v souřadnicích jeho stěny.
  const mech = (jmeno, bod, napis, extra) => ({ mech: MECH[jmeno], bod: new Vector3(...bod), napis, ...extra });

  // --- tělo -------------------------------------------------------------------
  const dlanMech = mech('dlan', [-7.5, 3.4, 0], 'Dlaň');
  for (const [s, x] of [['P', -1], ['L', 1]]) {
    const volna = s === 'L' ? { volna: true } : {}; // levá ruka jen buší, hrdina po ní nechodí
    const oko = s === 'P' ? { oko: 'paze' } : {};
    kvadr('chodidlo' + s, 'telo', [0, -2.8, 0.6], [7, 2.8, 15]);
    kvadr('chodidlo' + s, 'telo', [0, 1, 0], [5, 1.2, 4.8]); // kotník, ať se nedá zajít pod holeň
    kvadr('holen' + s, 'telo', [0, -9.5, 0], [5, 9.5, 5]);
    kvadr('stehno' + s, 'telo', [0, -9, 0], [6.5, 10.5, 6]);
    kvadr('paze' + s, 'telo', [x * PAZE / 2, 0, 0], [PAZE / 2, 3.7, 6], { ...volna, ...oko });
    kvadr('predlokti' + s, 'telo', [x * PREDLOKTI / 2, 0, 0], [PREDLOKTI / 2 + 0.3, 3.5, 5.8], { ...volna, ...oko });
  }
  kvadr('trup', 'telo', [0, TELO[1], 0], TELO);
  kvadr('hlava', 'telo', [0, HLAVA[1], 0], HLAVA);
  for (const x of [-1, 1]) kvadr('hlava', 'roh', [x * 14.5, 31.5, -8], [1.7, 4, 1.7]);

  // --- nohy -------------------------------------------------------------------
  rimsa('chodidloP', 'mech', -6, 6, 0.1, -14.2, -7, mech('chodidlo', [0, 0.1, -11.5], 'Chodidlo'));
  liana('holenP', 3.4, -18.8, -13.6, -5.15, ['lytkoP', 5.4, 0, -10.4, [4, -7.8]]);
  // Lýtko: sláma se drolí na noze, která se kýve.
  rimsa('lytkoP', 'rimsa', 2.4, 10, 0, -13.5, -4);
  rimsa('lytkoP', 'drobiva', -0.2, 1.6, 0.6, -13, -8.5);
  rimsa('lytkoP', 'drobiva', -2.8, -1, 1.2, -13, -8.5);
  rimsa('lytkoP', 'rimsa', -11, -4.1, 1.8, -13.5, -4);
  liana('holenP', -3.6, -13.6, -5.8, -5.15, ['kolenoP', -2, 0, -11.6, [-3.8, -11.5], 6.4]);
  // Kolena: římsy jsou hluboké, stehno nad nimi zametá.
  const kolenoMech = mech('koleno', [-2, 0, -11], 'Koleno');
  rimsa('kolenoP', 'mech', -7, 12, 0, -14, -4.5, kolenoMech);
  rimsa('kolenoL', 'rimsa', -12, 7, 0, -14, -4.5);
  // Plošina vedle nohy: bez ní hrdina při skoku z pravého kolena propadl mezi římsou a nohou.
  rimsa('kolenoL', 'rimsa', -12, -7, 0, -5, 6.5);
  // Stehno: širokou liánou padá kamení.
  liana('stehnoL', 0, -17.6, -2.2, -6.15, ['trup', 14.6, 2, -11.4, [13, -9.8], 4.4], { sirka: 3.6, kameny: true });

  // --- opasek a bok -----------------------------------------------------------
  rimsa('trup', 'mech', 9, 24, 2, -13.3, -9, mech('opasek', [14, 2, -11.2], 'Opasek'));
  kvadr('houpacka', 'houpacka', [0, -9, 0], [1.5, 0.3, 1.4]); // mezeru samotné plachtění nepřekoná
  const pas = rimsa('trup', 'rimsa', -21, -2, 2, -13.3, -9);
  liana('trup', -17, 2.4, 13.2, -9.15, ['trup', -18.2, 14, -11.4, [-17, -9.8]]);
  const bokMech = mech('bok', [-18, 14, -11.2], 'Bok');
  rimsa('trup', 'mech', -26.5, -13, 14, -13.4, -9, bokMech);
  rimsa('trup', 'mech', 4, 9, 14, -26.5, -22, { ...bokMech, bod: new Vector3(7, 14, -24), strana: BOK });
  // Žebra se s dechem vysouvají z boku a zase mizí.
  [[1.4, 15.6], [-3, 17.2], [-7.4, 18.8]].forEach(([u, v], i) => rimsa('zebro' + i, 'zebro', u - 1.6, u + 1.6, v, -22, -17.8, { strana: BOK }));
  rimsa('trup', 'rimsa', -13.5, -10, 20.4, -26.5, -22, { strana: BOK });

  // --- břicho -----------------------------------------------------------------
  rimsa('trup', 'rimsa', 11, 26.5, 20.4, -13.5, -9, { strana: CELEM });
  for (const i of [0, 1]) liana('lano' + i, 0, -10, -2, 0, null); // na laně se visí, nestojí
  rimsa('trup', 'mech', -21, -8, 20.4, -13.5, -9, mech('bricho', [-13, 20.4, -11.4], 'Břicho', { strana: CELEM }));
  liana('trup', -11, 20.8, 27.5, -9.15, null, { strana: CELEM });
  liana('trup', -15.5, 25.5, 31.6, -9.15, ['trup', -14.2, 32.4, -11.4, [-15.5, -9.8]], { strana: CELEM });
  rimsa('trup', 'rimsa', -21, -11.8, 32.4, -13.4, -9, { strana: CELEM });
  for (let i = 0; i < 5; i++) rimsa('knoflik' + i, 'knoflik', -10.6 + i * 4.4, -8 + i * 4.4, 32.6, -13.2, -9, { strana: CELEM });
  rimsa('trup', 'rimsa', 11.2, 26.5, 32.4, -13.4, -9, { strana: CELEM });
  // Most z drolivé slámy pod paží: tady se nesmí zastavit.
  rimsa('trup', 'rimsa', -13.4, -9.8, 32.4, -26.5, -22, { strana: BOK });
  for (let i = 0; i < 6; i++) rimsa('trup', 'drobiva', -9 + i * 3, -6.8 + i * 3, 32.4, -26.2, -22, { strana: BOK });

  // --- záda -------------------------------------------------------------------
  const zadaMech = mech('zada', [-18, 32.4, -11.2], 'Záda');
  rimsa('trup', 'mech', 9, 13.4, 32.4, -26.5, -22, { ...zadaMech, bod: new Vector3(11, 32.4, -24), strana: BOK });
  rimsa('trup', 'mech', -26.5, -14, 32.4, -13.4, -9, zadaMech);
  const zada = rimsa('trup', 'rimsa', -12.6, 10.5, 33, -15, -9); // tady buší pěst
  liana('trup', 8.6, 33.4, 42, -9.15, null);
  liana('trup', 4, 39.5, 47, -9.15, null);
  liana('trup', -0.6, 44.5, 52.2, -9.15, ['trup', 0.8, 53, -11.4, [-0.6, -9.8]]);
  rimsa('trup', 'mech', -5, 6.8, 53, -13.4, -9, mech('lopatka', [1, 53, -11.2], 'Lopatka'));
  // Páteř: obratle zajíždějí do zad. Pak se po břečťanu přelézá stranou, a shora padá kamení.
  [[8.8, 54.6], [12.4, 56.2], [16, 57.8]].forEach(([u, v], i) => rimsa('obratel' + i, 'zebro', u - 1.4, u + 1.4, v, -9, -4.8));
  rimsa('trup', 'rimsa', 18.4, 26, 59.4, -13.4, -9);
  liana('trup', 4, 61, 69.6, -9.15, null, { sirka: 12, kameny: 'stranou' });
  const ramenoMech = mech('rameno', [-16, 63.9, -11.2], 'Rameno');
  rimsa('trup', 'mech', -31, -10, 63.9, -13.4, -9, ramenoMech);
  rimsa('trup', 'mech', -31, -22.2, 63.9, -9, -5.6, ramenoMech);

  // --- paže -------------------------------------------------------------------
  for (const [c, x, z] of UKRYTY) kvadr(c, 'ukryt', [x, 6.2, z], [0.6, 2.8, 2.4]);
  for (const [c, x] of PREKAZKY) kvadr(c, 'prekazka', [x, 4.1, 0], [0.45, 0.5, 5.8]);
  kvadr('dlanP', 'mech', [-7.5, 2.2, 0], [8, 1.2, 7.5], dlanMech);
  for (const z of [-5.4, -1.8, 1.8, 5.4]) kvadr('dlanP', 'telo', [-18.5, 1.9, z], [3.4, 0.9, 1.3], dlanMech);
  kvadr('dlanL', 'telo', [3.6, 0, 0], [3.2, PEST, 3.4], { volna: true }); // sevřená pěst

  // --- obličej: zuby pod okem, vydechující tlama, obočí -------------------------
  const tvar = { strana: CELEM };
  const tlamaMech = mech('tlama', [11, 4, -18], 'Tlama', tvar); // i zuby: kdo na ně z dlaně doletí, má mech
  rimsa('hlava', 'mech', 5, 18, 4, -22, -14, tlamaMech);
  for (const [u1, u2, typ] of [[0.4, 3.8, 'zub'], [-5.2, -1.4, 'zub'], [-11.2, -7, 'zub']])
    kvadr('hlava', typ, [(u1 + u2) / 2, 2, -16.8], [(u2 - u1) / 2, 2, 2.8], { ...tlamaMech, oko: 'tvar' });
  kvadr('hlava', 'ukryt', [-3.3, 9, -16.8], [1.7, 0.4, 2.8], tvar);     // pysk nad zubem: stín je pod ním
  kvadr('hlava', 'ukryt', [-8.2, 5.9, -15.6], [0.5, 1.9, 1.6], tvar);   // kel: stín je za ním
  const dech = { cast: cast.hlava, ram: otoc(CELEM), od: new Vector3(-23, 3, -22), do: new Vector3(-11.3, 27, -14), fouka: false };
  rimsa('hlava', 'mech', -11, -1.2, 24, -19, -14, mech('oboci', [-8, 24, -16.3], 'Obočí', tvar));
  rimsa('oboci', 'oboci', 0.2, 5.8, 24.5, -18.5, -14, tvar);
  rimsa('hlava', 'rimsa', 7.2, 21.5, 25, -18.5, -14, tvar);

  // --- spánek a temeno ----------------------------------------------------------
  rimsa('hlava', 'rimsa', -18.5, -9, 25, -21.5, -17, { strana: BOK });
  for (const i of [0, 1]) kvadr('nausnice' + i, 'houpacka', [0, -8.8, 0], [1.4, 0.3, 1.5]);
  rimsa('hlava', 'rimsa', 7.6, 18.5, 25, -21.5, -17, { strana: BOK });
  rimsa('hlava', 'rimsa', -21.5, -14.6, 25, -18.5, -14);
  for (const [u, v] of [[-12.2, 26.2], [-8.6, 27.4], [-5, 28.5]]) rimsa('hlava', 'drobiva', u - 1.2, u + 1.2, v, -18, -14);
  const temeno = rimsa('hlava', 'mech', -16.5, 16.5, TEMENO_V, -13.6, 13.6, mech('temeno', [-3, TEMENO_V, -10], 'Temeno'));

  // Která římsa má průlez: vršek ve výšce cíle a cíl uvnitř jejího půdorysu.
  for (const { cil } of plochy) if (cil) cil.deska = plochy.find(p => {
    if (p.cast !== cil.cast || !['rimsa', 'mech'].includes(p.typ)) return false;
    const b = cil.bod.clone().applyMatrix4(cil.ram).applyMatrix4(p.mistni.clone().invert());
    return Math.abs(b.y - p.pul.y) < 0.01 && Math.abs(b.x) < p.pul.x && Math.abs(b.z) < p.pul.z;
  });

  // --- póza ------------------------------------------------------------------
  const obr = {
    koren, cast, plochy, pas, zada, temeno, dech, cas: 0, zdvih: 0, tras: 0, otoceni: 0, dopady: [],
    klid: 0, sed: 0, stani: 0, // po výhře: 1 = stojí, 1 = sedí, kolik vteřin už nekráčí
    ruka: { mira: 0, bod: new Vector3() }, // mira 0 = visí stranou, 1 = pěst je nad `bod` (souřadnice trupu)
  };

  // Levá paže míří pěstí na bod: dvě kosti a loket, který jde nahoru, takže ruka padá shora.
  const S = new Vector3(...RAMENO), klidna = new Vector3(), T = new Vector3(), d = new Vector3(), e = new Vector3(), pol = new Vector3();
  const q1 = new Quaternion(), q2 = new Quaternion();
  function levaRuka(uhel) {
    klidna.set(Math.cos(uhel), Math.sin(uhel), 0).multiplyScalar(PAZE + PREDLOKTI - 0.1).add(S);
    d.subVectors(obr.ruka.bod, S).setY(0).normalize();
    T.copy(obr.ruka.bod).addScaledVector(d, -3.6); // střed pěsti je kus za zápěstím
    T.lerpVectors(klidna, T, obr.ruka.mira);
    d.subVectors(T, S);
    const delka = Math.min(PAZE + PREDLOKTI - 0.05, d.length());
    d.normalize();
    const k = Math.max(-1, Math.min(1, (PAZE ** 2 + delka ** 2 - PREDLOKTI ** 2) / (2 * PAZE * delka)));
    pol.set(0.6, 1.6, -0.5); pol.addScaledVector(d, -pol.dot(d)).normalize();
    e.copy(d).multiplyScalar(k).addScaledVector(pol, Math.sqrt(1 - k * k));
    q1.setFromUnitVectors(OSA_X, e);
    d.multiplyScalar(delka).addScaledVector(e, -PAZE).normalize();
    q2.setFromUnitVectors(OSA_X, d);
    cast.pazeL.quaternion.copy(q1);
    cast.predloktiL.quaternion.copy(q1).invert().multiply(q2);
    d.setY(0).normalize();
    cast.dlanL.quaternion.copy(q2).invert().multiply(q1.setFromUnitVectors(OSA_X, d));
  }

  function noha(s, faze, trupY) {
    const x = (s === 'P' ? -1 : 1) * (KYCEL_X + 3 * obr.sed);
    let z, y = KOTNIK_Y;
    if (faze < OPORA) z = KROK_DELKA * (0.5 - faze / OPORA);
    else {
      const k = (faze - OPORA) / (1 - OPORA);
      z = KROK_DELKA * (hladce(k) - 0.5);
      y += 4 * Math.sin(Math.PI * k);
    }
    z = z * (1 - obr.klid) + 27 * obr.sed; y += (KOTNIK_Y - y) * obr.klid; // sedí s koleny před sebou
    const dy = trupY - y;
    const d = Math.min(2 * KOST - 0.01, Math.hypot(dy, z));
    const uhelStehna = Math.atan2(z, dy) + Math.acos(d / (2 * KOST)); // koleno jde dopředu
    const kolenoY = trupY - KOST * Math.cos(uhelStehna), kolenoZ = KOST * Math.sin(uhelStehna);
    cast['stehno' + s].position.set(x, trupY, 0);
    cast['stehno' + s].rotation.x = -uhelStehna;
    cast['holen' + s].position.set(x, kolenoY, kolenoZ);
    cast['koleno' + s].position.set(x, kolenoY, kolenoZ);
    cast['lytko' + s].position.set(x, kolenoY + (y - kolenoY) * LYTKO, kolenoZ + (z - kolenoZ) * LYTKO);
    cast['holen' + s].rotation.x = -Math.atan2(z - kolenoZ, kolenoY - y);
    cast['chodidlo' + s].position.set(x, y, z);
  }

  const pred = { P: 0, L: 0 };
  obr.poza = () => {
    const f = (obr.cas - obr.stani) / KROK_DOBA;
    const fP = (f + 0.25) % 1, fL = (f + 0.75) % 1;
    obr.dopady = [];
    if (fP < pred.P) obr.dopady.push('P');
    if (fL < pred.L) obr.dopady.push('L');
    pred.P = fP; pred.L = fL;

    const vlna = Math.sin(2 * Math.PI * f) * (1 - obr.klid);
    const trupY = (KYCEL_Y - 1.4 - 0.7 * Math.cos(4 * Math.PI * f) * (1 - obr.klid)) * (1 - obr.sed) + SED_Y * obr.sed;
    cast.trup.position.set(vlna * 0.8, trupY, 0);
    cast.trup.rotation.set(0, vlna * 0.025, vlna * 0.015);
    noha('P', fP, trupY);
    noha('L', fL, trupY);

    const z = hladce(obr.zdvih), t = obr.tras * (1 - z);
    const cuk = Math.sin(obr.cas * 3.4) * t;
    cast.pazeP.rotation.set(cuk * 0.09, 0, -0.5 * z + 0.03 * vlna * (1 - z) + 0.015 * cuk);
    cast.predloktiP.rotation.z = -0.2 * z + 0.02 * vlna * (1 - z);
    // Dlaň zůstává vodorovná, i když se paže zvedá — jinak by z ní hrdina sjel.
    cast.dlanP.rotation.z = -cast.pazeP.rotation.z - cast.predloktiP.rotation.z;
    levaRuka(-0.12 + 0.05 * vlna - 0.75 * obr.sed);
    cast.hlava.rotation.set(0.015 * vlna, -1.25 * hladce(obr.otoceni), 0);

    cast.houpacka.rotation.z = 0.42 * Math.sin(obr.cas * 1.25);
    // Dech běží tělem jako vlna: žebra vyjíždějí jedno po druhém.
    for (let i = 0; i < 3; i++) cast['zebro' + i].position.x = -4.2 * hladce((Math.sin(obr.cas * 1.15 - i * 0.9) + 0.75) / 0.8);
    // Obratle zajíždějí na střídačku, ne ve vlně jako žebra.
    for (let i = 0; i < 3; i++) cast['obratel' + i].position.z = -4.2 * hladce((Math.sin(obr.cas * 1.4 + (i % 2) * Math.PI) + 0.8) / 0.8);
    for (const i of [0, 1]) cast['lano' + i].rotation.set(0, CELEM, (i ? -1 : 1) * 0.35 * Math.sin(obr.cas * 1.1), 'YXZ');
    for (let i = 0; i < 5; i++) cast['knoflik' + i].position.y = 1.6 * Math.sin(obr.cas * 1.3 - i * 1.2);
    // Náušnice se houpou proti sobě: přeskočit se dá, jen když se potkají.
    for (const i of [0, 1]) cast['nausnice' + i].rotation.set(0, BOK, (i ? -1 : 1) * 0.25 * Math.sin(obr.cas * 1.3), 'YXZ');
    cast.oboci.position.y = 1.7 * Math.sin(obr.cas * 1.4);
    dech.fouka = obr.cas % 6 < 4;

    koren.updateMatrixWorld(true);
    for (const p of plochy) {
      p.m.multiplyMatrices(p.cast.matrixWorld, p.mistni);
      p.inv.copy(p.m).invert();
    }
  };

  /**
   * Cesta z místa `lok` na liáně průlezem až na vršek římsy, ve světě. Obě části se hýbou, tak se
   * počítá pokaždé znovu. Leze po ní hrdina a o `dovnitr` blíž ke zdi po ní vede i nakreslená liána.
   */
  const doRimsy = new Matrix4(), zRimsy = new Matrix4();
  obr.prulez = (l, lok, dovnitr = 0, stranou = 0) => {
    const { cil: { cast: c, ram, bod, otvor: [u, z], pod } } = l;
    zRimsy.multiplyMatrices(c.matrixWorld, ram); doRimsy.copy(zRimsy).invert();
    const vedle = (dolu, kolik) => new Vector3(u + stranou * kolik, bod.y - dolu, z + dovnitr);
    const body = [lok.clone().applyMatrix4(l.m).applyMatrix4(doRimsy), vedle(1, 0.6), vedle(0, 0.3)];
    if (pod > 3) body.splice(1, 0, vedle(2.6, 1));
    return new CatmullRomCurve3(body.map(b => b.applyMatrix4(zRimsy)), false, 'centripetal');
  };

  // Klidová póza: v ní jsou zapsané body trasy pro kameru.
  cast.koren.updateMatrixWorld(true);
  for (const c of Object.values(cast)) c.userData.klid = c.matrixWorld.clone();

  // --- trasa kamery -------------------------------------------------------------
  // [část, strana, bod na stěně, odkud se kamera dívá (také v souřadnicích stěny), mech]
  const daleko = [0, 4, -20];
  obr.trasa = [
    ['chodidloP', ZADY, [0, 0, -11], [4, 4, -17], 'chodidlo'],
    ['lytkoP', ZADY, [0, 1, -10], [2, 3, -19]],
    ['kolenoP', ZADY, [-2, 0, -10], [0, 4, -20], 'koleno'],
    ['kolenoL', ZADY, [0, 0, -10], [0, 4, -20]],
    ['trup', ZADY, [14, 2, -11], [0, 4, -21], 'opasek'],
    ['trup', ZADY, [-17, 2, -11], [0, 3, -21]],
    ['trup', ZADY, [-18, 14, -11], daleko, 'bok'],
    ['trup', BOK, [5, 14, -24], [3, 4, -20]],
    ['trup', BOK, [-9, 20.4, -24], [-3, 4, -20]],
    ['trup', CELEM, [19, 20.4, -11], [2, 3, -21]],
    ['trup', CELEM, [-13, 20.4, -11], [0, 4, -22], 'bricho'],
    ['trup', CELEM, [-15, 32.4, -11], [0, 4, -21]],
    ['trup', CELEM, [18, 32.4, -11], [3, 4, -20]],
    ['trup', BOK, [-9, 32.4, -24], [-3, 4, -21]],
    ['trup', BOK, [9, 32.4, -24], [3, 4, -21]],
    ['trup', ZADY, [-18, 32.4, -11], [0, 4, -21], 'zada'],
    ['trup', ZADY, [7, 33, -11], [0, 5, -23]],
    ['trup', ZADY, [-1, 53, -11], [0, 3, -21], 'lopatka'],
    ['trup', ZADY, [20, 59.4, -11], [0, 3, -21]],
    ['trup', ZADY, [16, 64, -10], [0, 3, -21]],
    ['trup', ZADY, [-14, 63.9, -11], [0, 5, -21], 'rameno'],
    ['pazeP', ZADY, [-6, 3.7, 0], [0, 7, -19]],
    ['predloktiP', ZADY, [-28, 3.5, 0], [0, 7, -19]],
    ['dlanP', BOK, [0, 3.4, -7], [-1.6, 4, -17], 'dlan'], // dopředu = přesně na mech v tlamě
    ['hlava', CELEM, [11, 4, -18], [2, 5, -21], 'tlama'],
    ['hlava', CELEM, [-10, 4, -17], [-2, 5, -22]],
    ['hlava', CELEM, [-8, 24, -16], [0, 3, -21], 'oboci'],
    ['hlava', CELEM, [15, 25, -16], [3, 4, -20]],
    ['hlava', BOK, [-12, 25, -19], [-2, 4, -21]],
    ['hlava', BOK, [12, 25, -19], [3, 4, -21]],
    ['hlava', ZADY, [-15, 25, -16], [-2, 5, -20]],
    // Na temeni z boku: zezadu by výhled zakryla bušící ruka.
    ['hlava', BOK, [8, TEMENO_V, 5], [0, 10, -23], 'temeno'],
    ['hlava', BOK, [-8, TEMENO_V, 0], [0, 10, -23]],
  ].map(([c, strana, bod, k, m]) => ({
    p: naStene(strana, ...bod).applyMatrix4(cast[c].userData.klid),
    k: naStene(strana, ...k), hlava: c === 'hlava', mech: MECH[m],
  }));

  levaRuka(0);
  obr.poza();
  return obr;
}
