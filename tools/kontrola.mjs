// Kontrola v opravdovém Chromu: node tools/kontrola.mjs nohy|zada|paze|hlava (server musí běžet)
// Hraje skutečnými klávesami, ukládá snímky do .kontrola/ a hlásí chyby konzole.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = new URL('../.kontrola', import.meta.url).pathname;
const SCENY = ['nohy', 'zada', 'paze', 'hlava'];
const SCENA = process.argv[2]; // každá scéna má vlastní Chrome, takže můžou běžet zároveň
if (!SCENY.includes(SCENA)) throw new Error('scéna: ' + SCENY.join(' | '));
const PORT = 9224 + SCENY.indexOf(SCENA);
const cekej = ms => new Promise(r => setTimeout(r, ms));
await mkdir(OUT, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${OUT}/profil-${SCENA}`,
  '--no-first-run', '--window-size=1440,900', '--hide-scrollbars', '--mute-audio', 'about:blank',
], { stdio: 'ignore' });
try {
  let cil;
  for (let i = 0; i < 80 && !cil; i++) {
    try { cil = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(p => p.type === 'page'); } catch { /* startuje */ }
    if (!cil) await cekej(100);
  }
  const ws = new WebSocket(cil.webSocketDebuggerUrl);
  await new Promise((ano, ne) => { ws.onopen = ano; ws.onerror = ne; });
  const fronta = new Map(), chyby = [];
  let id = 0;
  ws.onmessage = e => {
    const z = JSON.parse(e.data);
    if (z.id) { fronta.get(z.id)(z); fronta.delete(z.id); }
    if (z.method === 'Runtime.exceptionThrown') chyby.push(z.params.exceptionDetails.exception?.description ?? z.params.exceptionDetails.text);
    if (z.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(z.params.type)) chyby.push(z.params.args.map(a => a.value).join(' '));
    if (z.method === 'Log.entryAdded' && z.params.entry.level === 'error') chyby.push(z.params.entry.text + ' ' + z.params.entry.url);
  };
  const cdp = (method, params = {}) => new Promise(r => { fronta.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async v => (await cdp('Runtime.evaluate', { expression: v, returnByValue: true, awaitPromise: true, userGesture: true })).result.result.value;
  const foto = async n => writeFile(`${OUT}/${n}.png`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  const klavesa = (type, code) => cdp('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code });
  const drz = async (code, ms) => { await klavesa('keyDown', code); await cekej(ms); await klavesa('keyUp', code); };
  const stav = () => js(`(({hra:{h,mech,pady,trasa,obr}})=>[h.stav,h.na?.cast.name,'mech '+mech,'pady '+pady,'trasa '+trasa.toFixed(1),'zdvih '+obr.zdvih.toFixed(2),h.poz.toArray().map(q=>q.toFixed(1)).join('/')].join(' '))(ladeni)`);

  for (const d of ['Page', 'Runtime', 'Log']) await cdp(d + '.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: 'http://127.0.0.1:8124/' });
  await cekej(2500);
  await js(`document.getElementById('start').click()`);
  await cekej(800);
  if (SCENA === 'nohy') {
    await foto('1-uvod'); await cekej(4300); await foto('2-start');
    await klavesa('keyDown', 'KeyW');
    for (let i = 0; i < 300 && await js(`ladeni.hra.h.na?.cast.name`) !== 'kolenoP'; i++) await cekej(16);
    await klavesa('keyUp', 'KeyW');
    await foto('3-koleno'); console.log('koleno:', await stav());
  }
  if (SCENA === 'zada') {
    await js('ladeni.pohled.preskoc(); ladeni.hra.naMech(1)'); await cekej(1500); await foto('4-opasek');
    await js('ladeni.hra.naMech(2)'); await cekej(1200); await foto('5-zada');
    await klavesa('keyDown', 'KeyD'); await cekej(420); await klavesa('keyDown', 'Space'); await cekej(300);
    await klavesa('keyUp', 'Space'); await cekej(450); await klavesa('keyUp', 'KeyD');
    for (let i = 0; i < 300 && await js(`ladeni.hra.ruka.stav`) !== 'miri'; i++) await cekej(16);
    await cekej(450); await foto('6-ruka-sleduje');
    for (let i = 0; i < 200 && await js(`ladeni.hra.ruka.cas`) < 1.2; i++) await cekej(16);
    await foto('6a-ruka-zamek');
    for (let i = 0; i < 200 && await js(`ladeni.hra.ruka.stav`) !== 'lezi'; i++) await cekej(16);
    await foto('6b-placnuti');
    console.log('ruka:', await stav());
  }
  if (SCENA === 'paze') {
    await js('ladeni.pohled.preskoc(); ladeni.hra.naMech(3)'); await cekej(1200); await foto('7-rameno');
    const postav = (x, z) => js(`ladeni.hra.h.poz.set(${x}, 1.6, ${z}).applyMatrix4(ladeni.hra.obr.cast.pazeP.matrixWorld)`);
    const oko = async stav => { for (let i = 0; i < 500 && await js(`ladeni.hra.oko.stav`) !== stav; i++) await cekej(16); };
    for (const [n, x, z] of [['a', -5.2, -1.45], ['b', -9.7, 1.45]]) {
      await postav(x, z);
      await oko('klid'); await oko('varovani'); await cekej(600); await foto(`8${n}-varovani-skryty`);
      await oko('diva'); await cekej(500); await foto(`8${n}-diva-skryty`); console.log('skrytý:', await js('!ladeni.hra.oko.vidi'), await stav());
      await oko('klid'); await postav(x, -z);
      await oko('varovani'); await cekej(600); await foto(`8${n}-varovani-videny`);
      await oko('diva'); await cekej(120); await foto(`8${n}-diva-videny`); console.log('viděný:', await js('ladeni.hra.oko.vidi'), await stav());
      await cekej(1200); await foto(`8${n}-duch`); await cekej(1600);
    }
  }
  if (SCENA === 'hlava') {
    await js('ladeni.pohled.preskoc(); ladeni.hra.naMech(4)'); await cekej(7000); await foto('9-dlan');
    await klavesa('keyDown', 'KeyW'); await cekej(330);
    await klavesa('keyDown', 'Space'); await cekej(1300); await foto('10-let');
    for (let i = 0; i < 200 && await js('ladeni.hra.mech') < 5; i++) await cekej(16);
    await klavesa('keyUp', 'Space'); await klavesa('keyUp', 'KeyW');
    await cekej(300); await foto('11-temeno'); console.log('temeno:', await stav());
    await drz('KeyJ', 80); await cekej(100);
    await js('ladeni.hra.runy.forEach((r, i) => { r.zije = i === 0; }); ladeni.hra.h.poz.copy(ladeni.hra.runy[0].poz).applyMatrix4(ladeni.hra.obr.cast.hlava.matrixWorld)');
    await cekej(300); await drz('KeyJ', 80); await cekej(5600); await foto('12-konec');
    console.log('konec:', await js('ladeni.hra.konec'), await stav());
  }
  console.log('fps:', await js(`new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)};f()})`));
  console.log('chyby:', chyby.length ? chyby : 'žádné');
} finally { chrome.kill(); }
