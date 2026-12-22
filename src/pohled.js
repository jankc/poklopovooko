// Šedý obraz zkoušky: kvádry místo modelů, ale už se světlem, mlhou a kamerou.
import * as THREE from '../vendor/three.module.js';
import { RYCHLOST } from './obr.js';
import { LADENI, OKO } from './hra.js';

const BARVY = { telo: 0x8b94a3, roh: 0xb0524c, rimsa: 0xaab2bf, prekazka: 0xc4a35a, mech: 0x6fbf5b, liana: 0x3f8f5a, houpacka: 0x9a7f5a, drobiva: 0xd9b95c, ukryt: 0x7c6a4c };
const DLAZDICE = 400; // krajina se po téhle délce opakuje

export function vytvorPohled(platno, hra) {
  const kresli = new THREE.WebGLRenderer({ canvas: platno, antialias: true });
  kresli.setPixelRatio(Math.min(devicePixelRatio, 2));
  kresli.shadowMap.enabled = true;
  const scena = new THREE.Scene();
  const obloha = new THREE.Color(0x52637f);
  scena.background = obloha;
  scena.fog = new THREE.Fog(obloha, 40, 380);
  const kamera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);

  const latka = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const telo = (geo, mat, rodic, x = 0, y = 0, z = 0) => {
    const t = new THREE.Mesh(geo, mat);
    t.position.set(x, y, z);
    t.castShadow = t.receiveShadow = true;
    rodic.add(t);
    return t;
  };

  // Světlo jde zezadu od kamery, protože hrdina leze po obrových zádech.
  const nebe = new THREE.HemisphereLight(0xb9cdf0, 0x3a4048, 1.5);
  scena.add(nebe);
  const slunce = new THREE.DirectionalLight(0xfff0d8, 2.4);
  slunce.castShadow = true;
  slunce.shadow.mapSize.set(2048, 2048);
  Object.assign(slunce.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 150 });
  slunce.shadow.bias = -0.0006;
  slunce.shadow.normalBias = 0.05;
  scena.add(slunce, slunce.target);

  // --- obr ---
  const { obr, h } = hra;
  scena.add(obr.koren);
  const materialy = Object.fromEntries(Object.entries(BARVY).map(([k, c]) => [k, latka(c)]));
  for (const p of obr.plochy) {
    const t = telo(new THREE.BoxGeometry(p.pul.x * 2, p.pul.y * 2, p.pul.z * 2), materialy[p.typ], p.cast, ...p.stred);
    if (p.typ === 'drobiva') p.obraz = t;
    if (p.typ === 'prekazka') t.castShadow = false; // její stín před okem nechrání, tak ať neláká
  }
  for (const x of [-1.1, 1.1]) telo(new THREE.CylinderGeometry(0.07, 0.07, 5.8, 6), materialy.liana, obr.cast.houpacka, x, -2.9);

  // Kam dopadne pěst. Žlutá hrdinu ještě sleduje, červená už stojí a platí přesně.
  const terc = telo(new THREE.PlaneGeometry(1, obr.zada.pul.z * 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), obr.cast.trup);
  terc.rotation.x = -Math.PI / 2;
  terc.castShadow = terc.receiveShadow = false;

  // --- kostrči, runy a úlomky ---
  const kost = latka(0xe9e6da), dira = latka(0x1c2027);
  const kostrci = hra.kostrci.map(k => {
    const g = new THREE.Group();
    const kus = (w, v, d, x, y, z = 0, mat = kost) => telo(new THREE.BoxGeometry(w, v, d), mat, g, x, y, z);
    telo(new THREE.SphereGeometry(0.34, 16, 12), kost, g, 0, 1.45);
    for (const x of [-0.13, 0.13]) telo(new THREE.SphereGeometry(0.09, 8, 6), dira, g, x, 1.48, 0.28);
    kus(0.26, 0.16, 0.22, 0, 1.12, 0.08);
    kus(0.1, 0.6, 0.1, 0, 0.8);
    for (const y of [0.72, 0.86, 1]) kus(0.5, 0.06, 0.24, 0, y);
    kus(0.36, 0.14, 0.2, 0, 0.5);
    const nohy = [-0.13, 0.13].map(x => kus(0.09, 0.48, 0.09, x, 0.24));
    const ruce = [-0.42, 0.42].map(x => kus(0.34, 0.08, 0.08, x, 0.98));
    k.p.cast.add(g);
    return { k, g, nohy, ruce };
  });
  const fialova = latka(0x9a6cff, { emissive: 0x6a35ff, emissiveIntensity: 0.9 });
  const runy = hra.runy.map(r => ({ r, t: telo(new THREE.TorusKnotGeometry(0.45, 0.13, 64, 8, 2, 3), fialova, obr.cast.hlava, r.poz.x, r.poz.y + 1.2, r.poz.z) }));
  const ulomky = Array.from({ length: 40 }, () => {
    const t = telo(new THREE.BoxGeometry(0.12, 0.4, 0.12), kost, scena);
    t.visible = false;
    return { t, vek: 9, rych: new THREE.Vector3() };
  });
  let dalsiUlomek = 0;
  function rozsyp(kde, mat) {
    for (let i = 0; i < 12; i++) {
      const u = ulomky[dalsiUlomek++ % ulomky.length];
      u.vek = 0; u.t.material = mat;
      u.t.position.copy(kde); u.t.position.y += 0.3 + i * 0.1;
      u.rych.set((Math.random() - 0.5) * 9, 3 + Math.random() * 5, (Math.random() - 0.5) * 9);
    }
  }
  const oko = new THREE.Group();
  oko.position.set(0, 6.5, 5.5);
  obr.cast.hlava.add(oko);
  const belmo = latka(0xf2f0e4, { emissive: 0x000000 });
  telo(new THREE.SphereGeometry(2.4, 32, 20), belmo, oko);
  // Světlo oka vychází přesně odtud, odkud počítají pravidla. Kde je za úkrytem stín, tam oko nevidí.
  const zar = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.25, 0);
  zar.position.set(...OKO);
  zar.castShadow = true;
  zar.shadow.mapSize.set(1024, 1024);
  zar.shadow.camera.near = 2; zar.shadow.camera.far = 80;
  zar.shadow.bias = -0.0005; zar.shadow.normalBias = 0.05;
  obr.cast.hlava.add(zar);
  scena.add(zar.target);
  oko.traverse(t => { t.castShadow = false; });
  // Kužel pohledu: špička v oku, dno u hrdiny, nebo na úkrytu, který mu stojí v cestě.
  const kuzel = telo(new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), scena);
  kuzel.castShadow = kuzel.receiveShadow = false;
  for (let i = 0; i < 4; i++) // soustředné kruhy, zatím místo spirály
    telo(new THREE.TorusGeometry(0.3 + i * 0.42, 0.11, 8, 32), latka(0x20242c), oko, 0, 0, Math.sqrt(2.4 ** 2 - (0.3 + i * 0.42) ** 2));

  // --- krajina ---
  const nahoda = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const stromy = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 9, 7), latka(0x46586a), 520);
  const nahrobky = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 2, 0.4), latka(0x7d8793), 90);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), svisle = new THREE.Vector3(0, 1, 0);
  const rozhod = (sit, od, sirka, posad) => {
    for (let i = 0; i < sit.count; i++) {
      const strana = nahoda() < 0.5 ? -1 : 1, v = 0.6 + nahoda() * 0.9;
      q.setFromAxisAngle(svisle, (nahoda() - 0.5) * 0.8);
      m.compose(new THREE.Vector3(strana * (od + nahoda() * sirka), posad * v, (nahoda() - 0.5) * DLAZDICE), q, new THREE.Vector3(v, v, v));
      sit.setMatrixAt(i, m);
    }
  };
  rozhod(stromy, 16, 150, 4.5);
  rozhod(nahrobky, 9, 16, 1);
  // Tři dlaždice za sebou: les tak vždycky sahá aspoň 400 m před obra i za něj, tedy až za mlhu.
  const pasy = [0, 1, 2].map(() => {
    const pas = new THREE.Group();
    for (const s of [stromy, nahrobky]) {
      const kopie = new THREE.InstancedMesh(s.geometry, s.material, s.count);
      kopie.instanceMatrix = s.instanceMatrix;
      kopie.frustumCulled = false;
      pas.add(kopie);
    }
    scena.add(pas);
    return pas;
  });
  const zeme = telo(new THREE.PlaneGeometry(900, 900), latka(0x5a6672), scena);
  zeme.rotation.x = -Math.PI / 2;
  zeme.castShadow = false;

  // Strom života na obzoru: jak hrdina stoupá, tak se blíží.
  const strom = new THREE.Group();
  const bezMlhy = c => latka(c, { fog: false, emissive: c, emissiveIntensity: 0.6 });
  telo(new THREE.CylinderGeometry(4, 7, 40, 12), bezMlhy(0x6b5648), strom, 0, 20);
  for (const [x, y, r] of [[0, 52, 16], [-13, 44, 11], [13, 45, 11]])
    telo(new THREE.IcosahedronGeometry(r, 1), bezMlhy(0x4fae9f), strom, x, y);
  strom.scale.setScalar(1.35);
  scena.add(strom);

  // --- hrdina ---
  const hrdina = new THREE.Group();
  const svetla = latka(0xf4f4f0), tmava = latka(0x2c313a);
  const trup = telo(new THREE.CapsuleGeometry(0.24, 0.42, 6, 14), svetla, hrdina, 0, 0.92);
  const hlava = telo(new THREE.SphereGeometry(0.27, 20, 14), svetla, hrdina, 0, 1.5);
  telo(new THREE.SphereGeometry(0.29, 20, 14), tmava, hlava, 0, 0.05, -0.05);
  const koncetina = (mat, x, y, d) => {
    const kloub = new THREE.Group();
    kloub.position.set(x, y, 0);
    telo(new THREE.CapsuleGeometry(0.085, d, 4, 8), mat, kloub, 0, -d / 2 - 0.04);
    hrdina.add(kloub);
    return kloub;
  };
  const ruce = [koncetina(svetla, -0.32, 1.2, 0.42), koncetina(svetla, 0.32, 1.2, 0.42)];
  const nohy = [koncetina(tmava, -0.13, 0.62, 0.42), koncetina(tmava, 0.13, 0.62, 0.42)];
  const mec = telo(new THREE.BoxGeometry(0.07, 1.15, 0.16), latka(0xcfe4ff, { emissive: 0x6d9bd6, emissiveIntensity: 0.4 }), ruce[1], 0, -1);
  scena.add(hrdina);
  const kruh = telo(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x0b1018, transparent: true, opacity: 0.45, depthWrite: false }), scena);
  kruh.rotation.x = -Math.PI / 2;
  kruh.castShadow = kruh.receiveShadow = false;

  const duch = new THREE.Group();
  const zelena = latka(0x63c94e, { emissive: 0x2f7a22, transparent: true, opacity: 0.92 });
  telo(new THREE.SphereGeometry(0.55, 24, 16), zelena, duch).scale.set(1, 1.15, 0.8);
  for (const x of [-1, 1]) {
    telo(new THREE.ConeGeometry(0.2, 0.9, 10), zelena, duch, x * 0.7, 0.05).rotation.z = -x * 1.9;
    telo(new THREE.SphereGeometry(0.1, 10, 8), tmava, duch, x * 0.2, 0.15, 0.4);
  }
  telo(new THREE.ConeGeometry(0.35, 0.9, 12), zelena, duch, 0, -0.7).rotation.x = Math.PI;
  scena.add(duch);

  // --- prach pod chodidlem ---
  const prach = Array.from({ length: 24 }, () => {
    const t = telo(new THREE.SphereGeometry(1, 10, 8), latka(0x98a2ad, { transparent: true, depthWrite: false }), scena);
    t.castShadow = false; t.visible = false;
    return { t, vek: 9, smer: new THREE.Vector3() };
  });
  let dalsi = 0;

  const klidne = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const posun = hra.posunKamery(new THREE.Vector3());
  const cil = h.poz.clone(), pom = new THREE.Vector3(), paprsek = new THREE.Raycaster();
  let otres = 0, faze = 0, duchVelikost = 0, konecCas = 0, cas = 0, rozhledCas = 0, rozhledDoba = 0;
  const ZABER = new THREE.Vector3(-50, 64, -82), ZABER_CIL = new THREE.Vector3(-22, 34, 45), pohledNa = new THREE.Vector3();
  const osa = new THREE.Vector3(), matice = new THREE.Matrix4(), barva = new THREE.Color();
  const smerovani = new THREE.Quaternion();

  function velikost() {
    kresli.setSize(innerWidth, innerHeight, false);
    kamera.aspect = innerWidth / innerHeight;
    kamera.updateProjectionMatrix();
  }
  addEventListener('resize', velikost);
  velikost();

  return {
    kamera, posun,
    /** Vodorovný směr, kterým se kamera opravdu dívá — podle něj se čte páčka. */
    dopredu: v => v.copy(posun).setY(0).normalize().negate(),

    /** Kamera se na chvíli zvedne a ukáže obra i strom života, ke kterému jde. */
    rozhled(doba, hned = false) { rozhledDoba = doba; rozhledCas = hned ? 0.8 : 0; },
    preskoc() { rozhledCas = Math.max(rozhledCas, rozhledDoba - 0.8); },
    get rozhlizi() { return rozhledCas < rozhledDoba; },

    snimek(dt) {
      cas += dt;
      for (const u of hra.udalosti) if (/^dup|placnuti/.test(u)) {
        otres = 1;
        if (u === 'placnuti') continue;
        obr.cast['chodidlo' + u[3]].getWorldPosition(pom);
        for (let i = 0; i < 12; i++) {
          const p = prach[dalsi++ % prach.length], u2 = (i / 12) * Math.PI * 2;
          p.vek = 0; p.smer.set(Math.cos(u2), 0.25, Math.sin(u2) * 1.6);
          p.t.position.set(pom.x + p.smer.x * 3, 0.5, pom.z + p.smer.z * 3);
        }
      }
      const z = -(obr.cas * RYCHLOST % DLAZDICE) - DLAZDICE / 2;
      pasy.forEach((pas, i) => { pas.position.z = z + i * DLAZDICE; });
      for (const p of prach) {
        p.vek += dt;
        p.t.visible = p.vek < 1.6;
        if (!p.t.visible) continue;
        p.t.position.addScaledVector(p.smer, 5 * Math.exp(-2.2 * p.vek) * dt);
        p.t.position.z -= RYCHLOST * dt;
        p.t.scale.setScalar(0.7 + p.vek * 1.6);
        p.t.material.opacity = 0.5 * (1 - p.vek / 1.6);
      }
      strom.position.set(-62, -4, 90 + 250 * Math.max(0, 1 - hra.cas / LADENI.limit));

      // nástrahy
      for (const p of obr.plochy) if (p.obraz) {
        p.obraz.visible = !p.pryc;
        p.obraz.position.x = p.stred.x + (p.cas > 0 ? Math.sin(cas * 60) * 0.06 : 0);
      }
      for (const { k, g, nohy: kn, ruce: kr } of kostrci) {
        if (g.visible && !k.zije) rozsyp(g.getWorldPosition(pom), kost);
        g.visible = k.zije;
        const s = Math.sin(cas * 9 + k.x0);
        g.position.copy(k.poz); g.position.y += Math.abs(s) * 0.22;
        g.rotation.y = k.smer * Math.PI / 2;
        kn.forEach((n, i) => { n.rotation.x = (i ? 1 : -1) * s * 0.7; });
        kr.forEach((n, i) => { n.rotation.z = (i ? 1 : -1) * (0.3 + s * 0.4); });
      }
      for (const { r, t } of runy) {
        if (t.visible && !r.zije) rozsyp(t.getWorldPosition(pom), fialova);
        t.visible = r.zije;
        t.rotation.y = cas * 1.6;
        t.position.y = r.poz.y + 1.2 + Math.sin(cas * 2 + r.poz.x) * 0.15;
      }
      for (const u of ulomky) {
        u.vek += dt;
        u.t.visible = u.vek < 1.4;
        u.rych.y -= 22 * dt;
        u.t.position.addScaledVector(u.rych, dt);
        u.t.rotation.x += 9 * dt; u.t.rotation.z += 7 * dt;
      }
      const miri = hra.ruka.stav === 'miri' || hra.ruka.stav === 'pada';
      terc.visible = miri;
      if (miri) {
        const { ruka: { zamek, sirka } } = LADENI, { stred, pul } = obr.zada, x = obr.ruka.bod.x;
        const pevny = hra.ruka.stav === 'pada' || hra.ruka.cas >= zamek;
        const x1 = Math.max(stred.x - pul.x, x - sirka), x2 = Math.min(stred.x + pul.x, x + sirka);
        terc.position.set((x1 + x2) / 2, stred.y + pul.y + 0.05, stred.z);
        terc.scale.x = x2 - x1;
        terc.material.color.set(pevny ? 0xd0201a : 0xe8b020);
        terc.material.opacity = pevny ? 0.75 : 0.45;
      }

      // hrdina
      hrdina.position.copy(h.poz);
      if (h.smer.lengthSq() > 0.1) {
        osa.crossVectors(h.nahoru, h.smer).normalize();
        smerovani.setFromRotationMatrix(matice.makeBasis(osa, h.nahoru, pom.crossVectors(osa, h.nahoru)));
      }
      hrdina.quaternion.slerp(smerovani, 1 - Math.exp(-14 * dt));
      const v = Math.hypot(h.rych.x, h.rych.z), leze = h.stav === 'leze', visi = h.plachti || h.stav === 'duch';
      faze += dt * (leze ? 8 : v * 1.7);
      const kmit = Math.sin(faze) * (h.stav === 'zem' ? Math.min(1, v / 5) * 0.95 : leze ? 0.45 : 0.15);
      ruce.forEach((r, i) => {
        const s = i ? 1 : -1;
        r.rotation.set(leze ? -2.6 + s * kmit : visi || h.stav === 'vyhoup' ? -3 : s * kmit, 0, visi ? s * 0.12 : h.stav === 'vzduch' ? s * 1.1 : s * 0.12);
      });
      const seka = h.sek > 0 ? 1 - h.sek / LADENI.sek : -1;
      if (seka >= 0) ruce[1].rotation.set(-3 + 3.4 * seka, 0, 0.9 - 1.6 * seka);
      mec.visible = !leze && !visi;
      trup.rotation.z = hlava.rotation.z = h.omracen > 0 ? Math.sin(cas * 22) * 0.3 : 0;
      nohy.forEach((n, i) => { n.rotation.x = (i ? -1 : 1) * kmit + (h.stav === 'vzduch' && !visi ? -0.35 : 0); });
      trup.rotation.x = h.stav === 'zem' ? Math.min(0.18, v * 0.025) : 0;
      const natah = h.stav === 'vzduch' && !visi ? Math.max(-0.08, Math.min(0.14, h.rych.y * 0.014)) : 0;
      hrdina.scale.set(1 - natah / 2, 1 + natah, 1 - natah / 2);

      duchVelikost += ((visi ? 1 : 0) - duchVelikost) * (1 - Math.exp(-14 * dt));
      duch.visible = duchVelikost > 0.03;
      duch.scale.setScalar(duchVelikost * 1.15);
      duch.position.copy(h.poz); duch.position.y += 2.75 + Math.sin(cas * 5) * 0.06;
      duch.quaternion.copy(hrdina.quaternion);

      // Stín přímo pod hrdinou: bez něj se ve skoku nedá odhadnout, kam dopadne.
      paprsek.set(pom.copy(h.poz).setY(h.poz.y + 0.5), new THREE.Vector3(0, -1, 0));
      paprsek.far = 40;
      const pod = h.stav === 'leze' ? null : paprsek.intersectObject(obr.koren, true)[0];
      kruh.visible = !!pod;
      if (pod) kruh.position.copy(pod.point).setY(pod.point.y + 0.04);

      // oko sleduje hrdinu
      obr.cast.hlava.worldToLocal(pom.copy(h.poz)).sub(oko.position);
      if (pom.z < 2) pom.z = 2;
      oko.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pom.normalize()), 1 - Math.exp(-4 * dt));

      const { stav: okoStav, cas: okoCas } = hra.oko;
      const sviti = okoStav !== 'klid';
      belmo.emissive.set(okoStav === 'diva' ? 0xd0301a : okoStav === 'varovani' ? 0xa07a10 : 0x000000);
      kuzel.visible = sviti;
      if (sviti) {
        zar.getWorldPosition(kuzel.position);
        pom.copy(h.poz).setY(h.poz.y + 1);
        kuzel.lookAt(pom);
        const siroko = okoStav === 'diva' ? 3.2 : 0.6 + okoCas * 0.8;
        const { dosah } = hra.oko;
        kuzel.scale.set(siroko * dosah, siroko * dosah, kuzel.position.distanceTo(pom) * dosah);
        kuzel.material.color.copy(barva.set(okoStav === 'diva' ? 0xff5a30 : 0xffd040));
        kuzel.material.opacity = okoStav === 'diva' ? 0.16 : 0.1;
        zar.color.copy(barva);
        zar.target.position.copy(pom);
        zar.angle = Math.atan(6 / kuzel.position.distanceTo(pom));
      }
      // Zhasíná se silou, ne přes `visible`: to by se pokaždé znovu překládaly shadery.
      const zmena = 1 - Math.exp(-10 * dt);
      zar.intensity += ((okoStav === 'diva' ? 7 : sviti ? 4 : 0) - zar.intensity) * zmena;
      zar.shadow.autoUpdate = sviti;
      slunce.intensity += ((sviti ? 0.9 : 2.4) - slunce.intensity) * zmena;
      nebe.intensity += ((sviti ? 0.9 : 1.5) - nebe.intensity) * zmena;
      // Kruh pod nohama říká totéž: zelený = schovaný, červený = oko tě vidí.
      kruh.material.color.set(!sviti ? 0x0b1018 : hra.oko.vidi ? 0xff3018 : 0x6dff6a);
      kruh.material.opacity = sviti ? 0.9 : 0.45;
      kruh.scale.setScalar(sviti ? 1.9 : 1);

      // kamera
      const mekce = 1 - Math.exp(-(h.stav === 'duch' ? 3 : 7) * dt);
      if (hra.konec) {
        // Odměna nahoře: kamera odletí a ukáže celého obra.
        konecCas += dt;
        const k = Math.min(1, konecCas / 6), s = k * k * (3 - 2 * k), u = -1.15 + konecCas * 0.05;
        pom.set(Math.sin(u) * 82, 16, Math.cos(u) * 82);
        posun.lerp(pom, s * 0.05);
        cil.lerp(pom.set(0, 32, 0), s * 0.05);
      } else {
        hra.posunKamery(pom);
        posun.lerp(pom, 1 - Math.exp(-1.8 * dt));
        cil.lerp(pom.copy(h.poz).setY(h.poz.y + 2.4), mekce);
      }
      kamera.position.copy(cil).add(posun);
      otres *= Math.exp(-3.2 * dt);
      if (!klidne) kamera.position.y += Math.sin(cas * 38) * 0.13 * otres;
      pohledNa.copy(cil);
      if (rozhledCas < rozhledDoba) {
        rozhledCas += dt;
        const w = Math.max(0, Math.min(1, rozhledCas / 0.8, (rozhledDoba - rozhledCas) / 0.8)), s = w * w * (3 - 2 * w);
        kamera.position.lerp(ZABER, s);
        pohledNa.lerp(ZABER_CIL, s);
      }
      kamera.lookAt(pohledNa);

      slunce.target.position.copy(cil);
      slunce.position.copy(cil).add(pom.set(-22, 48, -44));
      kresli.render(scena, kamera);
    },
    znovu() { cil.copy(h.poz); hra.posunKamery(posun); konecCas = 0; },
  };
}
