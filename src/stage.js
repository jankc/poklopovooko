// Výstřižky z dětských kreseb → ploché desky stojící ve 3D scéně.
import * as THREE from 'three';

// vyska  = jak je kus vysoký ve světě (metry; dospělý ~1,8)
// lezi   = leží naplocho na zemi místo aby stál
// mekky  = má měkké okraje (svit) → kreslí se průhledností, ne ostrým ořezem
// polomer = poloměr pro srážky; zatím se nepoužívá, čeká na M2
export const KUSY = {
  strom:          { file: 'strom.png',          vyska: 5.2, polomer: 1.0 },
  luke:           { file: 'luke.png',           vyska: 1.8, polomer: 0.4 },
  anabeth:        { file: 'anabeth.png',        vyska: 1.6, polomer: 0.4 },
  krkavcice:      { file: 'krkavcice.png',      vyska: 1.9, polomer: 0.5 },
  poklop:         { file: 'poklop.png',         vyska: 3.6, polomer: 1.1 },
  kostrc:         { file: 'kostrc.png',         vyska: 1.7, polomer: 0.4 },
  duch:           { file: 'duch.png',           vyska: 1.4, polomer: 0.4 },
  jelen:          { file: 'jelen.png',          vyska: 1.5, polomer: 0.5 },
  bazina:         { file: 'bazina.png',         vyska: 3.0, polomer: 0,   lezi: true },
  nahrobek:       { file: 'duch-nahrobek.png',  vyska: 1.6, polomer: 0.5 },
  jablko:         { file: 'jablko.png',         vyska: 0.38, polomer: 0.2 },
  duse:           { file: 'duse.png',           vyska: 0.6, polomer: 0.25, mekky: true },
};

const loader = new THREE.TextureLoader();

/** Načte jeden kus a udělá z něj desku, která stojí patou na zemi. */
export async function nactiKus(jmeno) {
  const def = KUSY[jmeno];
  if (!def) throw new Error(`neznámý kus: ${jmeno}`);

  const tex = await loader.loadAsync(`./assets/${def.file}`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const pomer = tex.image.width / tex.image.height;
  const v = def.vyska, s = v * pomer;
  const geo = new THREE.PlaneGeometry(s, v);
  // posunout počátek na patu, aby se kus dal položit na zem jedním y = 0
  if (!def.lezi) geo.translate(0, v / 2, 0);

  // Bez světla: světlo by dětským kresbám měnilo barvy.
  // Ostrý ořez (alphaTest) místo míchání — míchané plochy se v 3D špatně řadí.
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    ...(def.mekky
      ? { transparent: true, depthWrite: false }
      : { alphaTest: 0.5 }),
  });

  const mesh = new THREE.Mesh(geo, mat);
  // Kresba vrhá stín svého skutečného tvaru — proto se postavy nevznášejí.
  // Měkké okraje (svit) stín nevrhají, vypadalo by to jako špína.
  // Ležící kusy taky ne — stín těsně nad zemí dělá skvrny.
  mesh.castShadow = !def.mekky && !def.lezi;
  if (def.lezi) mesh.rotation.x = -Math.PI / 2;
  mesh.userData.kus = jmeno;
  mesh.userData.stoji = !def.lezi;
  return mesh;
}

/**
 * Otočí stojící kus čelem ke kameře — jen kolem svislé osy, takže pořád stojí
 * na zemi. Papírová loutka na jevišti: ať se kamera hne kamkoliv, kresba je
 * vidět zpředu, ale její místo v prostoru zůstává.
 */
export function natocKeKamere(mesh, kamera) {
  if (!mesh.userData.stoji) return;
  mesh.rotation.y = Math.atan2(
    kamera.position.x - mesh.position.x,
    kamera.position.z - mesh.position.z);
}
