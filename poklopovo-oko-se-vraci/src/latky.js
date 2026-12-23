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
