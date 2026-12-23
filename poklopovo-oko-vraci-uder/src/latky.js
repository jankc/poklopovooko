// Materiály: vzory (sláma, mech, kámen, kůra) se vykreslí při načtení, nic se nestahuje.
import * as THREE from '../vendor/three.module.js';

const nahoda = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
/** Z výškové kresby udělá texturu: r, g = sklon, b = výška. Kresba se na okrajích opakuje. */
function vzor(kresli, sila, N = 512) {
  const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#777'; g.fillRect(0, 0, N, N);
  const dokola = f => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { g.setTransform(1, 0, 0, 1, x, y); f(); } };
  kresli(g, dokola, N);
  const v = g.getImageData(0, 0, N, N), d = v.data, h = Float32Array.from({ length: N * N }, (_, i) => d[i * 4]);
  const V = (x, y) => h[(x & N - 1) + (y & N - 1) * N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (x + y * N) * 4;
    d[i] = 128 + (V(x - 1, y) - V(x + 1, y)) * sila;
    d[i + 1] = 128 + (V(x, y + 1) - V(x, y - 1)) * sila;
    d[i + 2] = V(x, y);
  }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N);
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
const seda = (a, b) => { const s = a + nahoda() * (b - a) | 0; return `rgb(${s},${s},${s})`; };
const prameny = (pocet, delka, sirka, vlna) => (g, dokola, N) => {
  for (let i = 0; i < pocet; i++) {
    const x = nahoda() * N, y = nahoda() * N, l = delka * (0.5 + nahoda()), k = (nahoda() - 0.5) * vlna, k2 = (nahoda() - 0.5) * vlna;
    g.strokeStyle = seda(20 + 90 * i / pocet, 90 + 165 * i / pocet); g.lineWidth = sirka * (0.4 + nahoda()); g.lineCap = 'round';
    dokola(() => { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + k, y + l * 0.3, x + k2, y + l * 0.7, x + k + k2, y + l); g.stroke(); });
  }
};
const puntiky = (pocet, r1, r2, tma, svit) => (g, dokola, N) => {
  for (let i = 0; i < pocet; i++) {
    const x = nahoda() * N, y = nahoda() * N, r = r1 + nahoda() * (r2 - r1), v = tma + (svit - tma) * nahoda();
    const p = g.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, `rgba(${v | 0},${v | 0},${v | 0},.9)`); p.addColorStop(1, `rgba(${v * 0.5 | 0},${v * 0.5 | 0},${v * 0.5 | 0},0)`);
    g.fillStyle = p;
    dokola(() => g.fillRect(x - r, y - r, 2 * r, 2 * r));
  }
};
const skala = (g, dokola, N) => {
  puntiky(260, 20, 80, 60, 230)(g, dokola, N);
  for (let i = 0; i < 46; i++) { // praskliny
    let x = nahoda() * N, y = nahoda() * N, u = nahoda() * 6.28;
    const body = [[x, y]];
    for (let k = 0; k < 9; k++) { u += (nahoda() - 0.5) * 1.3; body.push([x += Math.cos(u) * 15, y += Math.sin(u) * 15]); }
    g.strokeStyle = 'rgba(15,15,15,.8)'; g.lineWidth = 0.8 + nahoda() * 2.2;
    dokola(() => { g.beginPath(); body.forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); });
  }
  puntiky(1500, 1, 4, 40, 220)(g, dokola, N);
};
export const VZORY = {
  srst: vzor(prameny(4200, 150, 5, 46), 1.1), mech: vzor(puntiky(5200, 3, 11, 50, 255), 1.3),
  kamen: vzor(skala, 0.9), kura: vzor(prameny(1500, 190, 9, 26), 0.8),
};

/**
 * Materiál pro vymodelované tvary: barva z bodů sítě, vzor ze tří stran podle místní polohy
 * (takže při chůzi neplave), mech podle čtvrté složky barvy a měsíční okraj.
 */
export function latka(vzor, { meritko = 0.16, sila = 1, okraj = 0.35, uhybej = false, ...extra } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.6, ...extra });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { vzorA: { value: VZORY[vzor] }, vzorB: { value: VZORY.mech }, miraVzoru: { value: new THREE.Vector3(meritko, sila, okraj) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 mistoV; varying vec3 smerV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nmistoV = position; smerV = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 mistoV; varying vec3 smerV;
      uniform sampler2D vzorA, vzorB; uniform vec3 miraVzoru; uniform mat3 normalMatrix;
      vec4 zeTriStran(sampler2D t, vec3 p, vec3 w) { // xyz = sklon, w = výška
        vec3 a = texture2D(t, p.zy).xyz, b = texture2D(t, p.xz).xyz, c = texture2D(t, p.xy).xyz;
        a.xy = a.xy * 2. - 1.; b.xy = b.xy * 2. - 1.; c.xy = c.xy * 2. - 1.;
        return vec4(w.x * vec3(0., a.y, a.x) + w.y * vec3(b.x, 0., b.y) + w.z * vec3(c.x, c.y, 0.), dot(w, vec3(a.z, b.z, c.z)));
      }`)
      .replace('#include <color_fragment>', `
      vec3 vahy = pow(abs(normalize(smerV)), vec3(4.)); vahy /= vahy.x + vahy.y + vahy.z;
      vec4 povrch = mix(zeTriStran(vzorA, mistoV * miraVzoru.x, vahy), zeTriStran(vzorB, mistoV * .22, vahy), vColor.a);
      diffuseColor.rgb *= vColor.rgb * mix(.35, 1.75, povrch.w);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normalMatrix * normalize(normalize(smerV) + povrch.xyz * miraVzoru.y));')
      .replace('#include <opaque_fragment>', `
      float hrana = pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
      outgoingLight += miraVzoru.z * hrana * vec3(.32, .42, .75) * (.3 + povrch.w);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'poklop';
  return uhybej ? pruhledZblizka(m) : m;
}

/** Co je blíž ke kameře než hrdina, to se zrnitě ztratí: bušící paže pak nezakryje výhled. */
export function pruhledZblizka(m) {
  const puvodni = m.onBeforeCompile, klic = m.customProgramCacheKey();
  m.onBeforeCompile = (s, k) => {
    puvodni.call(m, s, k);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (smoothstep(16., 24., length(vViewPosition)) < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) + .001) discard;`);
  };
  m.customProgramCacheKey = () => klic + 'zblizka';
  return m;
}

/** Rozkvět na konci hry, společný všem materiálům: odkud a jak daleko doběhla vlna po zemi, kam až obrostl obr a jak září strom. */
export const KVET = { kvetStred: { value: new THREE.Vector3() }, kvetR: { value: -99 }, kvetY: { value: -99 }, kvetS: { value: 0 } };
const KVETE = {
  zem: `float kvetD = distance(kvetP.xz, kvetStred.xz); kvetK = smoothstep(0., 30., kvetR - kvetD); kvetG = exp(-pow((kvetR - kvetD - 5.) / 7., 2.));
    vec2 c = kvetP.xz * .5, id = floor(c); float r = kvetH(id); vec2 o = fract(c) - .5 - .5 * vec2(kvetH(id + 7.) - .5, kvetH(id + 3.) - .5);
    float d = length(o) / (.72 + .28 * cos(5. * atan(o.y, o.x + 1e-4) + r * 9.)), louka = .5 + .25 * sin(kvetP.x * .06 + 2. * sin(kvetP.z * .043)) + .25 * sin(kvetP.z * .09 + kvetP.x * .03);
    vec3 trava = mix(vec3(.05, .20, .05), vec3(.20, .36, .06), louka) * (.6 + 2. * dot(diffuseColor.rgb, vec3(.33)));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(trava, mix(vec3(.9, .55, .1), kvetB(r) * .85, smoothstep(.05, .09, length(o))), step(.5, r) * smoothstep(.32, .24, d)), kvetK);`,
  strom: `float kvetD = distance(kvetP.xz, kvetStred.xz); kvetK = smoothstep(4., 30., kvetR - kvetD); kvetG = .6 * exp(-pow((kvetR - kvetD - 5.) / 7., 2.));
    vec3 jarni = kvetN < .3 ? vec3(.95, .38, .52) : kvetN < .42 ? vec3(.98, .84, .80) : kvetN < .52 ? vec3(.95, .62, .16) : mix(vec3(.16, .42, .12), vec3(.38, .58, .16), kvetN);
    diffuseColor.rgb = mix(diffuseColor.rgb, jarni * (.12 + 3.2 * dot(diffuseColor.rgb, vec3(.33))), kvetK);`,
  obr: `kvetK = smoothstep(0., 12., kvetY - kvetP.y + 5. * sin(kvetP.x * .31 + 1.) * sin(kvetP.z * .37 + kvetP.y * .2)); kvetG = .7 * exp(-pow((kvetY - kvetP.y - 4.) / 5., 2.));
    kvetK *= 1. - .85 * smoothstep(.03, .09, diffuseColor.r - diffuseColor.g); // rty zůstanou fialové
    float skvrna = .5 + .5 * sin(kvetP.y * .33 + 2. * sin(kvetP.x * .21) + kvetP.z * .15) * sin(kvetP.x * .27 + kvetP.z * .31 + 1.);
    vec3 porost = mix(vec3(.05, .20, .05), vec3(.26, .40, .07), skvrna);
    diffuseColor.rgb = mix(diffuseColor.rgb, porost * (.1 + 4.6 * dot(diffuseColor.rgb, vec3(.33))), (.3 + .45 * skvrna) * kvetK);`,
  zivota: `float v = kvetP.y - kvetStred.y, list = step(vColor.r, vColor.g * .7) * step(24., v); kvetK = kvetS; float jas = .3 + .9 * dot(diffuseColor.rgb, vec3(.33));
    float skvrna = sin(kvetP.x * .31 + 2. * sin(kvetP.y * .23)) * sin(kvetP.y * .37 + 2. * sin(kvetP.z * .29)) + .5 * sin(kvetP.x * .9 + kvetP.z * .7) * sin(kvetP.y * 1.1);
    vec3 b = v < 14. ? vec3(.20, .40, .10) * jas : list > .5 ? mix(vec3(.85, .16, .34), vec3(1., .52, .56), smoothstep(-.5, .6, skvrna)) * (.25 + 1.5 * dot(diffuseColor.rgb, vec3(.33))) : diffuseColor.rgb * 1.15;
    diffuseColor.rgb = mix(diffuseColor.rgb, b, kvetK);`,
  kvet: '',
};
/** Přidá materiálu rozkvět druhu `druh`. Květy (kvet) z povrchu vyrostou, ostatní se přebarví. */
export function rozkvete(m, druh) {
  const puvodni = m.onBeforeCompile, klic = m.customProgramCacheKey();
  m.onBeforeCompile = (s, k) => {
    puvodni.call(m, s, k);
    Object.assign(s.uniforms, KVET);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 kvetP; varying float kvetN; uniform float kvetY;')
      .replace('#include <project_vertex>', `vec4 kvetO = vec4(0., 0., 0., 1.);
      #ifdef USE_INSTANCING
        kvetO = instanceMatrix * kvetO;
      #endif
      kvetN = fract(sin(dot(kvetO.xz, vec2(12.99, 78.23))) * 43758.55);
      ${druh === 'kvet' ? 'transformed *= smoothstep(0., 9., kvetY - (modelMatrix * kvetO).y - 6. * kvetN);' : ''}
      kvetO = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        kvetO = instanceMatrix * kvetO;
      #endif
      kvetP = (modelMatrix * kvetO).xyz;
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 kvetP; varying float kvetN; uniform vec3 kvetStred; uniform float kvetR, kvetY, kvetS;
      float kvetH(vec2 p) { return fract(sin(dot(mod(p, 97.), vec2(12.99, 78.23))) * 43758.55); }
      vec3 kvetB(float r) { return r < .62 ? vec3(1., .85, .82) : r < .76 ? vec3(1., .42, .58) : r < .9 ? vec3(1., .74, .18) : vec3(.62, .45, 1.); }`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>\nfloat kvetK = 0., kvetG = 0.; { ${KVETE[druh]} }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += kvetG * vec3(.75, 1.25, .55);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => klic + 'kvet' + druh;
  return m;
}
