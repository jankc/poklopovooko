// M1 — jeviště. Pohled z boku jako u plošinovky: kresby jsou velké,
// strom stojí uprostřed a hraje se po přímce doleva a doprava.
// Zatím se nic nehýbe; jde o to vidět, jestli to spolu vypadá dobře.
import * as THREE from 'three';
import { nactiKus, natocKeKamere } from './stage.js';
import { obloha, teren, les, kameny, svetla, OBZOR } from './world.js';


// Kde co stojí: [kus, x, y, z]
// x  = po přímce, po které se chodí (doleva záporné)
// y  = nad zemí (jen pro to, co se vznáší)
// z  = hloubka: 0 je herní dráha, záporné je pozadí
const SCENA = [
  // pozadí
  ['krkavcice', -3.2,  4.0, -7.0],   // vznáší se vzadu a posílá vlny
  ['nahrobek',  -4.8,  0,   -2.5],
  ['jelen',     -3.9,  2.4, -3.0],
  // herní dráha
  ['kostrc',    -3.6,  0,    0],
  ['luke',      -2.0,  0,    0.3],
  ['strom',      0.3, -0.12, -1.2],   // trochu zapuštěný, ať nestojí na špičce
  ['anabeth',    2.0,  0,    0.3],
  ['poklop',     3.7,  0,   -0.5],
  ['bazina',     4.8,  0,    0.8],
  // vznášející se drobnosti
  ['duch',      -1.0,  3.4,  0.8],
  ['jablko',    -0.3,  3.4, -1.0],
  ['jablko',     1.2,  3.0, -1.0],
  ['duse',       1.0,  1.0,  0.5],
  ['duse',      -2.9,  1.3,  0.4],
];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;   // SoftPCF ve verzi 187 už není
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(OBZOR);
// Kamera stojí 7,6 od dráhy, takže mlha musí začít až za ní —
// jinak ztmavne celá scéna (stalo se). Barva mlhy je barva obzoru,
// aby vzdálený les splynul s oblohou.
scene.fog = new THREE.Fog(OBZOR, 20, 80);

// Záběr kamery se počítá z toho, jak velký má být hrdina na obrazovce,
// ne naopak. Jinak by stačilo hrábnout do fov a postavy by se potichu zmenšily.
const VYSKA_HRDINY = 1.8;            // metry, shodné s tabulkou v stage.js
const PODIL_HRDINY = 0.25;           // podíl výšky obrazovky; zhruba čtvrtina
// Kamera je blízko a záběr široký. Při stejné velikosti hrdiny to dává
// mnohem silnější perspektivu než vzdálená kamera s úzkým záběrem:
// pozadí se propadá do dálky a scéna má hloubku, ne jen vrstvy.
const VZDALENOST = 7.6;              // kamera od herní dráhy

const viditelnaVyska = VYSKA_HRDINY / PODIL_HRDINY;
const fov = 2 * Math.atan(viditelnaVyska / 2 / VZDALENOST) * 180 / Math.PI;

const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
camera.position.set(0, 3.4, VZDALENOST);
camera.lookAt(0.3, 2.0, 0);         // sklon dolů, ať je vidět země a bažina na ní

scene.add(obloha(), teren(), les(), kameny(), svetla());

const kusy = [];
for (const [jmeno, x, y = 0, z = 0] of SCENA) {
  const mesh = await nactiKus(jmeno);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  kusy.push(mesh);
}

const nacitani = document.getElementById('nacitani');
nacitani.classList.add('pryc');
nacitani.addEventListener('transitionend', () => nacitani.remove(), { once: true });

function velikost() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', velikost);
velikost();

renderer.setAnimationLoop(() => {
  for (const m of kusy) natocKeKamere(m, camera);
  renderer.render(scene, camera);
});

// aby šlo ve vývoji sáhnout na scénu z konzole
Object.assign(globalThis, { scene, camera, kusy });
