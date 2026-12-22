// Převede tools/modely.sculta na src/modely.js (potřebuje příkaz sculta; hra samotná ne).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const cesta = n => new URL(n, import.meta.url).pathname, glb = mkdtempSync(tmpdir() + '/modely-') + '/m.glb';
console.log(execFileSync('sculta', ['eval', '--strict', '--scene', '--smooth', '32', '--out', glb, '--render', cesta('../.kontrola/modely.png'), '--size', '900', cesta('modely.sculta')], { encoding: 'utf8' }));
const b = readFileSync(glb), delka = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + delka)), bin = b.subarray(28 + delka);
const cti = i => {
  const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3 }[a.type], od = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), krok = v.byteStride;
  const T = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2] }[a.componentType];
  return Array.from({ length: a.count * n }, (_, k) => bin[T[0]](od + (krok ? Math.floor(k / n) * krok + (k % n) * T[1] : k * T[1])));
};
const ven = {};
for (const u of j.nodes) if (u.mesh !== undefined) {
  if (u.matrix || u.rotation || u.scale) throw new Error('uzel s otočením: ' + u.name);
  const t = u.translation ?? [0, 0, 0];
  ven[u.name] = j.meshes[u.mesh].primitives.map(p => ({
    barva: j.materials[p.material].pbrMetallicRoughness.baseColorFactor.slice(0, 3).map(x => +x.toFixed(4)),
    p: cti(p.attributes.POSITION).map((x, i) => +(x + t[i % 3]).toFixed(4)), n: cti(p.attributes.NORMAL).map(x => +x.toFixed(2)), i: cti(p.indices),
  }));
}
writeFileSync(cesta('../src/modely.js'), '// Vygenerováno z tools/modely.sculta, neupravovat ručně.\nexport const MODELY = ' + JSON.stringify(ven) + ';\n');
console.log(Object.entries(ven).map(([k, v]) => `${k}: ${v.reduce((s, p) => s + p.i.length / 3, 0)} trojúhelníků`).join('\n'));
