import test from 'node:test';
import assert from 'node:assert/strict';
import { smerPacky, osmSmeru, ctiOvladace } from '../src/ovladani.js';

const ovladac = (axes = [0, 0], stisk = [], jine = {}) => ({ connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: stisk.includes(i) })), ...jine });

test('páčka: u středu nic, dál vždycky plná rychlost', () => {
  assert.deepEqual(smerPacky(0.2, 0.1), { x: 0, y: 0 });
  for (const [x, y] of [[0.4, 0], [0.3, -0.3], [1, 1]]) { const s = smerPacky(x, y); assert.ok(Math.abs(Math.hypot(s.x, s.y) - 1) < 1e-9); }
});

test('křivě držená páčka na liáně pořád leze nahoru a neskáče stranou', () => {
  assert.deepEqual(osmSmeru(smerPacky(0.5, 0.9)), { x: 0, y: 1 });
  assert.deepEqual(osmSmeru(smerPacky(0.7, 0.7)), { x: 1, y: 1 });
});

test('ovladač: nahoru je y = 1, kříž funguje taky, neznámé a odpojené se přeskočí', () => {
  assert.equal(ctiOvladace([null, ovladac([0, -1])]).y, 1);
  assert.equal(ctiOvladace([ovladac([0, 0], [14])]).x, -1);
  assert.equal(ctiOvladace([ovladac(), ovladac([1, 0], [0])]).x, 1); // hraje se na druhém připojeném
  assert.ok(ctiOvladace([ovladac([0, 0], [0])]).skok);
  const nic = ctiOvladace([ovladac([-1, -1], [0], { mapping: '' }), ovladac([1, 0], [], { connected: false })]);
  assert.deepEqual([nic.x, nic.y, nic.skok], [0, 0, false]);
});
