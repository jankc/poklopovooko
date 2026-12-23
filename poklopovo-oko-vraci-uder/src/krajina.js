// Krajina kolem obra: pohádkový soumrak, les, mlha a svítící strom života na obzoru.
import * as THREE from '../vendor/three.module.js';
import { sit, sum, spoj, kuzel, plynule, mix, mez } from './telo.js';
import { nahoda, slej, obarvi } from './kulisy.js';
import { model } from './postavy.js';
import { rozkvete } from './latky.js';

const DLAZDICE = 400, { sin, cos, PI, hypot, floor, abs } = Math;
export const MLHA = 0x474f8c;
const STROM = new THREE.Vector3(-125, 0, 380).normalize(); // u stromu života svítá
export const kStromu = STROM;

/** Barva oblohy ve směru `smer`: nahoře noc, u obzoru mlha, u stromu života teplá záře. */
const OBLOHA = `
  uniform float den; // 0 = noc, 1 = svítání po rozkvětu
  vec3 obloha(vec3 s) {
    float v = s.y, k = pow(max(dot(normalize(vec3(s.x, 0., s.z)), vec3(${STROM.x.toFixed(3)}, 0., ${STROM.z.toFixed(3)})), 0.), 2.5);
    vec3 b = mix(vec3(.063, .078, .262), vec3(.014, .019, .092), smoothstep(.02, .75, v));
    b = mix(b, vec3(.24, .13, .36), exp(-max(v, 0.) * 5.) * .4);
    b += k * (vec3(1., .42, .22) * exp(-abs(v - .02) * 8.) * .6 + vec3(.55, .16, .38) * exp(-max(v, 0.) * 3.2) * .4);
    vec3 rano = mix(vec3(.92, .40, .24), vec3(.40, .17, .42), smoothstep(-.02, .26, v)); rano = mix(rano, vec3(.05, .09, .34), smoothstep(.18, .7, v));
    return mix(b, rano + k * vec3(.5, .28, .08) * exp(-abs(v) * 5.), den);
  }`;

function kopule() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { cas: { value: 0 }, den: { value: 0 } },
    vertexShader: 'varying vec3 s; void main() { s = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 s; uniform float cas; ${OBLOHA}
      float h(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      float n(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 d = normalize(s), b = obloha(d);
        vec3 m = normalize(vec3(.62, .42, -.66)); float u = distance(d, m);            // měsíc s krátery
        float kotouc = smoothstep(.103, .099, u), krater = .72 + .28 * n(d * 38.) - .22 * smoothstep(.55, .7, n(d * 21. + 4.));
        vec3 c = floor(d * 150.); float jas = h(c), t = length(fract(d * 150.) - .5);     // hvězdy
        b += step(.9965, jas) * smoothstep(.42, .0, t) * (1.2 + sin(cas * 2. + jas * 9000.)) * smoothstep(.05, .35, d.y) * (1. - kotouc) * (1. - den);
        vec3 q = d / (abs(d.y) + .22); float o = n(vec3(q.xz * 1.6 + cas * .012, 1.)) * .55 + n(vec3(q.xz * 4. + cas * .02, 5.)) * .3 + n(vec3(q.xz * 9., 2.)) * .15;
        float mrak = smoothstep(.5, .78, o) * smoothstep(.0, .18, d.y) * (1. - kotouc * .5);
        kotouc *= 1. - den * .75; b += (1. - den) * vec3(.5, .56, .85) * (.05 / (u * u * 7. + .12)) * .5;
        b = mix(b, vec3(1.5, 1.42, 1.2) * krater, kotouc);
        b = mix(b, obloha(vec3(d.x, .1, d.z)) * 1.25 + vec3(.03, .04, .09) + vec3(.4, .42, .6) * exp(-u * 3.) * .35, mrak * .5);
        gl_FragColor = vec4(b, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const t = new THREE.Mesh(new THREE.SphereGeometry(1450, 48, 32), mat);
  t.frustumCulled = false; t.renderOrder = -1;
  return t;
}

/** Výška země: kolem cesty rovina, dál kopce; po délce dlaždice navazuje. */
function vyskaZeme(x, z) {
  const f = z / DLAZDICE * 2 * PI, k = plynule(26, 190, abs(x));
  return k * (9 + 8 * sin(f * 2 + x * 0.02) + 6 * sin(f * 3 - x * 0.035 + 1) + 14 * plynule(150, 340, abs(x)) * (1.2 + sin(f + x * 0.01)));
}

export function postavKrajinu(scena) {
  const nebe = kopule();
  scena.add(nebe);

  // --- dlaždice s lesem ---
  const zem = new THREE.PlaneGeometry(900, DLAZDICE, 90, 40).rotateX(-PI / 2), P = zem.attributes.position, barvy = new Float32Array(P.count * 3), b = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), f = z / DLAZDICE * 2 * PI;
    P.setY(i, vyskaZeme(x, z) - 0.05);
    const s = 0.5 + 0.25 * sin(x * 0.11 + 2 * sin(f * 4)) + 0.25 * sin(f * 7 + x * 0.06);
    b.set(0x2c4a48).lerp(new THREE.Color(0x587a52), s).lerp(new THREE.Color(0x6d5a5a), plynule(26, 12, abs(x + 4 * sin(f * 2))) * 0.8);
    b.toArray(barvy, i * 3);
  }
  zem.setAttribute('color', new THREE.BufferAttribute(barvy, 3));
  zem.computeVertexNormals();
  const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const latka = lambert(), latkaZeme = rozkvete(lambert(), 'zem'), latkaStromu = rozkvete(lambert(), 'strom');
  const patra = (n, r, v, barva, svetla) => slej(Array.from({ length: n }, (_, i) => {
    const t = i / n;
    const kuz = new THREE.ConeGeometry(r * (1 - t * 0.72), v * 0.5, 14, 1, true), K = kuz.attributes.position;
    for (let j = 15; j < K.count; j++) { const vetev = (j - 15) % 2 ? 1.12 : 0.66; K.setXYZ(j, K.getX(j) * vetev, K.getY(j) - (vetev - 0.66) * v * 0.12, K.getZ(j) * vetev); }
    kuz.computeVertexNormals();
    return obarvi(kuz.rotateY(i * 0.7).translate(0, v * (0.36 + t * 0.62), 0), new THREE.Color(barva).lerp(new THREE.Color(svetla), t));
  }).concat(obarvi(new THREE.CylinderGeometry(0.3, 0.5, v * 0.3, 5).translate(0, v * 0.12, 0), 0x3a2a30)));
  const listnaty = () => {
    const koule = [[0, 6.4, 0, 2.5], [1.6, 5.2, 0.6, 1.8], [-1.6, 5.4, -0.4, 1.9], [0.2, 5, -1.6, 1.7]].map(([x, y, z, r], i) => [x, y, z, r]);
    const koruna = sit((x, y, z) => Math.min(...koule.map(([a, b, c, r]) => hypot(x - a, y - b, z - c) - r)) + 0.9 * sum(x * 1.3, y * 1.3, z * 1.3), [[-4, 2.5, -4], [4, 9.5, 4]], 0.85, (x, y, z, nx, ny, nz, s) => { const j = (0.3 + 0.7 * s) * (0.75 + 0.35 * ny); return [0.1 * j, 0.27 * j, 0.17 * j, 0]; });
    return slej([koruna, obarvi(new THREE.CylinderGeometry(0.28, 0.6, 5, 6).translate(0, 2.4, 0), 0x3a2a30)]);
  };
  const DRUHY = [ // [tvar, počet, od cesty, šířka pásu, velikost od, rozptyl]
    [patra(4, 2.9, 12, 0x1d3d44, 0x4f8a72), 620, 30, 250, 0.7, 1.1], [patra(3, 2.3, 8, 0x28505a, 0x6aa88a), 420, 27, 220, 0.6, 0.8], [listnaty(), 260, 28, 200, 0.8, 0.8],
    [model('nahrobek'), 80, 21, 45, 0.8, 0.6], [model('keltsky'), 45, 22, 45, 0.8, 0.6], [model('zlomeny'), 55, 21, 45, 0.8, 0.6], [model('vez'), 5, 70, 150, 1.1, 0.7], [model('brana'), 3, 48, 40, 1, 0.5],
    [obarvi(new THREE.IcosahedronGeometry(1, 0).scale(1.3, 0.8, 1), 0x6a6888), 260, 20, 150, 0.5, 1.8],
  ];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const vzory = DRUHY.map(([geo, pocet, od, sirka, vel, rozptyl], druh) => {
    const s = new THREE.InstancedMesh(geo, druh < 3 ? latkaStromu : latka, pocet);
    s.name = 'krajina';
    for (let i = 0; i < pocet; i++) {
      const x = (nahoda() < 0.5 ? -1 : 1) * (od + nahoda() ** 1.3 * sirka), z = (nahoda() - 0.5) * DLAZDICE, v = vel + nahoda() * rozptyl;
      m.compose(new THREE.Vector3(x, vyskaZeme(x, z) - 0.3, z), q.setFromEuler(e.set((nahoda() - 0.5) * 0.12, nahoda() * 6.3, (nahoda() - 0.5) * 0.12)), new THREE.Vector3(v, v * (0.85 + nahoda() * 0.4), v));
      s.setMatrixAt(i, m);
      s.setColorAt(i, b.setHSL(0.45 + nahoda() * 0.12, 0.25, 0.72 + nahoda() * 0.28));
    }
    return s;
  });
  // Tři dlaždice za sebou: les tak vždycky sahá aspoň 400 m před obra i za něj, tedy až za mlhu.
  const pasy = [0, 1, 2].map(() => {
    const pas = new THREE.Group();
    for (const s of vzory) {
      const kopie = new THREE.InstancedMesh(s.geometry, s.material, s.count);
      kopie.instanceMatrix = s.instanceMatrix; kopie.instanceColor = s.instanceColor;
      kopie.frustumCulled = false;
      pas.add(kopie);
    }
    const z = new THREE.Mesh(zem, latkaZeme);
    z.receiveShadow = true;
    pas.add(z);
    scena.add(pas);
    return pas;
  });

  // --- strom života: silný kmen, laločnatá koruna, tyrkysové stuhy a padající listí ---
  const strom = new THREE.Group(), KMEN = [0.33, 0.13, 0.09], ZLATO = [0.7, 0.34, 0.14], LIST = [0.01, 0.16, 0.17], LISTS = [0.16, 0.85, 0.55];
  const chuchvalce = [[0, 58, 0, 13], [-12, 52, 2, 11], [12, 53, -1, 11], [-19, 42, 0, 9], [19, 43, 1, 9.5], [-8, 42, 8, 10], [8, 41, 8, 10], [0, 44, -8, 12], [-6, 67, 0, 7.5], [7, 66, 1, 7]];
  const dStrom = (x, y, z) => {
    const u = Math.atan2(z, x), r = hypot(x, z);
    let kmen = r - (4.2 + 7 * Math.exp(-y / 4.5) * (0.55 + 0.45 * sin(u * 5 + 1)) + 0.5 * sin(u * 9 + y * 0.35));
    kmen = Math.max(kmen, y - 44);
    for (const [bx, by, bz, r1] of [[-17, 40, 0, 2], [17, 41, 1, 2.1], [14, 26, 3, 1.2], [-13, 24, 2, 1.1]]) kmen = spoj(kmen, kuzel(x, y, z, 0, by - 16, 0, bx, by, bz, r1, r1 * 0.45), 2);
    let koruna = 99;
    for (const [cx, cy, cz, cr] of chuchvalce) koruna = Math.min(koruna, hypot(x - cx, (y - cy) * 1.15, z - cz) - cr);
    kmen = spoj(kmen, hypot(x / 36, (y + 10) / 11, z / 32) * 11 - 11, 3); // pahorek, na kterém stojí
    return Math.min(kmen, koruna + 1.8 * sum(x * 0.45, y * 0.45, z * 0.45));
  };
  const geoStrom = sit(dStrom, [[-39, -14, -35], [39, 78, 35]], 0.9, (x, y, z, nx, ny, nz, stin) => {
    const list = y > 31 && chuchvalce.some(([a, c, d, r]) => hypot(x - a, (y - c) * 1.15, z - d) < r + 0.3), s = 0.35 + 0.65 * stin, k = sum(x * 0.6, y * 0.6, z * 0.6), svit = mez(0.45 + 0.4 * ny + 0.4 * k);
    const c = list ? LIST.map((v, i) => mix(v, LISTS[i], svit * svit)) : KMEN.map((v, i) => mix(v, ZLATO[i], plynule(0.45, 0.85, sum(x * 0.8, y * 0.12, z * 0.8)) * 0.8));
    const zem = plynule(4.5, 1.5, y) * plynule(7, 13, hypot(x, z)), dal = plynule(12, 34, hypot(x, z)); // kraj pahorku splyne s mlhou
    return [mix(c[0] * s, mix(0.1, 0.066, dal), zem), mix(c[1] * s, mix(0.42, 0.08, dal), zem), mix(c[2] * s, mix(0.3, 0.26, dal), zem), 0];
  });
  strom.add(new THREE.Mesh(geoStrom, rozkvete(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 'zivota')));
  const stuhy = [0, 1].map(i => {
    const body = Array.from({ length: 40 }, (_, k) => { const t = k / 39, u = t * 7 + i * PI, r = 13 + 16 * sin(t * PI); return new THREE.Vector3(cos(u) * r, 4 + t * 76, sin(u) * r); });
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(body), 160, 0.55, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.95, 0.85), fog: false, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    strom.add(t);
    return t;
  });
  const kotouc = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = kotouc.getContext('2d'), pr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  pr.addColorStop(0, 'rgba(255,255,255,1)'); pr.addColorStop(0.35, 'rgba(255,255,255,.35)'); pr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = pr; g.fillRect(0, 0, 128, 128);
  const zare = new THREE.CanvasTexture(kotouc);
  const svit = new THREE.Sprite(new THREE.SpriteMaterial({ map: zare, color: 0x6fd8b8, fog: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  svit.scale.setScalar(190); svit.position.set(0, 46, -26);
  strom.add(svit);
  const body = (n, velikost, poloha, barvaBodu, extra) => {
    const geo = new THREE.BufferGeometry(), a = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { poloha(i, b).toArray(a, i * 3); b.set(barvaBodu(i)).toArray(c, i * 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const t = new THREE.Points(geo, new THREE.PointsMaterial({ size: velikost, map: zare, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra }));
    t.frustumCulled = false;
    return t;
  };
  const listi = body(170, 5.5, () => { const u = nahoda() * 6.3, r = 14 + nahoda() * 34; return new THREE.Vector3(cos(u) * r, nahoda() * 78, sin(u) * r); }, i => [0xff5a4a, 0xffd84a, 0x4affd8][i % 3], { fog: false });
  strom.add(listi);
  strom.scale.setScalar(2.6);
  scena.add(strom);

  // --- světlušky a pyl kolem hrdiny ---
  const K = 60, svetlusky = body(150, 0.42, () => new THREE.Vector3((nahoda() - 0.5) * K, (nahoda() - 0.5) * K, (nahoda() - 0.5) * K), i => i % 3 ? 0xffe08a : 0x7affd8, { opacity: 0.9 });
  const lc = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), lg = lc.getContext('2d'), listek = new THREE.CanvasTexture(lc);
  lg.fillStyle = '#fff'; lg.beginPath(); lg.ellipse(16, 16, 15, 8, 0.7, 0, 7); lg.fill();
  const OKVET = 110, platky = body(520, 0.7, () => new THREE.Vector3((nahoda() - 0.5) * OKVET, (nahoda() - 0.5) * OKVET, (nahoda() - 0.5) * OKVET), i => [0xff8fae, 0xffd9d0, 0xffc04a][i % 3], { opacity: 0, blending: THREE.NormalBlending, map: listek }); // po rozkvětu nese vítr okvětní lístky
  const startP = platky.geometry.attributes.position.array.slice();
  scena.add(platky);
  const start = svetlusky.geometry.attributes.position.array.slice();
  scena.add(svetlusky);

  return {
    strom, zare, platky,
    den: k => { nebe.material.uniforms.den.value = k; platky.material.opacity = 0.9 * k; },
    /** Výška země ve světě, když obr ušel `chuze`. */
    vyska: (x, z, chuze) => vyskaZeme(x, z + chuze + DLAZDICE / 2),
    aktualizuj(cas, chuze, kamera, stred) {
      nebe.position.copy(kamera.position);
      nebe.material.uniforms.cas.value = cas;
      const z = -(chuze % DLAZDICE) - DLAZDICE / 2;
      pasy.forEach((pas, i) => { pas.position.z = z + i * DLAZDICE; });
      stuhy.forEach((t, i) => { t.rotation.y = cas * (i ? -0.12 : 0.15); });
      listi.rotation.y = cas * 0.05;
      svit.material.opacity = 0.2 + 0.04 * sin(cas * 1.3);
      const a = svetlusky.geometry.attributes.position, zbytek = (x, s) => s + ((x - s) % K + K * 1.5) % K - K / 2;
      for (let i = 0; i < a.count; i++) {
        const o = i * 3;
        a.setXYZ(i, zbytek(start[o] + sin(cas * 0.6 + i) * 2, stred.x), zbytek(start[o + 1] + cas * 0.5 + sin(cas + i * 2) * 0.8, stred.y), zbytek(start[o + 2] - cas * 1.5, stred.z));
      }
      a.needsUpdate = true;
      if (platky.material.opacity > 0) {
        const p = platky.geometry.attributes.position, zb = (x, s) => s + ((x - s) % OKVET + OKVET * 1.5) % OKVET - OKVET / 2;
        for (let i = 0; i < p.count; i++) { const o = i * 3; p.setXYZ(i, zb(startP[o] + cas * 3 + sin(cas * 0.9 + i) * 2, stred.x), zb(startP[o + 1] - cas * 1.8 + sin(cas * 1.4 + i * 2), stred.y), zb(startP[o + 2] + sin(cas * 0.7 + i) * 3, stred.z)); }
        p.needsUpdate = true;
      }
    },
  };
}
