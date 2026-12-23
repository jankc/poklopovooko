// Obraz: světla, kamera a všechno, co se hýbe. Vzhled obra je v kulisy.js, krajina v krajina.js, postavy v postavy.js.
import * as THREE from '../vendor/three.module.js';
import { EffectComposer } from '../vendor/dodatky/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/dodatky/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/dodatky/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/dodatky/postprocessing/OutputPass.js';
import { RYCHLOST, OKO, MECH } from './obr.js';
import { LADENI } from './hra.js';
import { oblekni } from './kulisy.js';
import { postavKrajinu, MLHA, kStromu } from './krajina.js';
import { luke, anabeth, duch as novyDuch, kostrc, krkavcice, oko as noveOko } from './postavy.js';
import { BOJ } from './boj.js';
import { vytvorKonec, MLHA_RANO } from './konec.js';
import { sit, sum } from './telo.js';

const SVETLO = { nebe: 1.15, mesic: 2.7, zapad: 0.85, tma: 0.38 }; // tma = kolik zbude, když svítí oko

export function vytvorPohled(platno, hra) {
  const kresli = new THREE.WebGLRenderer({ canvas: platno, powerPreference: 'high-performance' });
  kresli.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  kresli.shadowMap.enabled = true;
  kresli.toneMapping = THREE.ACESFilmicToneMapping;
  kresli.toneMappingExposure = 1.15;
  const scena = new THREE.Scene();
  scena.fog = new THREE.Fog(MLHA, 45, 560);
  const kamera = new THREE.PerspectiveCamera(55, 1, 0.3, 1600);
  // Vlastní cíl s vyhlazením: `antialias` u rendereru na skládání obrazu nepůsobí.
  let ostrost = Math.min(devicePixelRatio, 1.5), pomalu = 0; // když to počítač nestíhá, ubere se rozlišení i srst
  const skladba = new EffectComposer(kresli, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  skladba.addPass(new RenderPass(scena, kamera));
  skladba.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.6, 0.92));
  skladba.addPass(new OutputPass());

  const latka = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
  const telo = (geo, mat, rodic, x = 0, y = 0, z = 0) => {
    const t = new THREE.Mesh(geo, mat);
    t.position.set(x, y, z);
    t.castShadow = t.receiveShadow = true;
    rodic.add(t);
    return t;
  };

  // Měsíc svítí zezadu od kamery, protože hrdina leze po obrových zádech. Od stromu života jde teplé světlo.
  const nebe = new THREE.HemisphereLight(0x8fa4ff, 0x4a3a4a, SVETLO.nebe);
  scena.add(nebe);
  const slunce = new THREE.DirectionalLight(0xdfe6ff, SVETLO.mesic);
  slunce.castShadow = true;
  slunce.shadow.mapSize.set(2048, 2048);
  Object.assign(slunce.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 260 });
  slunce.shadow.bias = -0.0006;
  slunce.shadow.normalBias = 0.08;
  scena.add(slunce, slunce.target);
  const zapad = new THREE.DirectionalLight(0xffb48c, SVETLO.zapad);
  zapad.position.copy(kStromu).setY(0.25);
  scena.add(zapad);
  const krajina = postavKrajinu(scena);

// --- obr ---
  const { obr, h } = hra;
  scena.add(obr.koren);
  const { latky, slama, ohni } = oblekni(obr), listi = latka(0x6fc455);
  // Kvádry z pravidel zůstávají neviditelné: hledá se na nich místo pro stín pod hrdinou. S ?kvadry jsou vidět.
  const ladiMat = new THREE.MeshBasicMaterial({ color: 0xff40ff, wireframe: true }), ukazat = new URLSearchParams(location.search).has('kvadry');
  const kvadry = obr.plochy.map(p => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(p.pul.x * 2, p.pul.y * 2, p.pul.z * 2), ladiMat);
    p.mistni.decompose(t.position, t.quaternion, t.scale);
    t.visible = ukazat;
    t.userData.p = p;
    p.cast.add(t);
    return t;
  });

  // Kam dopadne pěst. Žlutá hrdinu ještě sleduje, červená už stojí a platí přesně.
  const terc = telo(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), scena);
  terc.castShadow = terc.receiveShadow = false;

  // --- kostrči, runy a úlomky ---
  const kost = latka(0xe9e0c8);
  const latkaKosti = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const kostrci = hra.kostrci.map(k => {
    const { g, nohy, ruce } = kostrc(latkaKosti);
    const rimsa = new THREE.Group(); // souřadnice římsy, po které chodí
    k.p.mistni.decompose(rimsa.position, rimsa.quaternion, rimsa.scale);
    k.p.cast.add(rimsa.add(g));
    return { k, g, nohy, ruce };
  });
  const fialova = latka(0x9a6cff, { emissive: 0x7a3dff, emissiveIntensity: 1.7, roughness: 0.2, flatShading: true });
  // Krkavčice, její koule a vlna žijí v souřadnicích temene a výška se měří od trávy.
  const boj = hra.krkavcice, temeno = new THREE.Group(), krk = krkavcice();
  obr.temeno.mistni.decompose(temeno.position, temeno.quaternion, temeno.scale);
  temeno.position.y += obr.temeno.pul.y;
  obr.temeno.cast.add(temeno.add(krk.g));
  krk.g.scale.setScalar(2.3); krk.g.position.copy(boj.poz); krk.g.rotation.order = 'YXZ';
  const kouzlo = (geo, color, opacity) => { const t = telo(geo, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), temeno); t.castShadow = t.receiveShadow = false; return t; };
  const stit = kouzlo(new THREE.IcosahedronGeometry(3.3, 3), 0x9a5cff, 0.1); // dokud ho má, meč jí neublíží
  const koule = kouzlo(new THREE.IcosahedronGeometry(0.42, 2), 0xffffff, 1), zareKoule = new THREE.Sprite(new THREE.SpriteMaterial({ map: krajina.zare, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  zareKoule.scale.setScalar(3.6); koule.add(zareKoule); koule.visible = false;
  // Vlna je svítící zídka po zemi: je na ní vidět, že se musí přeskočit.
  const vlna = kouzlo(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0), 0xb070ff, 0.75), P = vlna.geometry.attributes.position;
  vlna.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: P.count }, (_, i) => Array(3).fill(P.getY(i) > 0.5 ? 0.08 : 1)).flat(), 3));
  vlna.material.vertexColors = true; vlna.visible = false;
  const hvezdy = Array.from({ length: 4 }, () => { const t = kouzlo(new THREE.OctahedronGeometry(0.2), 0xffe060, 1); t.visible = false; return t; });
  const runy = hra.runy.map(r => {
    const t = telo(new THREE.OctahedronGeometry(0.62, 0).scale(0.75, 1.5, 0.75), fialova, temeno);
    t.scale.setScalar(0.62);
    for (const [q, u] of [[1, 0.5], [0.8, -0.7]]) telo(new THREE.TorusGeometry(q, 0.045, 6, 40).rotateX(Math.PI / 2 + u), fialova, t).castShadow = false;
    return { r, t };
  });
  const sut = latka(0x8a84a4);
  const sediva = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), RK = LADENI.kamen.polomer;
  const kamen = sit((x, y, z) => Math.hypot(x, y * 1.1, z) - 4.2 + 1.6 * sum(x * 0.45 + 9, y * 0.45, z * 0.45), [[-5, -5, -5], [5, 5, 5]], 0.6, (x, y, z, nx, ny, nz, s) => { const k = (0.25 + 0.5 * sum(x, y, z)) * (0.4 + 0.6 * s); return [k * 0.55, k * 0.5, k * 0.7, 0]; }).scale(RK / 3.6, RK / 3.6, RK / 3.6);
  const kameny = hra.kameny.map(k => {
    const g = new THREE.Group();
    k.l.mistni.decompose(g.position, g.quaternion, g.scale);
    k.l.cast.add(g);
    return { k, t: telo(kamen, sediva, g) };
  });
  // Pára z tlamy ukazuje, kde a kdy výdech nese nahoru.
  const { dech } = obr, paraLatka = new THREE.SpriteMaterial({ map: krajina.zare, color: 0xbfe6ff, transparent: true, opacity: 0, depthWrite: false });
  const ustaRam = new THREE.Group();
  ustaRam.quaternion.setFromRotationMatrix(dech.ram);
  dech.cast.add(ustaRam);
  const para = Array.from({ length: 22 }, (_, i) => {
    const t = new THREE.Sprite(paraLatka);
    ustaRam.add(t);
    return { t, x: (i * 0.618) % 1, z: (i * 0.382) % 1, y: i / 22 };
  });
  // Šipky říkají, co mlha neřekne: tudy nahoru a nahoře doleva na římsu. Bez výdechu jen slabě svítí.
  const tvarSipky = new THREE.Shape([[-1.5, -0.7], [0, 0.6], [1.5, -0.7], [1.5, 0.1], [0, 1.4], [-1.5, 0.1]].map(b => new THREE.Vector2(...b)));
  const sipkaLatka = new THREE.MeshBasicMaterial({ color: 0xa8fff0, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const sipky = Array.from({ length: 6 }, (_, i) => {
    const s = new THREE.Mesh(new THREE.ShapeGeometry(tvarSipky), sipkaLatka);
    if (i === 5) { s.position.set(-13.2, 25.8, -14.8); s.rotation.z = -Math.PI / 2; } // +u je na obličeji vlevo
    ustaRam.add(s);
    return s;
  });
  const ulomky = Array.from({ length: 40 }, () => {
    const t = telo(new THREE.BoxGeometry(0.12, 0.34, 0.12), kost, scena);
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
  const zrak = noveOko(latky.srst), oko = zrak.bulva; // otáčí se jen bulva, víčka drží v důlku
  zrak.g.position.set(0, OKO[1], 12);
  zrak.g.scale.setScalar(2.6);
  obr.cast.hlava.add(zrak.g);
  // Světlo oka vychází přesně odtud, odkud počítají pravidla. Kde je za úkrytem stín, tam oko nevidí.
  const zar = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.25, 0);
  zar.position.set(...OKO);
  zar.castShadow = true;
  zar.shadow.mapSize.set(1024, 1024);
  zar.shadow.camera.near = 2; zar.shadow.camera.far = 130; // až na konec paže
  zar.shadow.bias = -0.0005; zar.shadow.normalBias = 0.05;
  obr.cast.hlava.add(zar);
  scena.add(zar.target);
  // Kužel pohledu: špička v oku, dno u hrdiny, nebo na úkrytu, který mu stojí v cestě.
  const kuzel = telo(new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), scena);
  kuzel.castShadow = kuzel.receiveShadow = false;
  // --- hrdina ---
  const postavy = { luke: luke(), anabeth: anabeth() };
  let menu = true, vybrana, hrdina, trup, hlava, ruce, nohy, mec; // kterou postavou se hraje; v menu stojí obě vedle sebe
  const vyber = kdo => { vybrana = kdo; ({ g: hrdina, trup, hlava, ruce, nohy, mec } = postavy[kdo]); };
  vyber('luke');
  for (const p of Object.values(postavy)) scena.add(p.g);
  const kruh = telo(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x0b1018, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }), scena);
  kruh.rotation.x = -Math.PI / 2;
  kruh.castShadow = kruh.receiveShadow = false;

  const duch = novyDuch();
  scena.add(duch);

  // --- prach pod chodidlem ---
  const prach = Array.from({ length: 24 }, () => {
    const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: krajina.zare, color: 0x9a93b8, transparent: true, depthWrite: false }));
    t.visible = false;
    scena.add(t);
    return { t, vek: 9, maly: 1, smer: new THREE.Vector3() };
  });
  let dalsi = 0;

  const klidne = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const posun = hra.posunKamery(new THREE.Vector3());
  const cil = h.poz.clone(), pom = new THREE.Vector3(), paprsek = new THREE.Raycaster();
  const svisle = new THREE.Vector3(0, 1, 0);
  let sipkyFaze = 0;
  const lezlOd = new THREE.Vector3();
  const svetylko = new THREE.PointLight(0xffe2b0, 0, 7, 1.2); // pod římsou by hrdina ve stínu listí zanikla
  scena.add(svetylko);
  let divej = null, vicka = 0.6, otres = 0, faze = 0, duchVelikost = 0, konecCas = 0, cas = 0, rozhledCas = 0, rozhledDoba = 0, rozhledMira = 0;
  const ODJEZD = 1.8, NAVRAT = 1.2; // jak dlouho kamera odjíždí na rozhled a vrací se
  const ZABER = new THREE.Vector3(-105, 128, -190), ZABER_CIL = new THREE.Vector3(-48, 78, 60), pohledNa = new THREE.Vector3();
  const osa = new THREE.Vector3(), sluncePosun = new THREE.Vector3(-33, 72, -60), matice = new THREE.Matrix4(), barva = new THREE.Color();
  const smerovani = new THREE.Quaternion();

  function velikost() {
    kresli.setSize(innerWidth, innerHeight, false);
    skladba.setSize(innerWidth, innerHeight);
    kamera.aspect = innerWidth / innerHeight;
    kamera.updateProjectionMatrix();
  }
  addEventListener('resize', velikost);
  velikost();

  // Menu: obě postavy stojí na chodidle čelem ke kameře, vybraná zvedne zbraň. Rozestup musí sedět s tlačítky v index.html.
  const chodidlo = obr.cast.chodidloP, mistoVMenu = new THREE.Vector3(), celem = new THREE.Vector3();
  function nastup(dt) {
    celem.copy(posun).setY(0).normalize();
    const y = chodidlo.worldToLocal(mistoVMenu.copy(h.poz)).y;
    Object.entries(postavy).forEach(([kdo, p], i) => {
      mistoVMenu.set(celem.z, 0, -celem.x).multiplyScalar(i ? 1 : -1).add(h.poz);
      p.g.position.copy(chodidlo.localToWorld(chodidlo.worldToLocal(mistoVMenu).setY(y)));
      p.g.rotation.set(0, Math.atan2(celem.x, celem.z), 0);
      p.g.scale.set(1, 1 + 0.008 * Math.sin(cas * 2.4 + i), 1);
      const s = p.zbrojna ? 1 : -1, ma = kdo === vybrana, k = 1 - Math.exp(-9 * dt);
      p.zveda = (p.zveda ?? 0) + (ma - (p.zveda ?? 0)) * k;
      p.ruce[p.zbrojna].rotation.set(-2.75 * p.zveda, 0, s * (0.12 + 0.35 * p.zveda));
      p.ruce[1 - p.zbrojna].rotation.set(0, 0, -s * 0.14);
      p.mec.rotation.x = p.naZadech ? 1.15 * (1 - p.zveda) : 0;
      p.nohy.forEach(n => n.rotation.set(0, 0, 0)); p.trup.rotation.set(0, 0, 0);
      p.hlava.rotation.set(0, 0, 0.04 * Math.sin(cas * 1.3 + i * 2));
      p.mec.visible = true; if (p.naZadech) p.naZadech.visible = false;
    });
  }

  // Krkavčice: postoj podle toho, co zrovna dělá. Po výhře ji Poklop odfoukne.
  const smerTemene = new THREE.Matrix3(), hrdinaTam = new THREE.Vector3(), vitr = new THREE.Vector3();
  let bojMira = 0, uvodMira = 0;
  function carodejka(dt) {
    const { stav, cas: kdy, utok, poz } = boj, { g, ruce: kr, nohy: kn, hlava: kh, trup: kt } = krk, k = 1 - Math.exp(-9 * dt);
    const dole = stav === 'omracena', vyhra = hra.konec && !hra.prohra;
    temeno.worldToLocal(hrdinaTam.copy(h.poz));
    if (vyhra) { // zapotácí se, zbytek dohraje konec.js
      g.position.copy(poz); g.position.y += 1.5 * hra.finale.mezi(0, 1.6);
      g.rotation.x = 0.25 * Math.sin(cas * 25);
    } else {
      g.position.copy(poz); if (!dole) g.position.y += Math.sin(cas * 2.1) * 0.22;
      const smer = Math.atan2(hrdinaTam.x - poz.x, hrdinaTam.z - poz.z), o = Math.atan2(Math.sin(smer - g.rotation.y), Math.cos(smer - g.rotation.y));
      g.rotation.y += stav === 'zasazena' ? 14 * dt : o * k;
      g.rotation.x += ((stav === 'leti' ? 0.22 : 0) - g.rotation.x) * k;
    }
    const smeje = stav === 'uvod' || stav === 'pest' || (stav === 'leti' && kdy < 0.8), mava = Math.sin(cas * 3);
    const [rx, rz] = vyhra ? [-2.6 + Math.sin(cas * 24) * 0.5, 0.7] : dole ? [-0.3, 0.25] : stav === 'zasazena' ? [-1.2, 1.3]
      : stav === 'kouzli' ? (utok === 'vlna' ? [-2.9, 0.5] : [-2.7, 0.3]) : (stav === 'koule' || stav === 'pest') && kdy < 0.7 ? [-1.5, 0.15] : stav === 'vlna' && kdy < 0.6 ? [-0.5, 0.9] : [-0.15 + 0.1 * mava, 0.55 + 0.12 * mava];
    kr.forEach((r, i) => { const s = i ? 1 : -1; r.rotation.x += (rx - r.rotation.x) * k; r.rotation.z += (s * rz - r.rotation.z) * k; });
    kn.forEach((n, i) => { n.rotation.x += ((dole ? 0 : 0.3 + (i ? 1 : -1) * 0.12 * Math.sin(cas * 2.4)) - n.rotation.x) * k; });
    kh.rotation.set(smeje ? -0.22 + 0.1 * Math.abs(Math.sin(cas * 13)) : 0, 0, dole ? 0.3 * Math.sin(cas * 4) : 0);
    kt.rotation.z = dole ? 0.1 * Math.sin(cas * 4) : 0;

    const chranena = !dole && stav !== 'zasazena' && !hra.konec;
    stit.visible = chranena; stit.position.copy(g.position); stit.position.y += 2.4; stit.rotation.y = cas * 0.5;
    stit.scale.setScalar(1 + 0.03 * Math.sin(cas * 5));
    hvezdy.forEach((t, i) => { const u = cas * 4 + i * Math.PI / 2; t.visible = dole; t.position.set(poz.x + Math.sin(u) * 1.4, poz.y + 5.6 + 0.15 * Math.sin(u * 2), poz.z + Math.cos(u) * 1.4); t.rotation.y = -u; });

    // Koule roste nad rukama, letí fialová, a jakmile ji hrdina odpálí, zezelená.
    const roste = stav === 'kouzli' && utok === 'koule', { koule: ko, vlna: vl } = boj;
    koule.visible = !hra.konec && (ko.zije || roste);
    if (roste) { koule.position.copy(g.position); koule.position.y += 5.8; koule.scale.setScalar(Math.max(0.05, kdy / BOJ.kouzli) * 1.3); } else { koule.position.copy(ko.poz); koule.scale.setScalar(1.3 + 0.12 * Math.sin(cas * 18)); }
    zareKoule.material.color.set(ko.zije && ko.zpet ? 0x50ff60 : 0xa040ff); koule.material.color.set(ko.zije && ko.zpet ? 0xd0ffd0 : 0xe0b0ff);
    koule.rotation.x = cas * 6;
    vlna.visible = vl.zije && !hra.konec;
    if (vlna.visible) { vlna.position.set(vl.poz.x, 0, vl.poz.z); vlna.scale.set(vl.r, 1.1, vl.r); vlna.material.opacity = 0.8 * Math.min(1, (BOJ.vlna.dosah - vl.r) / 8); }
  }

  const film = vytvorKonec({ scena, hra, krajina, krk, postavy, duch, kostrci, zrak, klidne, latky }), noc = new THREE.Color(MLHA), rano = { nebe: new THREE.Color(0xffe0d0), zem: new THREE.Color(0x7a8a5a), slunce: new THREE.Color(0xffe2b8) }, zVecera = { nebe: nebe.color.clone(), zem: nebe.groundColor.clone(), slunce: slunce.color.clone() };
  let stin = 46;
  // Shadery konce se přeloží už při načtení, jinak by se film v nejhezčí chvíli zasekl.
  kresli.setRenderTarget(skladba.renderTarget1); kresli.compile(scena, kamera); kresli.setRenderTarget(null);

  return {
    kamera, posun, vyber, hraje: () => (menu ? '' : vybrana),
    /** Konec menu: zůstane jen vybraná postava a kamera se vrátí za ni. */
    zacni() { menu = false; for (const [kdo, p] of Object.entries(postavy)) p.g.visible = kdo === vybrana; },
    /** Vodorovný směr, kterým se kamera opravdu dívá — podle něj se čte páčka. */
    dopredu: v => v.copy(posun).setY(0).normalize().negate(),

    /** Kamera se na chvíli zvedne a ukáže obra i strom života, ke kterému jde. */
    rozhled(doba, hned = false) { rozhledDoba = doba; rozhledCas = hned ? ODJEZD : 0; rozhledMira = hned ? 1 : 0; },
    preskoc() { rozhledCas = Math.max(rozhledCas, rozhledDoba - NAVRAT * rozhledMira); },
    get rozhlizi() { return rozhledCas < rozhledDoba; },

    snimek(dt) {
      const vyhra = hra.finale.bezi;
      if (vyhra) dt *= film.tempo;
      cas += dt;
      pomalu = Math.max(0, pomalu + (dt > 0.024 ? dt : -2 * dt));
      if (pomalu > 2 && ostrost > 0.6) { ostrost *= 0.8; pomalu = 0; kresli.setPixelRatio(ostrost); skladba.setPixelRatio(ostrost); velikost(); scena.traverse(o => { if (o.name === 'srst') o.count = Math.ceil(o.count * 0.7); }); }
      for (const u of hra.udalosti) if (/^dup|placnuti/.test(u)) {
        otres = 1;
        if (u === 'placnuti') continue;
        obr.cast['chodidlo' + u[3]].getWorldPosition(pom);
        for (let i = 0; i < 12; i++) {
          const p = prach[dalsi++ % prach.length], u2 = (i / 12) * Math.PI * 2;
          p.vek = 0; p.maly = 1; p.smer.set(Math.cos(u2), 0.25, Math.sin(u2) * 1.6);
          p.t.position.set(pom.x + p.smer.x * 8, 1, pom.z + p.smer.z * 10);
        }
      }
      for (const p of prach) {
        p.vek += dt;
        p.t.visible = p.vek < 1.6;
        if (!p.t.visible) continue;
        p.t.position.addScaledVector(p.smer, 11 * Math.exp(-2.2 * p.vek) * dt);
        p.t.position.z -= RYCHLOST * (1 - obr.klid) * dt;
        p.t.scale.setScalar((7 + p.vek * 11) * p.maly);
        p.t.material.opacity = 0.5 * (1 - p.vek / 1.6);
      }
      krajina.strom.position.set(-125, 24, 170 + 420 * Math.max(0, 1 - hra.cas / LADENI.limit));

      // nástrahy
      for (const p of obr.plochy) if (p.obraz) {
        p.obraz.visible = !p.pryc;
        p.obraz.position.x = p.obraz.userData.x + (p.cas > 0 ? Math.sin(cas * 60) * 0.06 : 0);
      }
      ohni();
      if (hra.udalosti.includes('prulez')) rozsyp(h.poz, listi); // prostrčil se listím
      for (const { k, g, nohy: kn, ruce: kr } of kostrci) {
        if (g.visible && !k.zije && !vyhra) rozsyp(g.getWorldPosition(pom), kost);
        g.visible = k.zije;
        const s = Math.sin(cas * 9 + k.kde);
        g.position.copy(k.poz); g.position.y += Math.abs(s) * 0.22;
        g.rotation.y = k.smer * Math.PI / 2;
        if (k.kolo) g.scale.y = k.zije ? g.scale.y + (1 - g.scale.y) * (1 - Math.exp(-4 * dt)) : 0.05; // vyčarovaný vyroste z trávy
        kn.forEach((n, i) => { n.rotation.x = (i ? 1 : -1) * s * 0.7; });
        kr.forEach((n, i) => { n.rotation.z = (i ? 1 : -1) * (0.3 + s * 0.4); });
      }
      runy.forEach(({ r, t }, i) => { // krouží kolem Krkavčice: kolik jich zbývá, tolikrát se musí trefit
        if (t.visible && !r.zije) rozsyp(t.getWorldPosition(pom), fialova);
        t.visible = r.zije;
        t.rotation.y = cas * 1.6;
        const u = cas * 1.3 + i * 2.094;
        t.position.copy(boj.poz); t.position.x += Math.sin(u) * 3.6; t.position.z += Math.cos(u) * 3.6; t.position.y += 2.4 + Math.sin(cas * 2 + i) * 0.4;
      });
      carodejka(dt);
      for (const { k, t } of kameny) {
        if (t.visible && !k.zije && h.srazen > 0) rozsyp(t.getWorldPosition(pom), sut);
        t.visible = k.zije;
        t.position.copy(k.poz);
        t.rotation.x = cas * 5;
      }
      paraLatka.opacity += ((dech.fouka ? 0.34 : 0.05) - paraLatka.opacity) * (1 - Math.exp(-6 * dt));
      for (const p of para) {
        p.y = (p.y + dt * (dech.fouka ? 0.45 : 0.05)) % 1;
        // Vyjde z koutku tlamy a hned se stočí vzhůru, tam, kudy se letí.
        const ven = Math.min(1, p.y / 0.18);
        p.t.position.set(-6 - ven * (5.5 + p.x * 6), 3.5 + p.y * 23, -14 - p.z * 1.2);
        p.t.scale.setScalar(2.5 + p.y * 6);
      }
      sipkaLatka.opacity += ((dech.fouka ? 0.95 : 0.22) - sipkaLatka.opacity) * (1 - Math.exp(-6 * dt));
      sipkyFaze = (sipkyFaze + dt * (dech.fouka ? 1.6 : 0.25)) % 1;
      for (let i = 0; i < 5; i++) { sipky[i].position.set(-13.8, 4 + (i + sipkyFaze) * 4, -14.8); sipky[i].scale.setScalar(Math.min(1, (i + sipkyFaze) * 2, (5 - i - sipkyFaze) * 2)); }
      for (const u of ulomky) {
        u.vek += dt;
        u.t.visible = u.vek < 1.4;
        u.rych.y -= 22 * dt;
        u.t.position.addScaledVector(u.rych, dt);
        u.t.rotation.x += 9 * dt; u.t.rotation.z += 7 * dt;
      }
      const miri = !vyhra && (hra.ruka.stav === 'miri' || hra.ruka.stav === 'pada');
      terc.visible = miri;
      if (miri) {
        const { ruka: { zamek, sirka } } = LADENI, { kde: { pul, m }, x, z } = hra.ruka;
        const pevny = hra.ruka.stav === 'pada' || hra.ruka.cas >= zamek;
        const uzke = pul.z <= sirka;
        const [x1, x2, z1, z2] = [Math.max(-pul.x, x - sirka), Math.min(pul.x, x + sirka), uzke ? -pul.z : Math.max(-pul.z, z - sirka), uzke ? pul.z : Math.min(pul.z, z + sirka)];
        matice.makeTranslation((x1 + x2) / 2, pul.y + 0.06, (z1 + z2) / 2).premultiply(m).decompose(terc.position, terc.quaternion, terc.scale);
        terc.scale.set(x2 - x1, 1, z2 - z1);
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
      const v = Math.hypot(h.rych.x, h.rych.z), leze = h.stav === 'leze' || h.stav === 'vyhoup', visi = h.plachti || h.stav === 'duch', vytah = h.stav === 'vyhoup' ? h.vytah : 0;
      // Při lezení se ruce a nohy střídají podle uražené cesty: kdo na liáně jen visí, nemává.
      if (leze) { osa.copy(h.liana ? h.lok : h.poz); faze += lezlOd.lengthSq() ? Math.min(0.5, osa.distanceTo(lezlOd) * 2.6) : 0; lezlOd.copy(osa); } else { faze += dt * v * 1.7; lezlOd.set(0, 0, 0); }
      const kmit = Math.sin(faze) * (h.stav === 'zem' ? Math.min(1, v / 5) * 0.95 : leze ? 0.45 : 0.15);
      ruce.forEach((r, i) => {
        const s = i ? 1 : -1;
        r.rotation.set(leze ? -2.6 + s * kmit + vytah * 2.3 : // nahoře se o římsu opře a zvedne
          visi ? -3 : s * kmit, 0, visi ? s * 0.12 : h.stav === 'vzduch' ? s * 1.1 : s * 0.12);
      });
      const seka = h.sek > 0 ? 1 - h.sek / LADENI.sek : -1;
      const { naZadech, zbrojna } = postavy[vybrana];
      if (seka >= 0) ruce[zbrojna].rotation.set(...(zbrojna ? [-3 + 3.4 * seka, 0, 0.9 - 1.6 * seka] : [-1.5, 0, -1.7 + 3 * seka])); // Anabeth shora, Luke naplocho zprava doleva
      trup.rotation.y = seka >= 0 && !zbrojna ? 0.7 * seka - 0.35 : 0;
      mec.visible = !leze && !visi;
      if (naZadech) { naZadech.visible = !mec.visible; mec.rotation.x = seka >= 0 ? 0 : 1.15; } // dlouhý meč nese špičkou dozadu, dolů by se zapíchl do země
      trup.rotation.z = hlava.rotation.z = h.omracen > 0 ? Math.sin(cas * 22) * 0.3 : 0;
      nohy.forEach((n, i) => { n.rotation.x = (i ? -1 : 1) * kmit * (1 - vytah) - (i ? 1.5 : 0.3) * Math.sin(Math.PI * vytah) + (leze ? -0.35 : 0) + (h.stav === 'vzduch' && !visi ? -0.35 : 0); });
      trup.rotation.x = vytah > 0 ? 0.45 * Math.sin(Math.PI * vytah) : h.stav === 'zem' ? Math.min(0.18, v * 0.025) : 0;
      const natah = h.stav === 'vzduch' && !visi ? Math.max(-0.08, Math.min(0.14, h.rych.y * 0.014)) : 0;
      hrdina.scale.set(1 - natah / 2, 1 + natah, 1 - natah / 2);

      if (menu) nastup(dt);

      duchVelikost += ((visi ? 1 : 0) - duchVelikost) * (1 - Math.exp(-14 * dt));
      duch.visible = duchVelikost > 0.03;
      duch.scale.setScalar(duchVelikost * 1.15);
      duch.position.copy(h.poz); duch.position.y += 2.75 + Math.sin(cas * 5) * 0.06;
      duch.quaternion.copy(hrdina.quaternion);

      // Stín přímo pod hrdinou: bez něj se ve skoku nedá odhadnout, kam dopadne.
      paprsek.set(pom.copy(h.poz).setY(h.poz.y + 0.5), new THREE.Vector3(0, -1, 0));
      paprsek.far = 40;
      const pod = leze ? null : paprsek.intersectObjects(kvadry.filter(k => !k.userData.p.pryc), false)[0];
      kruh.visible = !!pod && !menu;
      if (pod) kruh.position.copy(pod.point).setY(pod.point.y + 0.04);

      // oko sleduje hrdinu
      obr.cast.hlava.worldToLocal(pom.copy(h.poz)).sub(zrak.g.position);
      pom.z = Math.max(pom.z, 2.7 * Math.hypot(pom.x, pom.y), 0.1); // jinak by se duhovka schovala pod víčko
      oko.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pom.normalize()), 1 - Math.exp(-4 * dt));

      const { stav: okoStav, cas: okoCas } = vyhra ? { stav: 'klid', cas: 0 } : hra.oko;
      const sviti = okoStav !== 'klid';
      zrak.duha.emissive.set(okoStav === 'diva' ? 0xff6a3a : 0xffd070);
      zrak.duha.emissiveIntensity += ((okoStav === 'diva' ? 2.6 : sviti ? 1.5 : 0.35) - zrak.duha.emissiveIntensity) * (1 - Math.exp(-8 * dt));
      zrak.iris.rotation.z -= dt * (okoStav === 'diva' ? 3 : 0.25); // spirála se roztočí, když hypnotizuje
      // Víčka: v klidu ospalá, při hledání se otevřou. Občas mrkne, ale nikdy, když se dívá.
      const mrk = !sviti && !vyhra && cas % 5.3 < 0.16;
      vicka += ((mrk ? 0.04 : vyhra ? film.vicka : hra.konec ? 0.42 : okoStav === 'diva' ? 1 : hra.mech === MECH.tlama ? (sviti ? 0.4 : 0.03) : sviti ? 0.85 : 0.62) - vicka) * (1 - Math.exp(-(mrk || film.vicka < 0.1 ? 40 : 9) * dt));
      zrak.horni.rotation.x = -1.25 * vicka + 0.12; zrak.dolni.rotation.x = 1.15 * vicka - 0.05;
      kuzel.visible = sviti && hra.oko.kde === 'paze'; // na zubech je hrdina hned pod okem
      if (sviti) {
        zar.getWorldPosition(kuzel.position);
        pom.copy(h.poz).setY(h.poz.y + 1);
        kuzel.lookAt(pom);
        const siroko = okoStav === 'diva' ? 4 : 1 + okoCas;
        const { dosah } = hra.oko;
        kuzel.scale.set(siroko * dosah, siroko * dosah, kuzel.position.distanceTo(pom) * dosah);
        kuzel.material.color.copy(barva.set(okoStav === 'diva' ? 0xff5a30 : 0xffd040));
        kuzel.material.opacity = okoStav === 'diva' ? 0.16 : 0.1;
        zar.color.copy(barva);
        zar.target.position.copy(pom);
        zar.angle = Math.min(1.1, Math.atan(10 / kuzel.position.distanceTo(pom)));
      }
      // Zhasíná se silou, ne přes `visible`: to by se pokaždé znovu překládaly shadery.
      const zmena = 1 - Math.exp(-10 * dt);
      const zblizka = sviti && hra.oko.kde === 'tvar'; // na žlutých zubech musí být stín vidět už při otevírání
      zar.intensity += ((okoStav === 'diva' ? 7 : zblizka ? 6.5 : sviti ? 4 : 0) - zar.intensity) * zmena;
      zar.shadow.autoUpdate = sviti;
      const den = film.den;
      const jas = zblizka ? 0.08 : sviti ? SVETLO.tma : 1;
      slunce.intensity += (SVETLO.mesic * jas * (1 + 0.1 * den) - slunce.intensity) * zmena;
      zapad.intensity += (SVETLO.zapad * jas * (1 + den) - zapad.intensity) * zmena;
      nebe.intensity += (SVETLO.nebe * (zblizka ? 0.3 : sviti ? 0.6 : 1 - 0.1 * den) - nebe.intensity) * zmena;
      if (vyhra) { scena.fog.color.lerpColors(noc, MLHA_RANO, den); scena.fog.near = 45 + 75 * den; scena.fog.far = 560 + 640 * den; nebe.color.lerpColors(zVecera.nebe, rano.nebe, den); nebe.groundColor.lerpColors(zVecera.zem, rano.zem, den); slunce.color.lerpColors(zVecera.slunce, rano.slunce, den); }
      // Kruh pod nohama říká totéž: zelený = schovaný, červený = oko tě vidí.
      kruh.material.color.set(!sviti ? 0x0b1018 : hra.oko.vidi ? 0xff3018 : 0x6dff6a);
      kruh.material.opacity = sviti ? 0.9 : 0.45;
      kruh.scale.setScalar(sviti ? 1.9 : 1);

      // kamera
      const mekce = 1 - Math.exp(-(h.stav === 'duch' ? 3 : 7) * dt);
      if (hra.prohra) {
        // Odměna nahoře: kamera odletí a ukáže celého obra.
        konecCas += dt;
        const k = Math.max(0, Math.min(1, konecCas / 6)), s = k * k * (3 - 2 * k), u = -1.15 + Math.max(0, konecCas) * 0.05;
        pom.set(Math.sin(u) * 205, 30, Math.cos(u) * 205);
        posun.lerp(pom, s * 0.05);
        cil.lerp(pom.set(0, 80, 0), s * 0.05);
      } else {
        hra.posunKamery(pom);
        // Těsně pod římsou by hrdinu zakryla, kamera se proto podívá zespodu.
        const pod = h.stav === 'leze' && h.liana.cil ? Math.max(0, Math.min(1, (h.lok.y - h.liana.pul.y + 8) / 2)) : h.stav === 'vyhoup' && !vytah ? 1 : 0;
        pom.y -= pod * (pom.y + 4);
        // V souboji musí být vidět oba: kamera poodstoupí a míří mezi ně, na úvod se podívá na ni.
        const bojuje = boj.stav !== 'ceka' && !boj.znovu;
        bojMira += ((bojuje ? 1 : 0) - bojMira) * (1 - Math.exp(-2 * dt)); uvodMira += ((boj.stav === 'uvod' ? 1 : 0) - uvodMira) * (1 - Math.exp(-3 * dt));
        pom.multiplyScalar(1 + bojMira * (Math.min(1, 0.6 + 0.02 * hrdinaTam.distanceTo(boj.poz)) - 1 - 0.1 * uvodMira + 0.45 * obr.ruka.mira)); // od pěsti dál, ať je vidět celá
        posun.lerp(pom, 1 - Math.exp(-(pod || h.stav === 'vyhoup' ? 3.2 : 1.8) * dt));
        pom.copy(h.poz).setY(h.poz.y + 2.4);
        if (bojMira > 0.01) {
          // Do hloubky smí uhnout jen málo, jinak by hrdina vypadl dole ze záběru. Do stran míří mezi oba.
          vitr.set(Math.max(-12, Math.min(2, (boj.poz.x - hrdinaTam.x) * 0.45)), 0, (boj.poz.z - hrdinaTam.z) * 0.45).applyMatrix3(smerTemene.setFromMatrix4(temeno.matrixWorld));
          pom.addScaledVector(vitr, bojMira).lerp(temeno.localToWorld(vitr.copy(boj.poz)).setY(vitr.y + 2), 0.88 * uvodMira);
        }
        cil.lerp(pom, mekce);
      }
      kamera.position.copy(cil).add(posun);
      svetylko.position.copy(posun).normalize().multiplyScalar(2.2).add(h.poz); svetylko.position.y += 1.6;
      svetylko.intensity += ((leze ? 5 : 0) - svetylko.intensity) * (1 - Math.exp(-5 * dt));
      svetylko.color.set(koule.visible ? (boj.koule.zpet ? 0x60ff70 : 0xa050ff) : 0xffe2b0);
      if (koule.visible) { koule.getWorldPosition(svetylko.position); svetylko.intensity = 40; } // stejné světlo poslouží i kouli
      otres *= Math.exp(-3.2 * dt);
      if (!klidne) kamera.position.y += Math.sin(cas * 38) * 0.13 * otres;
      pohledNa.copy(cil);
      if (rozhledCas < rozhledDoba) {
        rozhledCas += dt;
        const w = rozhledMira = Math.max(0, Math.min(rozhledDoba - rozhledCas > NAVRAT ? 1 : rozhledMira, rozhledCas / ODJEZD, (rozhledDoba - rozhledCas) / NAVRAT)), s = w * w * (3 - 2 * w);
        kamera.position.lerp(pom.copy(ZABER).applyAxisAngle(svisle, (rozhledCas / rozhledDoba - 0.5) * 0.5), s); // pomalu krouží kolem obra
        pohledNa.lerp(ZABER_CIL, s);
      }
      if (menu) { kamera.position.copy(pom.copy(posun).setY(0).normalize()).multiplyScalar(4.6).add(h.poz); kamera.position.y += 1.5; pohledNa.copy(h.poz); pohledNa.y += 1; }
      if (vyhra) { film.snimek(cas); ustaRam.visible = false; }
      if (vyhra && film.zaber) {
        kamera.position.copy(film.zaber.z); cil.copy(pohledNa.copy(film.zaber.na)); posun.subVectors(kamera.position, cil);
        kruh.visible = false; svetylko.intensity = 0;
        if (!klidne) kamera.position.y += Math.sin(cas * 38) * 0.6 * otres;
      }
      if (stin !== (vyhra ? film.stin : 46)) { stin = vyhra ? film.stin : 46; Object.assign(slunce.shadow.camera, { left: -stin, right: stin, top: stin, bottom: -stin, far: 200 + 4 * stin }).updateProjectionMatrix(); }
      if (divej) { const u = divej[2] ? h.poz : pom.set(0, 0, 0); kamera.position.set(...divej[0]).add(u); pohledNa.set(...divej[1]).add(u); }
      kamera.lookAt(pohledNa);

      // Slunce jde s kamerou kolem obra, aby hrdina nelezl ve stínu.
      pom.copy(posun).setY(0).normalize().multiplyScalar(66).applyAxisAngle(svisle, -0.45).setY(72);
      sluncePosun.lerp(pom, 1 - Math.exp(-0.8 * dt));
      slunce.target.position.copy(cil);
      if (vyhra && film.zaber) sluncePosun.copy(pom); // ve filmu se stříhá, slunce nesmí dojíždět
      slunce.position.copy(cil).addScaledVector(sluncePosun, Math.max(1, stin / 60));
      krajina.aktualizuj(cas, (obr.cas - obr.stani) * RYCHLOST, kamera, cil);
      skladba.render(dt);
    },
    /** Pevný záběr na focení: [odkud, kam, vůči hrdinovi], nebo null. */
    foto(z) { divej = z; },
    kresli, scena, kamera,
    /** Kamera skočí rovnou k hrdinovi (ladění). */
    znovu() { cil.copy(h.poz); hra.posunKamery(posun); konecCas = 0; },
  };
}
