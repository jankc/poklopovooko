// Závěrečný film po výhře. Kdy se co děje, říká finale.js; tady je, jak to vypadá. Všechno se počítá z času,
// takže pauza i přeskočení fungují samy.
import * as THREE from '../vendor/three.module.js';
import { CASTI as C } from './finale.js';
import { RYCHLOST } from './obr.js';
import { KVET } from './latky.js';
import { kvet, obarvi, slej } from './kulisy.js';

const { sin, cos, PI, abs, max, min, hypot } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Pokaždé stejná „náhoda“ od 0 do 1. */
const nah = x => { const s = sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
const STROM = V(-190, 0, 30), BAZINA = V(0, 0, 330), TLAMA = V(0, 118, 16);
export const MLHA_RANO = new THREE.Color(0xb8666a);

export function vytvorKonec({ scena, hra, krajina, krk, postavy, duch, kostrci, zrak, klidne, latky }) {
  const { obr, finale: f } = hra, mezi = f.mezi, pom = V(0, 0, 0), kam = V(0, 0, 0);
  const pridej = (geo, mat, rodic = scena) => { const t = new THREE.Mesh(geo, mat); t.receiveShadow = true; rodic.add(t); return t; };

  // Laskavé oko: duhovka bez spirály. Vymění se pod zavřeným víčkem.
  const N = 512, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d');
  const kruh = (x, y, r, b) => { g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const p = g.createRadialGradient(N / 2, N / 2, 60, N / 2, N / 2, N / 2);
  for (const [s, b] of [[0, '#ffe58a'], [0.4, '#9fd45a'], [0.75, '#2f8f6a'], [0.86, '#123c3a'], [1, '#123c3a']]) p.addColorStop(s, b);
  g.fillStyle = p; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 220; i++) { const u = i * 2.399; g.strokeStyle = i % 2 ? '#fff6b050' : '#0f4a3a50'; g.lineWidth = 2 + i % 3; g.beginPath(); g.moveTo(N / 2 + cos(u) * 105, N / 2 + sin(u) * 105); g.lineTo(N / 2 + cos(u) * 225, N / 2 + sin(u) * 225); g.stroke(); }
  kruh(N / 2, N / 2, 112, '#140f1c'); kruh(N / 2 - 62, N / 2 - 70, 46, '#ffffff'); kruh(N / 2 + 58, N / 2 + 52, 20, '#ffffffd0');
  const obraz = new THREE.CanvasTexture(c); obraz.colorSpace = THREE.SRGBColorSpace;
  const spirala = zrak.duha.map, vymen = laska => { const m = laska ? obraz : spirala; if (zrak.duha.map !== m) zrak.duha.map = zrak.duha.emissiveMap = m; };

  // Bažina: kaluž, bubliny a rákosí. Než přijde řada, čeká pod zemí.
  const bazina = new THREE.Group(), hneda = new THREE.MeshStandardMaterial({ color: 0x5f5a26, roughness: 0.25, emissive: 0x14150a });
  scena.add(bazina);
  const kaluz = new THREE.CircleGeometry(9, 64).rotateX(-PI / 2), KP = kaluz.attributes.position;
  for (let i = 1; i < KP.count; i++) { const u = (i - 1) / 64 * 2 * PI, r = 0.93 + 0.07 * sin(u * 3 + 1) + 0.05 * sin(u * 7); KP.setX(i, KP.getX(i) * r); KP.setZ(i, KP.getZ(i) * r); }
  pridej(kaluz, hneda, bazina).position.y = 0.12;
  const rakosi = [];
  for (let i = 0; i < 70; i++) {
    const u = i * 2.399, r = 8.4 + (i * 0.37 % 2.2), v = 2 + (i * 0.71 % 2.4);
    if (cos(u) > 0.5) continue; // ke kameře je volno
    rakosi.push(obarvi(new THREE.CylinderGeometry(0.03, 0.07, v, 5).translate(0, v / 2, 0).rotateZ((i % 5 - 2) * 0.06).translate(sin(u) * r, 0, cos(u) * r), 0x5d7a35));
    if (i % 3 === 0) rakosi.push(obarvi(new THREE.CapsuleGeometry(0.13, 0.5, 3, 7).translate(0, v, 0).rotateZ((i % 5 - 2) * 0.06).translate(sin(u) * r, 0, cos(u) * r), 0x5a3418));
  }
  pridej(slej(rakosi), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), bazina);
  const kapky = Array.from({ length: 60 }, (_, i) => { const t = pridej(new THREE.SphereGeometry(0.16 + 0.2 * (i * 0.37 % 1), 8, 6), hneda, bazina); t.userData = { u: 2 * PI * nah(i), v: 1 + 6 * nah(i + 70), h: 7 + 11 * nah(i + 140) }; return t; });

  const bubliny = Array.from({ length: 9 }, (_, i) => { const t = pridej(new THREE.SphereGeometry(0.5, 12, 8), hneda, bazina); t.position.set(sin(i * 2.4) * (2.4 + i * 0.6), 0.05, cos(i * 2.4) * (2.4 + i * 0.6)); return t; });
  const zablesk = new THREE.Sprite(new THREE.SpriteMaterial({ map: krajina.zare, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); scena.add(zablesk); // hvězdička za Krkavčicí a záře při doteku
  // Dech, světélka při doteku a ohňostroj: jedna sada bodů, jejichž místo je funkce času.
  const body = (n, velikost, barvaBodu, extra) => {
    const geo = new THREE.BufferGeometry(), b = new THREE.Color(), barvy = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) b.set(barvaBodu(i)).toArray(barvy, i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(barvy, 3));
    const t = new THREE.Points(geo, new THREE.PointsMaterial({ size: velikost, map: krajina.zare, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, ...extra }));
    t.frustumCulled = false; scena.add(t);
    return t;
  };
  const vitr = body(240, 7, () => 0xcfe4ff), jiskry = body(260, 2.6, i => [0xfff0a0, 0x9affc0, 0xffa0c0][i % 3], { blending: THREE.AdditiveBlending });
  const RAN = klidne ? 3 : 8, KUSU = 90, BARVY = [0xff5a7a, 0xffd24a, 0x6affb0, 0x8a9aff, 0xff9ae0, 0xffffff];
  const rany = Array.from({ length: RAN }, (_, i) => body(KUSU, 5.5, k => (k % 6 ? BARVY[i % BARVY.length] : 0xffffff), { blending: THREE.AdditiveBlending }));

  // Pódium na dlani: tančí tu oba hrdinové, duch i kostrči s kytkou na hlavě.
  const podium = new THREE.Group();
  podium.position.set(-7.5, 2.8, 0); obr.cast.dlanP.add(podium);
  const kytka = kvet().rotateX(-PI / 2 + 0.3).scale(0.3, 0.3, 0.3), latkaKytky = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, emissive: 0x2a1418, color: 0xff8fb4 });
  const tanecnici = kostrci.slice(0, 6), kameny = [];
  for (const jm of ['predloktiP', 'pazeP']) for (const o of obr.cast[jm].children) if (o.material === latky.kamen) kameny.push(o); // úkryty na paži by při oslavě stály Poklopovi před obličejem
  const kytky = [...tanecnici.map(({ g: k }) => { const t = pridej(kytka, latkaKytky, k); t.position.set(0.08, 1.86, 0); t.visible = false; return t; })];
  const krkKytka = pridej(kytka, latkaKytky, krk.hlava); krkKytka.position.set(0, 0.58, 0.12); krkKytka.rotation.x = 0.7; krkKytka.scale.setScalar(0);

  // Let z dlaně ke kmeni pod korunou.
  const let_ = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], false, 'centripetal'), smer = V(0, 0, 0);
  const natoc = (o, x, z) => { o.rotation.set(0, Math.atan2(x, z), 0); };
  const klid = q => { q.g.scale.setScalar(1); q.trup.rotation.set(0, 0, 0); q.hlava.rotation.set(0, 0, 0); q.nohy.forEach(n => n.rotation.set(0, 0, 0)); q.mec.visible = false; if (q.naZadech) q.naZadech.visible = true; };
  const ohen = (cas, k) => rany.forEach((t, i) => {
    const doba = 2.6, T = cas / doba + i / RAN, kolo = Math.floor(T), u = (T - kolo) * doba, s = i * 13 + kolo * 7.3, P = t.geometry.attributes.position;
    const x = -130 + 270 * nah(s), y = 135 + 70 * nah(s + 1), z = -130 + 110 * nah(s + 2), r = 34 * (1 - Math.exp(-2.6 * u));
    t.material.opacity = k * min(1, u * 8) * max(0, 1 - u / 2.2);
    for (let j = 0; j < KUSU; j++) { const v = 1 - 2 * (j + 0.5) / KUSU, h = Math.sqrt(1 - v * v), w = j * 2.39996, q = r * (0.8 + 0.2 * nah(j)); P.setXYZ(j, x + cos(w) * h * q, y + v * q - 5 * u * u, z + sin(w) * h * q); }
    P.needsUpdate = true;
  });

  const kvety = []; obr.koren.traverse(o => { if (o.name === 'kvety') kvety.push(o); });
  const svetelka = [vitr, jiskry, ...rany];
  svetelka.forEach(o => { o.visible = false; });

  const film = {
    vicka: 0.42, stin: 46, den: 0,
    /** Na začátku se svět na chvíli zpomalí. */
    get tempo() { return f.bezi && f.cas < C.probuzeni ? 0.35 : 1; },
    snimek(cas) {
      const t = f.cas, v = t - C.probuzeni, den = film.den = mezi(C.rozkvet - 0.4, C.rozkvet + 5), chuze = (obr.cas - obr.stani) * RYCHLOST;
      krajina.den(den);
      // --- strom života a vlna rozkvětu ---
      if (t >= C.probuzeni) krajina.strom.position.copy(STROM).setY(krajina.vyska(STROM.x, STROM.z, chuze) + 2);
      const zem = krajina.strom.position;
      KVET.kvetStred.value.copy(zem);
      KVET.kvetS.value = mezi(C.dotek, C.rozkvet + 1);
      KVET.kvetR.value = t < C.rozkvet - 1 ? -99 : 900 * ((t - C.rozkvet + 1) / 7) ** 2;
      KVET.kvetY.value = t < C.rozkvet + 1.4 ? -99 : -12 + 200 * mezi(C.rozkvet + 1.4, C.sed + 0.6);

      const kvete = KVET.kvetY.value > -99; kvety.forEach(o => { o.count = kvete ? o.instanceMatrix.count : 1; });

      // --- oko ---
      film.vicka = v < 0 ? 0.42 : v < 1.5 ? 0.42 * (1 - mezi(C.probuzeni + 1.1, C.probuzeni + 1.5)) + 0.02 : abs(t - C.probuzeni - 2.9) < 0.12 || (t > C.mrk + 1.3 && t < C.mrk + 1.75) || (t > C.odfuk && cas % 4.7 < 0.13) ? 0.04 : 1;
      vymen(v >= 1.55);
      if (v > 0 && v < 1.55) zrak.iris.rotation.z = -v * v * 9; else if (v >= 1.55) zrak.iris.rotation.z = 0;
      zrak.duha.emissiveIntensity = 0.45;

      // --- Krkavčice ---
      const { g: K, ruce: kr, hlava: kh, trup: kt, nohy: kn } = krk;
      if (t >= C.probuzeni) {
        if (K.parent !== scena) scena.add(K);
        const nadech = mezi(C.odfuk, C.odfuk + 2.1), u = max(0, t - C.odfuk - 2.1), mava = sin(cas * 26);
        kr.forEach((r, i) => r.rotation.set(-2.5 + 0.6 * mava * (i ? 1 : -1), 0, (i ? 1 : -1) * 0.6)); kh.rotation.set(0, 0, 0); kt.rotation.z = 0;
        K.visible = t >= C.odfuk && t < C.bazina + 1 || t >= C.tecka;
        if (t < C.bazina) { // visí před tlamou, nádech ji přitáhne a výdech ji odnese za obzor
          K.position.set(sin(cas * 3) * 0.6, 117 + sin(cas * 2.3) * 0.8 + 16 * u - 1.2 * u * u, 52 - 14 * nadech + 34 * u + 34 * u * u);
          K.rotation.set(-0.35 * nadech + (u ? 9 * u : 0), PI + 0.3 * sin(cas * 9) * nadech, 0, 'YXZ');
        } else if (t < C.tecka) {
          const w = min(1, (t - C.bazina) / 0.9);
          K.position.set(BAZINA.x + 16 * (1 - w), 30 * (1 - w * w) - 5 * w, BAZINA.z - 46 * (1 - w)); K.rotation.set(9 * w, 0, 0, 'YXZ');
        } else { // vyleze celá od bláta, dupe a pak jí na hlavě vykvete kytka
          const w = t - C.tecka, ven = mezi(C.tecka + 0.1, C.tecka + 1), dup = w > 1.35 && w < 2.95 ? abs(sin((w - 1.35) * 2 * PI)) : 0;
          K.position.set(BAZINA.x, -5.4 + 5.2 * ven + 0.9 * dup, BAZINA.z); K.rotation.set(0, 0, 0.05 * sin(cas * 30) * dup, 'YXZ');
          const hrozi = w > 1.3 && w < 3; kr[0].rotation.set(hrozi ? -2.5 + 0.35 * sin(cas * 22) : -0.2, 0, -0.35); kr[1].rotation.set(-0.2, 0, hrozi ? 0.5 : 0.25);
          kh.rotation.set(w > 3.1 ? -0.35 * mezi(C.tecka + 3.1, C.tecka + 3.4) : hrozi ? 0.12 * sin(cas * 18) : 0, 0, 0);
          kn.forEach((n, i) => n.rotation.set((i ? 1 : -1) * 0.4 * dup, 0, 0));
        }
        krkKytka.scale.setScalar(1.5 * mezi(C.tecka + 2.9, C.tecka + 3.3));
        const blato = t >= C.tecka && t < C.mrk; // látku má společnou s hrdiny, ti špinaví nejsou
        krk.g.traverse(o => { if (o.material?.vertexColors && o !== krkKytka) o.material.color.set(blato ? 0x7d6233 : 0xffffff); });
      }
      bazina.position.copy(BAZINA); bazina.position.y = (t > C.bazina - 0.1 && t < C.dlan) || (t > C.tecka - 0.1 && t < C.mrk) ? 0 : -60;
      const cak = t < C.dlan ? t - C.bazina - 0.9 : t - C.tecka - 0.2;
      kapky.forEach(o => { const { u, v: r, h } = o.userData, w = max(0, cak); o.visible = cak > 0; o.position.set(sin(u) * r * w * 1.6, max(-0.5, h * w - 11 * w * w), cos(u) * r * w * 1.6); });

      bubliny.forEach((o, i) => { const w = (cas * 0.5 + i * 0.37) % 1; o.scale.setScalar(w < 0.85 ? w * 1.1 : 0.001); });
      const hv = t - C.bazina + 0.55, zd = t - C.dotek;
      if (hv > 0 && hv < 0.55) { zablesk.position.copy(krk.g.position); zablesk.scale.setScalar(46 * sin(hv / 0.55 * PI)); zablesk.material.opacity = 1; }
      else if (zd > 0 && zd < 2) { zablesk.position.set(zem.x, zem.y + 71, zem.z + 14); zablesk.scale.setScalar(6 + 60 * zd); zablesk.material.opacity = (klidne ? 0.3 : 0.75) * (1 - zd / 2); }
      else zablesk.material.opacity = 0;

      // --- dech ---
      const dyn = t - C.odfuk, tahne = dyn < 2.1, D = vitr.geometry.attributes.position;
      vitr.material.opacity = dyn > 0 && t < C.bazina ? (tahne ? 0.3 * min(1, dyn * 2) : 0.42 * max(0, 1 - (dyn - 2.1) / 2.4)) : 0;
      if (vitr.material.opacity) for (let i = 0; i < D.count; i++) {
        const w = tahne ? 1 - (nah(i) + dyn * 0.75) % 1 : min(1.6, max(0, (dyn - 2.1) * (0.8 + 0.7 * nah(i)) - 0.5 * nah(i + 9))), a = i * 2.399 + w * (tahne ? 2 : 0.6), r = 2.5 + w * (tahne ? 30 : 34) * (0.25 + 0.75 * nah(i + 5));
        D.setXYZ(i, TLAMA.x + cos(a) * r, TLAMA.y + sin(a) * r * 0.7 + (tahne ? 0 : 8 * w), TLAMA.z + 2 + w * (tahne ? 62 : 190));
        D.needsUpdate = true;
      }

      // --- hrdinové, duch a kostrči ---
      const vybrany = Object.values(postavy).find(q => q.g.visible && !q.hostuje) ?? postavy.luke, slavi = t >= C.oslava;
      for (const q of Object.values(postavy)) if (q !== vybrany) { q.hostuje = slavi; q.g.visible = slavi; }
      kostrci.forEach(({ g: k }) => { k.visible = false; });
      obr.koren.updateMatrixWorld();
      if (t >= C.probuzeni) klid(vybrany);
      if (t >= C.dlan && t < C.oslava) {
        const odkud = podium.localToWorld(pom.set(-1.5, 0, 0)), cile = [odkud, V(odkud.x - 7, odkud.y + 6, 9), V(-124, odkud.y - 4, 74), V(-160, zem.y + 104, 112), V(-187, zem.y + 84, 88), V(zem.x + 1, zem.y + 70, zem.z + 13.5)];
        if (t < C.skok + 0.1) { let_.points.forEach((b, i) => b.copy(cile[i])); let_.updateArcLengths(); }
        const w = min(1, max(0, (t - C.skok) / (C.dotek - C.skok))), s = min(1, w * (0.55 + 0.9 * w - 0.45 * w * w));
        if (w) { let_.getPointAt(s, vybrany.g.position); let_.getTangentAt(s, smer); } else { vybrany.g.position.copy(odkud); smer.set(-1, 0, 0.25); }
        if (w >= 1) smer.set(0, 0, -1);
        natoc(vybrany.g, smer.x, smer.z);
        const leti = w > 0; if (leti && w < 1) vybrany.g.rotation.set(0.35, vybrany.g.rotation.y, 0.25 * sin(cas * 1.7), 'YXZ');
        vybrany.ruce.forEach((r, i) => r.rotation.set(w >= 1 ? -1.5 : leti ? -3 : 0, 0, (i ? 1 : -1) * 0.12));
        if (leti) vybrany.nohy.forEach((n, i) => { n.rotation.x = 0.5 + 0.2 * sin(cas * 3 + i * 2); });
        duch.visible = leti; duch.scale.setScalar(1.15 * min(1, w * 9)); duch.position.copy(vybrany.g.position); duch.position.y += 2.75; duch.quaternion.copy(vybrany.g.quaternion);
      }
      kytky.forEach(o => { o.visible = slavi; }); kameny.forEach(o => { o.visible = !slavi; });
      if (slavi) {
        const takt = cas * PI / 0.38, celem = (o, x, z) => natoc(o, x, z); // tančí do rytmu písničky
        [vybrany, ...Object.values(postavy).filter(q => q !== vybrany)].forEach((q, i) => {
          klid(q); if (i) q.g.visible = true;
          const skok = abs(sin(takt / 2 + i * 0.6));
          podium.localToWorld(q.g.position.set(-3.6, 0.75 * skok, i ? -1.5 : 1.3)); celem(q.g, -1, i ? 0.35 : -0.05);
          q.ruce.forEach((r, j) => r.rotation.set(-2.8 + 0.35 * sin(takt + j), 0, (j ? 1 : -1) * (0.35 + 0.25 * skok)));
          q.nohy.forEach((n, j) => { n.rotation.x = (j ? 1 : -1) * 0.5 * skok; }); q.hlava.rotation.z = 0.12 * sin(takt / 2);
        });
        tanecnici.forEach(({ g: k, nohy, ruce }, i) => {
          if (k.parent !== podium) podium.add(k);
          const s = sin(takt / 2 + i * PI), [x, z] = [[-1.2, 4], [-1.4, -4.3], [1.6, 2.4], [1.8, -2.6], [-6.2, 5.4], [-6, -5.8]][i];
          k.visible = true; k.scale.setScalar(1.05); k.position.set(x, abs(s) * 0.55, z); k.rotation.set(0, -PI / 2 + (i > 3 ? (z > 0 ? -0.7 : 0.7) * -1 : 0) + 0.45 * s, 0.16 * s);
          nohy.forEach((n, j) => { n.rotation.x = (j ? 1 : -1) * s * 0.7; }); ruce.forEach((r, j) => { r.rotation.z = (j ? 1 : -1) * (1.5 + 0.5 * s); });
        });
        duch.visible = true; duch.scale.setScalar(1.25); podium.localToWorld(duch.position.set(-2.6 + 0.8 * sin(cas * 1.3), 4.3 + 0.4 * sin(cas * 2.6), 0.9 * cos(cas * 1.3))); duch.rotation.set(0, -PI / 2 + 0.3 * sin(cas * 2), 0.2 * sin(cas * 2.6));
      }

      // --- jiskry kolem doteku a ohňostroj ---
      const J = jiskry.geometry.attributes.position, w = max(0, t - C.dotek);
      jiskry.material.opacity = w > 0 && t < C.sed ? 0.9 * max(0, 1 - w / 4) : 0;
      if (jiskry.material.opacity) { for (let i = 0; i < J.count; i++) { const a = i * 2.399 + w * 1.5, r = 13 + 4 * nah(i) + 9 * w * nah(i + 3); J.setXYZ(i, zem.x + cos(a) * r, zem.y + 66 + (nah(i + 1) - 0.4) * 26 + w * 16 * nah(i + 2), zem.z + sin(a) * r); } J.needsUpdate = true; }
      ohen(cas, mezi(C.oslava - 1.2, C.oslava + 0.5));

      svetelka.forEach(o => { o.visible = o.material.opacity > 0; });

      // --- záběry ---
      film.zaber = null; film.stin = 46;
      const zaber = (a, b, na, nb, k, stin = 46) => { film.zaber = { z: a.lerp(b, k), na: na.lerp(nb, k) }; film.stin = stin; }, cast = (a, b) => max(0, min(1, (t - a) / (b - a)));
      const okoY = obr.cast.hlava.matrixWorld.elements[13] + 16;
      if (t < C.probuzeni) return;
      if (t < C.odfuk) zaber(V(16, okoY - 3, 70), V(4, okoY + 1, 44), V(0, okoY - 3, 12), V(0, okoY - 1, 12), mezi(C.probuzeni, C.odfuk));
      else if (t < C.bazina) { const u = mezi(C.odfuk + 2.1, C.bazina - 0.6); zaber(V(64, 122, 66), V(52, 116, 40), V(0, 119, 26), V(-14, 142, 190), u, 80); }
      else if (t < C.dlan) zaber(V(7, 5, BAZINA.z + 23), V(5, 4, BAZINA.z + 20), V(0, 9, BAZINA.z - 6), V(0, 2.5, BAZINA.z), mezi(C.bazina, C.bazina + 0.9));
      else if (t < C.skok + 0.35) { podium.localToWorld(kam.set(-1.5, 0, 0)); zaber(V(kam.x + 17, kam.y + 7, -12), V(kam.x + 10, kam.y + 4.6, -6), V(kam.x - 16, kam.y + 1, 6), V(kam.x - 14, kam.y + 1.4, 5), mezi(C.dlan, C.skok)); }
      else if (t < C.dotek + 0.25) { // letí za hrdinou a na konci se podívá ke kmeni
        const u = cast(C.skok + 0.35, C.dotek); vybrany.g.getWorldPosition(kam);
        const od = V(kam.x - zem.x, 0, kam.z - zem.z).normalize(), blizko = V(kam.x + od.x * 12, kam.y + 3.4 - 5 * u, kam.z + od.z * 12), konecny = V(zem.x + 7, zem.y + 69, zem.z + 27), m = u ** 8; // strom je pořád za hrdinou
        zaber(blizko, konecny, V(kam.x, kam.y + 1.6, kam.z), V(kam.x, kam.y + 1.6, kam.z), m);
      } else if (t < C.rozkvet) zaber(V(zem.x + 7, zem.y + 69, zem.z + 27), V(zem.x + 16, zem.y + 66, zem.z + 58), V(zem.x, zem.y + 71, zem.z + 10), V(zem.x, zem.y + 74, zem.z), cast(C.dotek, C.rozkvet));
      else if (t < C.oslava) zaber(V(-165, 88, 262), V(20, 118, 232), V(-125, 72, 0), V(-78, 74, 0), mezi(C.rozkvet - 1, C.oslava + 1), 150);
      else if (t < C.tecka) { podium.localToWorld(kam.set(-3, 0, 0)); const u = cast(C.oslava, C.tecka); zaber(V(kam.x - 9, kam.y + 2.4, kam.z + 3.4), V(kam.x - 16, kam.y + 5.4, kam.z - 2), V(kam.x + 5, kam.y + 3, 0), V(kam.x + 12, kam.y + 5, 0), u); }
      else if (t < C.mrk) zaber(V(3, 4.6, BAZINA.z + 14), V(1.5, 5, BAZINA.z + 11), V(0, 3.4, BAZINA.z), V(0, 4.6, BAZINA.z), mezi(C.tecka, C.tecka + 3.6));
      else if (t < C.konec) zaber(V(-20, okoY + 4, 78), V(-6, okoY, 52), V(0, okoY - 2, 10), V(0, okoY - 1, 10), mezi(C.mrk, C.mrk + 1.6));
      else { const u = 0.16 * sin(cas * 0.12); zaber(V(-70 + 230 * sin(u), 92, 245 * cos(u)), V(0, 0, 0), V(-84, 82, 0), V(0, 0, 0), 0, 150); }
    },
  };
  return film;
}
