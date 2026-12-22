// Obr: kostra, chůze, plochy k lezení a trasa vzhůru. Nekreslí, jde testovat v node.
//
// Poklop stojí v počátku a hledí k +Z. Neposouvá se on, ale krajina pod ním,
// takže hrdina lezoucí po obrovi nikdy neodejde daleko od nuly.
import { Object3D, Vector3, Matrix4, Quaternion } from '../vendor/three.core.js';

const KROK_DELKA = 11, KROK_DOBA = 6.5, OPORA = 0.6;
export const RYCHLOST = KROK_DELKA / (KROK_DOBA * OPORA);
const PAZE = 14, PREDLOKTI = 13;
const KYCEL_Y = 16, KOTNIK_Y = 2.2, KOST = 7.3;
const ZADA = -4.5; // rovina zad, po které se leze
const RAMENO = [9, 24, 0];
export const PEST = 1.6; // půl výšky pěsti

const hladce = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const OSA_X = new Vector3(1, 0, 0);

// Na paži: za úkryt se dá schovat před okem, překážku je potřeba přeskočit.
export const UKRYTY = [['pazeP', -4, -1.45], ['pazeP', -8.5, 1.45], ['pazeP', -13, -1.45], ['predloktiP', -4, 1.45], ['predloktiP', -8.5, -1.45]];
export const PREKAZKY = [['pazeP', -6.2], ['predloktiP', -1.6], ['predloktiP', -11]];

export function vytvorObra() {
  const koren = new Object3D();
  const cast = { koren };
  const pridej = (jmeno, rodic, x, y, z) => {
    const o = cast[jmeno] = new Object3D();
    o.name = jmeno;
    o.position.set(x, y, z);
    cast[rodic].add(o);
  };
  pridej('trup', 'koren', 0, KYCEL_Y, 0);
  pridej('hlava', 'trup', 0, 28.5, 0.5);
  pridej('houpacka', 'trup', -1.3, 7.3, -6);
  for (const [s, x] of [['P', -1], ['L', 1]]) {
    pridej('stehno' + s, 'koren', x * 5, KYCEL_Y, 0);
    pridej('holen' + s, 'koren', x * 5, 9, 0);
    pridej('koleno' + s, 'koren', x * 5, 9, 0); // sedí na koleni, ale nenaklání se
    pridej('chodidlo' + s, 'koren', x * 5, KOTNIK_Y, 0);
    pridej('paze' + s, 'trup', x * RAMENO[0], RAMENO[1], 0);
    pridej('predlokti' + s, 'paze' + s, x * PAZE, 0, 0);
    pridej('dlan' + s, 'predlokti' + s, x * PREDLOKTI, 0, 0);
  }

  // --- plochy ---------------------------------------------------------------
  const plochy = [];
  function kvadr(c, typ, stred, pul, extra = {}) {
    const p = {
      cast: cast[c], typ, pul: new Vector3(...pul), stred: new Vector3(...stred),
      mistni: new Matrix4().makeTranslation(...stred),
      m: new Matrix4(), inv: new Matrix4(), ...extra,
    };
    plochy.push(p);
    return p;
  }
  // Vršek římsy je v `y`, ať se dá trasa číst přímo z čísel.
  const rimsa = (c, typ, x1, x2, y, z1, z2, extra) =>
    kvadr(c, typ, [(x1 + x2) / 2, y - 0.35, (z1 + z2) / 2], [(x2 - x1) / 2, 0.35, (z2 - z1) / 2], extra);
  // Liána visí na zadní straně obra (k -Z) a končí pod římsou. `cil` je místo na římse,
  // `pod` říká, jak hluboko pod ní musí začít přelézat, aby se neuhodil do hlavy,
  // `okraj` její vnější hrana: hrdina ji musí přelézt zvenku, ne projít skrz.
  const liana = (c, x, y1, y2, z, [cc, ...bod], okraj, pod = 2.6) =>
    kvadr(c, 'liana', [x, (y1 + y2) / 2, z], [1.3, (y2 - y1) / 2, 0.12],
      { cil: { cast: cast[cc], bod: new Vector3(...bod), okraj, pod } });
  const mech = (n, bod, napis) => ({ mech: n, bod: new Vector3(...bod), napis });

  for (const [s, x] of [['P', -1], ['L', 1]]) {
    // Levá ruka jen plácá, hrdina po ní nechodí, takže do něj nesmí strkat.
    const volna = s === 'L' ? { volna: true } : {};
    kvadr('chodidlo' + s, 'telo', [0, -1.1, 0.25], [2.8, 1.1, 6.25]);
    kvadr('holen' + s, 'telo', [0, -3.65, 0], [1.7, 3.65, 1.6]);
    kvadr('stehno' + s, 'telo', [0, -3.6, 0], [2, 4.2, 2]);
    kvadr('paze' + s, 'telo', [x * PAZE / 2, 0, 0], [PAZE / 2, 1.5, 2.6], volna);
    kvadr('predlokti' + s, 'telo', [x * PREDLOKTI / 2, 0, 0], [PREDLOKTI / 2 + 0.2, 1.35, 2.5], volna);
    if (s === 'P') for (const z of [-2.4, -0.8, 0.8, 2.4])
      kvadr('dlanP', 'telo', [-7.6, 0.7, z * 1.1], [1.5, 0.35, 0.55], mech(4, [-3, 1.4, 0], 'Dlaň'));
    rimsa('koleno' + s, 'rimsa', -2.8, 2.8, 0, -6.6, -0.5); // hluboká, stehno nad ní zametá
  }
  kvadr('trup', 'telo', [0, 14, 0], [9, 14, -ZADA]);
  kvadr('hlava', 'telo', [0, 6, 0], [7, 5.9, 5.5]);
  kvadr('hlava', 'roh', [-5.4, 12.9, 1], [0.8, 1.6, 0.8]);
  kvadr('hlava', 'roh', [5.4, 12.9, 1], [0.8, 1.6, 0.8]);

  // --- trasa vzhůru ----------------------------------------------------------
  // Nohy: vylézt na pravé koleno a ve správnou chvíli přeskočit na levé.
  rimsa('chodidloP', 'mech', -2.6, 2.6, 0.1, -5.9, -2.2, mech(0, [0, 0.1, -4.8], 'Chodidlo'));
  liana('holenP', 0, -7, -1.8, -1.75, ['kolenoP', 0, 0, -5.5], -6.6);
  liana('stehnoL', 0, -7, -0.9, -2.15, ['trup', 5, 1.2, -5.9], -7.2, 3.3); // i pod spodkem trupu
  // Opasek: houpačka přes mezeru, kterou samotné plachtění nepřekoná.
  rimsa('trup', 'mech', 3.2, 8.8, 1.2, -7.2, ZADA, mech(1, [5, 1.2, -5.9], 'Opasek'));
  kvadr('houpacka', 'houpacka', [0, -6, 0], [1.3, 0.3, 1.2]);
  rimsa('trup', 'rimsa', -8.8, -5.6, 1.2, -7.2, ZADA);
  liana('trup', -7, 1.6, 7.3, ZADA - 0.15, ['trup', -7, 8, -5.9], -7.2);
  // Bedra: kostrči a drolící se sláma.
  const bedra = rimsa('trup', 'rimsa', -8.8, 1, 8, -7.2, ZADA);
  rimsa('trup', 'drobiva', 2.4, 4.4, 9.2, -7, ZADA);
  rimsa('trup', 'drobiva', 5.6, 7.6, 10.4, -7, ZADA);
  liana('trup', 7.7, 10.6, 14.9, ZADA - 0.15, ['trup', 7, 15.6, -5.9], -7.2);
  // Záda: tady buší pěst, proto je římsa hluboká.
  rimsa('trup', 'mech', 4.5, 9, 15.6, -7.2, ZADA, mech(2, [6.8, 15.6, -5.9], 'Záda'));
  const zada = rimsa('trup', 'rimsa', -9, 2.6, 16.2, -8.8, ZADA);
  liana('trup', -7.5, 16.6, 23.8, ZADA - 0.15, ['trup', -7.5, 24.5, -5.9], -7.2);
  // Paže: oko a úkryty.
  const rameno = mech(3, [-8, 24.5, -5.9], 'Rameno');
  rimsa('trup', 'mech', -12.5, -5, 24.5, -7.2, ZADA, rameno);
  rimsa('trup', 'mech', -12.5, -9.1, 24.5, ZADA, -2.6, rameno);
  for (const [c, x, z] of UKRYTY) kvadr(c, 'ukryt', [x, 2.9, z], [0.45, 1.6, 1.15]);
  for (const [c, x] of PREKAZKY) kvadr(c, 'prekazka', [x, 1.85, 0], [0.4, 0.5, 2.5]);
  kvadr('dlanP', 'mech', [-3, 0.9, 0], [3.4, 0.5, 3.4], mech(4, [-3, 1.4, 0], 'Dlaň'));
  kvadr('dlanL', 'telo', [2.4, 0, 0], [2.2, PEST, 2.4], { volna: true }); // sevřená pěst
  rimsa('hlava', 'mech', -6.6, 6.6, 12.1, -5.1, 5.1, mech(5, [0, 12.1, 0], 'Temeno'));

  // --- póza ------------------------------------------------------------------
  const obr = {
    koren, cast, plochy, bedra, zada, cas: 0, zdvih: 0, tras: 0, otoceni: 0, dopady: [],
    ruka: { mira: 0, bod: new Vector3() }, // mira 0 = visí stranou, 1 = dlaň je nad `bod` (souřadnice trupu)
  };

  // Levá paže míří dlaní na bod: dvě kosti a loket, který jde nahoru, takže ruka padá shora.
  const S = new Vector3(...RAMENO), klidna = new Vector3(), T = new Vector3(), d = new Vector3(), e = new Vector3(), pol = new Vector3();
  const q1 = new Quaternion(), q2 = new Quaternion();
  function levaRuka(uhel) {
    klidna.set(Math.cos(uhel), Math.sin(uhel), 0).multiplyScalar(PAZE + PREDLOKTI - 0.1).add(S);
    d.subVectors(obr.ruka.bod, S).setY(0).normalize();
    T.copy(obr.ruka.bod).addScaledVector(d, -2.4); // střed pěsti je kus za zápěstím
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
    const x = s === 'P' ? -5 : 5;
    let z, y = KOTNIK_Y;
    if (faze < OPORA) z = KROK_DELKA * (0.5 - faze / OPORA);
    else {
      const k = (faze - OPORA) / (1 - OPORA);
      z = KROK_DELKA * (hladce(k) - 0.5);
      y += 1.8 * Math.sin(Math.PI * k);
    }
    const dy = trupY - y;
    const d = Math.min(2 * KOST - 0.01, Math.hypot(dy, z));
    const uhelStehna = Math.atan2(z, dy) + Math.acos(d / (2 * KOST)); // koleno jde dopředu
    const kolenoY = trupY - KOST * Math.cos(uhelStehna), kolenoZ = KOST * Math.sin(uhelStehna);
    cast['stehno' + s].position.set(x, trupY, 0);
    cast['stehno' + s].rotation.x = -uhelStehna;
    cast['holen' + s].position.set(x, kolenoY, kolenoZ);
    cast['koleno' + s].position.set(x, kolenoY, kolenoZ);
    cast['holen' + s].rotation.x = -Math.atan2(z - kolenoZ, kolenoY - y);
    cast['chodidlo' + s].position.set(x, y, z);
  }

  const pred = { P: 0, L: 0 };
  obr.poza = () => {
    const f = obr.cas / KROK_DOBA;
    const fP = (f + 0.25) % 1, fL = (f + 0.75) % 1;
    obr.dopady = [];
    if (fP < pred.P) obr.dopady.push('P');
    if (fL < pred.L) obr.dopady.push('L');
    pred.P = fP; pred.L = fL;

    const vlna = Math.sin(2 * Math.PI * f);
    const trupY = KYCEL_Y - 0.55 - 0.35 * Math.cos(4 * Math.PI * f);
    cast.trup.position.set(vlna * 0.4, trupY, 0);
    cast.trup.rotation.set(0, vlna * 0.03, vlna * 0.02);
    noha('P', fP, trupY);
    noha('L', fL, trupY);

    const z = hladce(obr.zdvih), t = obr.tras * (1 - z);
    const cuk = Math.sin(obr.cas * 4.6) * t;
    cast.pazeP.rotation.set(cuk * 0.16, 0, -0.7 * z + 0.05 * vlna * (1 - z) + 0.04 * cuk);
    cast.predloktiP.rotation.z = -0.25 * z + 0.03 * vlna * (1 - z);
    // Dlaň zůstává vodorovná, i když se paže zvedá — jinak by z ní hrdina sjel.
    cast.dlanP.rotation.z = -cast.pazeP.rotation.z - cast.predloktiP.rotation.z;
    levaRuka(-0.12 + 0.07 * vlna);
    cast.houpacka.rotation.z = 0.42 * Math.sin(obr.cas * 1.5);
    cast.hlava.rotation.set(0.03 * vlna, -1.25 * hladce(obr.otoceni), 0);

    koren.updateMatrixWorld(true);
    for (const p of plochy) {
      p.m.multiplyMatrices(p.cast.matrixWorld, p.mistni);
      p.inv.copy(p.m).invert();
    }
  };

  // Klidová póza: v ní jsou zapsané body trasy pro kameru.
  cast.koren.updateMatrixWorld(true);
  for (const c of Object.values(cast)) c.userData.klid = c.matrixWorld.clone();
  levaRuka(0);
  obr.poza();
  return obr;
}

// Body trasy v klidové póze a odkud se na nich kamera dívá.
export const TRASA = [
  { p: [-5, 2.3, -4.8], k: [-1.5, 3.5, -12] },
  { p: [-5, 9, -3], k: [0, 2.5, -14] },
  { p: [5, 9, -3], k: [0, 2.5, -14] },
  { p: [5, 17.2, -6], k: [0, 2, -15] },
  { p: [-6.5, 17.2, -6], k: [0, 2, -15] },
  { p: [-6.5, 24, -6], k: [0, 2, -15] },
  { p: [1, 24, -6], k: [0, 2, -15] },
  { p: [6.5, 26.4, -6], k: [0, 2, -15] },
  { p: [6.5, 31.6, -6], k: [0, 3, -17] },
  { p: [-7.5, 32.2, -6], k: [0, 3, -17] },
  { p: [-8, 40.5, -6], k: [0, 3, -15] },
  { p: [-11, 41.5, 0], k: [0, 5, -14] },
  { p: [-34, 41.5, 0], k: [0, 5, -14] },
  { p: [-39, 41.4, 0], k: [-11, 2.4, -1] },
  { p: [0, 56.6, 0.5], k: [3, 5.5, -14] },
].map(b => ({ p: new Vector3(...b.p), k: new Vector3(...b.k) }));
// Kde na trase leží který mech.
export const TRASA_MECHU = [0, 3, 8, 10, 13, 14];
