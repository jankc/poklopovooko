// M1 — jeviště. Scéna, kamera, země, obloha a všechny výstřižky na svých místech.
// Zatím se nic nehýbe; jde o to vidět, jestli to spolu vypadá dobře.
import * as THREE from 'three';
import { KUSY, nactiKus, natocKeKamere } from './stage.js';

const NOC = 0x0d131c;        // obloha
const ARENA = 15;            // poloměr hřiště

// kde co stojí: [kus, x, z, y]  (y jen pro to, co se vznáší)
const SCENA = [
  ['strom',      0,    0],
  ['luke',      -3.2,  6.5],
  ['anabeth',    3.2,  6.5],
  ['kostrc',    -8.5,  1.5],
  ['poklop',     8.0, -4.0],
  ['krkavcice', -7.5, -7.5],
  ['duch',       9.5,  2.5, 1.4],
  ['jelen',     -7.0, -9.5, 2.2],
  ['nahrobek', -10.5, -3.0],
  ['bazina',    11.0,  2.5],
  ['jablko',    -1.3,  0.9, 6.2],
  ['jablko',     1.6,  0.7, 5.4],
  ['duse',       3.0,  3.0, 1.9],
  ['duse',      -4.2,  1.0, 2.4],
];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(NOC);
// Mlha až daleko za arénou — kamera je od středu ~24, takže bližší mlha
// by ztmavila celou scénu. Ztrácí se jen vzdálený okraj země.
scene.fog = new THREE.Fog(NOC, 42, 85);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(0, 11.5, 21);
camera.lookAt(0, 3.2, 0);

scene.add(zeme());

const kusy = [];
for (const [jmeno, x, z, y = 0] of SCENA) {
  const mesh = await nactiKus(jmeno);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  kusy.push(mesh);
}

const nacitani = document.getElementById('nacitani');
nacitani.classList.add('pryc');
nacitani.addEventListener('transitionend', () => nacitani.remove(), { once: true });

/** Země: tmavá deska se světlejším místem uprostřed, ať strom nestojí v prázdnu. */
function zeme() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  r.addColorStop(0, '#27344a');
  r.addColorStop(0.55, '#1a2332');
  r.addColorStop(1, '#101722');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA * 2.6, 64),
    new THREE.MeshBasicMaterial({ map: tex }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.01;          // kousek pod kusy, ať se neprotínají
  return mesh;
}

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
Object.assign(globalThis, { scene, camera, kusy, KUSY });
