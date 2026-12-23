// Přebaly her na rozcestník: node tools/obaly.mjs [scena|oko|vraci]… (python3 tools/server.py musí běžet)
// `scena` vyfotí obra ze druhé hry, `oko` a `vraci` složí přebaly z tools/obaly/*.html do obaly/*.webp.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';

const W = 1000, H = 1410, ADRESA = 'http://127.0.0.1:8124/', cesta = n => new URL(n, import.meta.url).pathname;
const co = process.argv.length > 2 ? process.argv.slice(2) : ['scena', 'oko', 'vraci'];
const cekej = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9250',
  `--user-data-dir=${tmpdir()}/obaly-chrome`, '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
try {
  let cil;
  for (let i = 0; i < 80 && !cil; i++) { try { cil = (await (await fetch('http://127.0.0.1:9250/json/list')).json()).find(p => p.type === 'page'); } catch { /* startuje */ } if (!cil) await cekej(100); }
  const ws = new WebSocket(cil.webSocketDebuggerUrl), fronta = new Map();
  await new Promise((ano, ne) => { ws.onopen = ano; ws.onerror = ne; });
  let id = 0;
  ws.onmessage = e => { const z = JSON.parse(e.data); if (z.id) { fronta.get(z.id)(z); fronta.delete(z.id); } };
  const cdp = (method, params = {}) => new Promise(r => { fronta.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async v => { const { result: r } = await cdp('Runtime.evaluate', { expression: v, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const foto = async (kam, quality) => writeFile(cesta(kam), Buffer.from((await cdp('Page.captureScreenshot', { format: 'webp', quality })).result.data, 'base64'));
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  for (const c of co) {
    await cdp('Page.navigate', { url: ADRESA + (c === 'scena' ? 'poklopovo-oko-vraci-uder/' : `tools/obaly/${c}.html`) });
    if (c !== 'scena') { await cekej(300); await js('Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]).then(() => 1)'); await cekej(700); await foto(`../obaly/${c}.webp`, 88); continue; }
    for (let i = 0; i < 200 && !await js('!!globalThis.ladeni'); i++) await cekej(100);
    // Obr stojí v půli kroku a svítí okem, Luke s Anabeth stojí těsně před kamerou.
    await js(`(async () => {
      document.body.querySelectorAll('body > :not(canvas)').forEach(e => { e.style.display = 'none'; });
      const { luke, anabeth } = await import('./src/postavy.js'), T = await import('./vendor/three.module.js'), { hra, pohled } = ladeni;
      hra.krok = () => { hra.udalosti.length = 0; }; Object.assign(hra.oko, { stav: 'diva', cas: 0.6 });
      const K = [22, 110, 112]; pohled.foto([K, [3, 100, 0]]);
      hra.obr.cast.hlava.traverse(o => { if (o.isSprite || o.material?.transparent) o.visible = false; }); // pára a šipky výdechu
      const stoj = (p, x, z, otoc) => { p.g.position.set(K[0] + x, K[1] - 2.35, K[2] + z); p.g.rotation.y = otoc; pohled.scena.add(p.g); if (p.naZadech) p.naZadech.visible = false; return p; };
      const L = stoj(luke(), -1.35, -4.4, 0.55), A = stoj(anabeth(), 0.0, -4.7, 0.1);
      L.ruce[0].rotation.set(-2.7, 0, -0.32); L.ruce[1].rotation.set(-0.3, 0, 0.35); A.ruce[1].rotation.set(-2.7, 0, 0.3); A.ruce[0].rotation.set(-0.3, 0, -0.35);
      L.hlava.rotation.y = -0.15; A.hlava.rotation.y = 0.15;
      const svetlo = (barva, sila, x, y, z) => { const s = new T.PointLight(barva, sila, 14, 1.4); s.position.set(K[0] + x, K[1] + y - 1.3, K[2] + z); pohled.scena.add(s); };
      svetlo(0xffe0b8, 9, 0, 3.2, -1.2); svetlo(0xff7a40, 9, -2.6, 4, -6.8); svetlo(0x5fb8ff, 16, 2.6, 4, -6.4);
      for (const [barva, sila, ...p] of [[0xffb27a, 1.6, 60, 40, 90], [0x7fa8ff, 2.2, -90, 90, 40], [0xff5a2a, 1.6, 40, 10, -60]]) { const d = new T.DirectionalLight(barva, sila); d.position.set(...p); pohled.scena.add(d); }
    })()`);
    await cekej(2500);
    await foto('obaly/scena.webp', 95);
  }
} finally { chrome.kill(); }
