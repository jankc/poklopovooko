// Kontrola v opravdovém Chromu: node tools/kontrola.mjs nohy|pas|zada|paze|tvar|hlava|portret|prulez|prulezBok|ipad|ovladac|vyber|boj|pauza|konec|konec2|konecCely|konecOvladani|konecPas|prohra (python3 ../tools/server.py musí běžet)
// Hraje skutečnými klávesami, ukládá snímky do .kontrola/ a hlásí chyby konzole.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = new URL('../.kontrola', import.meta.url).pathname;
const SCENY = ['nohy', 'pas', 'zada', 'paze', 'tvar', 'hlava', 'portret', 'prulez', 'prulezBok', 'ipad', 'ovladac', 'vyber', 'boj', 'pauza', 'konec', 'konec2', 'konecCely', 'konecOvladani', 'konecPas', 'prohra'];
const POSTAVA = process.env.POSTAVA ?? 'anabeth'; // POSTAVA=luke zahraje scénu s Lukem
const SCENA = process.argv[2]; // každá scéna má vlastní Chrome, takže můžou běžet zároveň
if (!SCENY.includes(SCENA)) throw new Error('scéna: ' + SCENY.join(' | '));
const PORT = 9224 + SCENY.indexOf(SCENA);
const ADRESA = 'http://127.0.0.1:8124/poklopovo-oko-vraci-uder/';
const cekej = ms => new Promise(r => setTimeout(r, ms));
await mkdir(OUT, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${OUT}/profil-${SCENA}`,
  '--no-first-run', ...(process.env.BEZ_STROPU ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), // BEZ_STROPU=1 změří rezervu nad 60 fps
  '--window-size=1440,900', '--hide-scrollbars', '--mute-audio', 'about:blank',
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
  const ipad = SCENA === 'ipad', rozmer = (width, height) => cdp('Emulation.setDeviceMetricsOverride', ipad ? { width, height, deviceScaleFactor: 2, mobile: true } : { width, height, deviceScaleFactor: 1, mobile: false });
  await rozmer(...(ipad ? [1180, 820] : [1440, 900]));
  if (ipad) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (['ovladac', 'pauza', 'konec', 'konec2', 'konecOvladani'].includes(SCENA)) await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [null, pad];` });
  await cdp('Page.navigate', { url: ADRESA });
  for (let i = 0; i < 200 && !await js('!!globalThis.ladeni'); i++) await cekej(100); // tělo se modeluje při načtení
  console.log('načteno za', await js('Math.round(performance.now())'), 'ms'); await cekej(500);
  if (!['ipad', 'ovladac', 'vyber'].includes(SCENA)) { await js(`document.querySelector('[data-postava=${POSTAVA}]').click()`); await cekej(800); }
  // Postaví hrdinu na místo na stěně: část obra, strana (0 zády, 1 bok, 2 čelem) a [u, v, z].
  const postav = (cast, strana, u, v, z) => js(`(async () => { const { naStene } = await import('./src/obr.js'), { hra: { h, obr } } = ladeni;
    h.poz.copy(naStene(${strana} * Math.PI / 2, ${u}, ${v} + 0.1, ${z})).applyMatrix4(obr.cast.${cast}.matrixWorld);
    h.stav = 'vzduch'; h.na = h.liana = null; h.rych.set(0, 0, 0); h.unos.set(0, 0, 0); h.opora = h.poz.y; })()`);
  const mech = async (m, ms = 1500) => { await js(`ladeni.pohled.preskoc(); ladeni.hra.naMech(${m}); ladeni.pohled.znovu()`); await cekej(ms); await js('ladeni.pohled.preskoc()'); };
  const dokud = async (vyraz, max = 9000) => { for (let i = 0; i < max / 16 && !await js(vyraz); i++) await cekej(16); };
  // Prsty podle jména, ať jich může být na displeji víc najednou.
  const prsty = new Map();
  const dotyk = (type, zmena) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [...prsty.values()] : zmena ? [...prsty.values()] : [] });
  const poloz = (id, x, y) => { const type = prsty.has(id) ? 'touchMove' : 'touchStart'; prsty.set(id, { id, x, y }); return dotyk(type, true); };
  const zvedni = id => { prsty.delete(id); return dotyk('touchEnd'); };
  const stredem = async (id, vyber) => { const [x, y] = await js(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('${vyber}').getBoundingClientRect())`); return poloz(id, x, y); };
  const over = async (co, vyraz) => { const ano = await js(vyraz); console.log(ano ? '✓' : '✗ NEPLATÍ:', co); if (!ano) process.exitCode = 1; };
  // Sleduje, jestli hrdina sekl nebo skočil, ať se to nemusí trefovat do snímku.
  const sleduj = () => js(`(({ hra }) => { globalThis.bylo = []; const k = hra.krok; hra.krok = (dt, v) => { k(dt, v); bylo.push(...hra.udalosti); }; })(ladeni)`);
  // Pověsí hrdinu doprostřed liány na břiše obra.
  const naLianu = () => js(`(({ hra: { h, obr } }) => { const l = obr.plochy.find(p => p.typ === 'liana' && p.cast.name === 'trup' && p.cil); h.stav = 'leze'; h.liana = l; h.na = null; h.lok.set(0, 0, -(l.pul.z + 0.4)); h.srazen = 0; bylo.length = 0; })(ladeni)`);
  const leze = `ladeni.hra.h.stav === 'leze' && ladeni.hra.h.lok.y > 0.5`;
  const FOTKY = {
    async vyber() {
      const vybran = kdo => `document.querySelector('[data-postava=${kdo}]').ariaPressed === 'true'`;
      const znovu = async () => { await cdp('Page.navigate', { url: 'about:blank' }); await cdp('Page.navigate', { url: ADRESA }); await cekej(300); for (let i = 0; i < 200 && !await js('!!globalThis.ladeni'); i++) await cekej(100); await cekej(300); };
      const hraje = kdo => `document.getElementById('panel').hidden && location.hash === '#${kdo}' && ladeni.pohled.hraje() === '${kdo}'`;
      await cekej(900); await foto('70-vyber-luke'); await over('nejdřív je vybraný Luke', vybran('luke'));
      await drz('ArrowRight', 60); await cekej(900); await foto('71-vyber-anabeth'); await over('šipka vybere Anabeth', vybran('anabeth'));
      await drz('KeyA', 60); await cekej(100); await over('A vybere zpátky Luka', vybran('luke'));
      for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: 60, y: 500, button: 'left', clickCount: 1 });
      await rozmer(844, 390); await cekej(500); await foto('72-vyber-telefon'); await rozmer(1180, 820); await cekej(500); await foto('73-vyber-ipad'); await rozmer(1440, 900);
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await klavesa('keyUp', 'Enter'); await cekej(200); await over('Enter pustí Luka', hraje('luke'));
      await cekej(500); await js('ladeni.pohled.preskoc()'); await cekej(1500); await foto('74-hraje-luke');
      await js('ladeni.hra.cas = 1e5'); await dokud(`!document.getElementById('panel').hidden`, 12000); await cekej(200); await foto('75-konec');
      await znovu();
      const [x, y] = await js(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('[data-postava=anabeth]').getBoundingClientRect())`), mys = type => cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      await mys('mouseMoved'); await cekej(100); await over('najetí myší vybere Anabeth', vybran('anabeth')); await mys('mousePressed'); await mys('mouseReleased'); await cekej(200); await over('kliknutí ji pustí do hry', hraje('anabeth'));
      await js('ladeni.hra.cas = 1e5'); await dokud(`!document.getElementById('panel').hidden`, 12000); await cekej(1700); await js(`document.getElementById('start').click()`); await cekej(1000); for (let i = 0; i < 200 && !await js('!!globalThis.ladeni && ladeni.hra.cas === 0'); i++) await cekej(100);
      await over('po „Ještě jednou" je předvybraná Anabeth', vybran('anabeth'));
    },
    async ipad() {
      await sleduj(); await foto('50-ipad-menu'); await over('menu radí pro prst', `document.body.dataset.ovladani === 'dotyk'`);
      await stredem(1, '[data-postava=anabeth]'); await zvedni(1); await cekej(700); await foto('51-ipad-rozhled');
      await over('ťuknutí spustí hru', `document.getElementById('panel').hidden && ladeni.pohled.rozhlizi`);
      await stredem(1, '[data-dotyk=skok]'); await cekej(100); await zvedni(1); await cekej(300); await over('Skok rozhled nepřeskočí', 'ladeni.pohled.rozhlizi');
      await stredem(1, '#preskoc'); await zvedni(1); await cekej(1600); await over('Přeskočit ho ukončí', '!ladeni.pohled.rozhlizi');
      await mech(7, 600); await postav('pazeP', 0, -14.6, 3.7, 0); await cekej(500); await js('bylo.length = 0; globalThis.odkud = ladeni.hra.h.poz.clone()');
      const chuze = `(({ hra: { h } }) => { const f = h.poz.clone(); ladeni.pohled.dopredu(f); return [f.x * h.rych.x + f.z * h.rych.z, -f.z * h.rych.x + f.x * h.rych.z]; })(ladeni)`;
      await poloz(1, 200, 600); await poloz(1, 200, 540); await cekej(350); await foto('52-ipad-packa'); await over('páčka nahoru vede od kamery', `(([y, x]) => y > 3 && Math.abs(x) < 2)(${chuze})`);
      await poloz(1, 320, 600); await poloz(1, 380, 600); await cekej(250); await over('táhnout dál doprava vede doprava', `(([y, x]) => x > 3 && Math.abs(y) < 3)(${chuze})`);
      await zvedni(1); await cekej(400); await over('po zvednutí prstu stojí', 'Math.hypot(ladeni.hra.h.rych.x, ladeni.hra.h.rych.z) < 0.5'); await over('páčka neseká', `!bylo.includes('sek')`);
      await postav('pazeP', 0, -14.6, 3.7, 0); await cekej(500); await poloz(1, 200, 600); await poloz(1, 200, 580); await cekej(60);
      await stredem(2, '[data-dotyk=skok]'); await cekej(60); await dokud('ladeni.hra.h.plachti', 2000); await over('druhý prst na Skok skočí a držením plachtí', `bylo.includes('skok') && ladeni.hra.h.plachti`); await foto('53-ipad-plachti');
      await stredem(3, '[data-dotyk=sek]'); await cekej(80); await over('třetí prst seká', `bylo.includes('sek')`);
      await zvedni(3); await zvedni(2); await cekej(80); await over('puštěný Skok neplachtí', '!ladeni.hra.h.plachti'); await zvedni(1);
      await mech(3, 500); await naLianu(); await poloz(1, 200, 600); await poloz(1, 217, 550); await cekej(300); await foto('54-ipad-leze'); await over('křivě držená páčka leze po liáně rovně nahoru', `${leze} && Math.abs(ladeni.hra.h.lok.x) < 0.01`); await zvedni(1);
      await mech(9, 800); await foto('55-ipad-zuby');
      await mech(11, 600); await dokud(`ladeni.hra.krkavcice.koule.zije && ladeni.hra.krkavcice.cas > 1`, 9000); await foto('58-ipad-souboj'); await js('bylo.length = 0');
      await dokud(`(({ h, krkavcice: k, obr: { temeno: p } }) => { const a = h.poz.clone().applyMatrix4(p.inv); return Math.hypot(a.x - k.koule.poz.x, a.z - k.koule.poz.z) < 3; })(ladeni.hra)`, 5000);
      await stredem(3, '[data-dotyk=sek]'); await cekej(80); await zvedni(3); await cekej(250); await over('Sek prstem odpálí kouli', `bylo.includes('odpal')`); await dokud(`ladeni.hra.krkavcice.stav === 'omracena'`, 4000); await over('a Krkavčice spadne', `ladeni.hra.krkavcice.stav === 'omracena'`);
      await mech(9, 500);
      const casPred = await js('ladeni.hra.obr.cas'); await rozmer(820, 1180); await cekej(500); const stoji = await js('ladeni.hra.obr.cas'); await cekej(500); await foto('56-ipad-navysku');
      await over('na výšku hra stojí', `ladeni.hra.obr.cas === ${stoji}`); await rozmer(1180, 820); await cekej(500); await over('na šířku zase běží', `ladeni.hra.obr.cas > ${Math.max(stoji, casPred)}`);
      await rozmer(844, 390); await cekej(500); await foto('57-telefon'); await rozmer(1180, 820); await cekej(300);
    },
    async ovladac() {
      const tl = (i, dolu) => js(`pad.buttons[${i}].pressed = ${dolu}`), packa = (x, y) => js(`pad.axes[0] = ${x}; pad.axes[1] = ${y}`), tukni = async i => { await tl(i, true); await cekej(80); await tl(i, false); };
      await sleduj(); await packa(0.9, 0); await cekej(100); await packa(0, 0); await over('páčka vybere Anabeth', `document.querySelector('[data-postava=anabeth]').ariaPressed === 'true'`);
      await tukni(9); await cekej(400); await foto('60-ovladac');
      await over('Start pustí hru, a úvod přitom nepřeskočí', `document.getElementById('panel').hidden && ladeni.pohled.rozhlizi && document.body.dataset.ovladani === 'ovladac'`);
      await tukni(0); await cekej(1500); await over('skok rozhled nepřeskočí', 'ladeni.pohled.rozhlizi'); await tukni(9); await cekej(1600); await over('Start ho přeskočí', '!ladeni.pohled.rozhlizi');
      await mech(7, 600); await postav('pazeP', 0, -14.6, 3.7, 0); await cekej(500); await js('bylo.length = 0');
      await packa(0.15, -0.1); await cekej(300); await over('chvění u středu nic nedělá', 'Math.hypot(ladeni.hra.h.rych.x, ladeni.hra.h.rych.z) < 0.5');
      await packa(0.1, -0.9); await cekej(350); await over('páčka vede', 'Math.hypot(ladeni.hra.h.rych.x, ladeni.hra.h.rych.z) > 3');
      await tl(0, true); await dokud('ladeni.hra.h.plachti', 2000); await over('držený skok plachtí', `bylo.filter(u => u === 'skok').length === 1 && ladeni.hra.h.plachti`); await tl(0, false); await packa(0, 0);
      await tukni(2); await cekej(100); await over('levé tlačítko seká', `bylo.includes('sek')`);
      await mech(3, 500); await naLianu(); await tl(12, true); await cekej(300); await over('kříž leze po liáně', leze); await tl(12, false);
      await mech(9, 600); await foto('61-ovladac-zuby'); await drz('KeyA', 60); await over('po klávese se rady přepnou zpátky', `document.body.dataset.ovladani === 'klavesy'`);
      await js('ladeni.hra.cas = 1e5'); await dokud(`!document.getElementById('panel').hidden`, 12000);
      await tukni(0); await cekej(300); await over('výsledek ťuknutí hned nezavře', 'ladeni.hra.konec'); await cekej(1500); await tukni(0); await cekej(1500); for (let i = 0; i < 200 && !await js('!!globalThis.ladeni'); i++) await cekej(100); await over('na konci spustí novou hru', 'ladeni.hra.cas === 0 && !ladeni.hra.konec');
    },
    async portret() {
      const z = async (jmeno, odkud, kam) => { await js(`ladeni.pohled.foto(${JSON.stringify([odkud, kam])})`); await cekej(350); await foto(jmeno); };
      await cekej(500); await js('ladeni.pohled.preskoc()'); await cekej(900);
      await z('30-portret', [60, 105, 215], [0, 74, 0]); await z('31-tvar', [16, 122, 62], [0, 126, 0]);
      await z('32-zada', [-70, 95, -190], [0, 72, 0]); await z('33-strom', [-20, 60, -60], [-125, 90, 400]);
      await js('ladeni.pohled.foto([[1.6, 1.7, -3.6], [0, 1.1, 0], true])'); await cekej(300); await foto('34-' + POSTAVA);
      await js('ladeni.pohled.foto([[1.2, 1.6, 3.2], [0, 1.1, 0], true])'); await cekej(300); await foto('35-' + POSTAVA + '-zepredu');
      // Švih zpomaleně, ať se dá vyfotit začátek, půlka a konec.
      await js(`(({ hra }) => { const k = hra.krok; hra.krok = (dt, v) => k(dt * (hra.h.sek > 0 ? 0.08 : 1), v); })(ladeni); ladeni.pohled.foto([[1.4, 2.2, -4.2], [0, 1.1, 0], true])`); await klavesa('keyDown', 'KeyF');
      for (const [i, kolik] of [0.27, 0.16, 0.05].entries()) { await dokud(`ladeni.hra.h.sek > 0 && ladeni.hra.h.sek < ${kolik}`, 6000); await foto(`36-${POSTAVA}-svih-${i}`); }
      await klavesa('keyUp', 'KeyF');
      // Na liáně zblízka: zbraň na zádech.
      await mech(3, 300); await js('globalThis.bylo = []'); await naLianu(); await js('(p => ladeni.pohled.foto([[p.x * 3.6, 2, p.z * 3.6], [0, 1, 0], true]))(ladeni.pohled.posun.clone().setY(0).normalize())'); await cekej(500); await foto(`37-${POSTAVA}-leze`);
      await js('(p => ladeni.pohled.foto([[p.x * 1.6 + p.z * 3, 1.6, p.z * 1.6 - p.x * 3], [0, 1, 0], true]))(ladeni.pohled.posun.clone().setY(0).normalize())'); await cekej(300); await foto(`37-${POSTAVA}-leze-bok`);
    },
    prulezBok: () => FOTKY.prulez(true),
    async prulez(zboku = false) { // prostup římsou zpomaleně: pod ní, v průlezu, vytažení, nahoře
      await js(`(({ hra }) => { const k = hra.krok; hra.krok = (dt, v) => k(dt * (${zboku} && hra.h.stav === 'vyhoup' ? 0.3 : 1), v); })(ladeni)`);
      // Jak dlouho hlavu při lezení zakrývá kameře některá římsa (u výstupu odspodu, plnou rychlostí).
      await js(`(({ hra: { h, obr }, pohled }) => { const s = pohled.snimek, V = h.poz.constructor; globalThis.mereni = { skryta: 0, celkem: 0, cim: {} };
        pohled.snimek = dt => { s.call(pohled, dt); if (h.stav !== 'leze' && h.stav !== 'vyhoup') return; mereni.celkem += dt;
          const zakryva = obr.plochy.find(p => { if (p.typ === 'liana' || p.volna || p.pryc) return false;
            const a = pohled.kamera.position.clone().applyMatrix4(p.inv), b = h.poz.clone().addScaledVector(h.nahoru, 1.4).applyMatrix4(p.inv).sub(a); let t0 = 0, t1 = 1;
            for (const o of ['x', 'y', 'z']) { const u = (-p.pul[o] - a[o]) / b[o], w = (p.pul[o] - a[o]) / b[o]; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); }
            return t0 < t1; });
          if (zakryva) { mereni.skryta += dt; const k = zakryva.cast.name + '/' + zakryva.typ + (h.stav === 'leze' ? '' : ' průlez'); mereni.cim[k] = (mereni.cim[k] ?? 0) + dt; } }; })(ladeni)`);
      const mista = [[0, 'holenP', 0, 3.4, -15, 'lytko'], [0, 'holenP', 0, -3.6, -8, 'koleno'], [2, 'stehnoL', 0, 0, -4, 'opasek'], [3, 'trup', 0, -17, 10, 'bok'], [4, 'trup', 2, -15.5, 28.6, 'zada'], [5, 'trup', 0, -0.6, 49, 'lopatka']];
      for (const [m, cast, strana, u, v, jmeno] of mista) if (!process.env.MISTO || process.env.MISTO.includes(jmeno)) { // MISTO=lytko,bok vybere jen některá
        await mech(m, 300);
        await js(`(({ hra: { h, obr } }) => { const l = obr.plochy.find(p => p.typ === 'liana' && p.cil && p.cast.name === '${cast}' && p.cil.deska && Math.abs(p.mistni.elements[12] - (${strana === 0 ? 1 : -1}) * ${u}) < 0.6) ;
          h.stav = 'leze'; h.liana = l; h.na = null; h.lok.set(0, ${zboku} ? l.pul.y - 2 : Math.max(-l.pul.y, l.pul.y - 9), -(l.pul.z + 0.4)); mereni.skryta = mereni.celkem = 0; mereni.cim = {}; h.opora = 1e3; h.srazen = 0; l.cas = 0; ladeni.pohled.foto(${zboku ? "[[7, 1.5, " + (strana === 2 ? 5 : -5) + "], [0, 1, 0], true]" : 'null'}); })(ladeni)`);
        const n = `40-${jmeno}-${zboku ? 'bok' : 'hra'}-`;
        await klavesa('keyDown', 'KeyW');
        if (zboku) await cekej(200);
        if (!zboku) { await dokud(`ladeni.hra.h.liana && ladeni.hra.h.lok.y > ladeni.hra.h.liana.pul.y - 4`, 3000); await foto(n + '0'); }
        await foto(n + '1');
        await dokud(`ladeni.hra.h.stav === 'vyhoup' && ladeni.hra.h.cas > (ladeni.hra.h.doba - 0.42) * 0.6`, 4000); await foto(n + '2');
        await dokud(`ladeni.hra.h.vytah > 0.35 || ladeni.hra.h.stav === 'zem'`, 4000); await foto(n + '3');
        await dokud(`ladeni.hra.h.stav === 'zem'`, 4000); await klavesa('keyUp', 'KeyW'); await cekej(250); await foto(n + '4');
        console.log(n, await stav(), await js('`hlava skrytá ${mereni.skryta.toFixed(2)} z ${mereni.celkem.toFixed(2)} s ${JSON.stringify(mereni.cim)}`'));
      }
    },
    async nohy() {
      // Držená klávesa ani mezerník rozhled nepřeruší, Escape ano.
      await foto('01-uvod'); await klavesa('keyDown', 'KeyW'); await drz('Space', 80); await cekej(4000); await klavesa('keyUp', 'KeyW');
      console.log('rozhled po klávesách trvá:', await js('ladeni.pohled.rozhlizi')); await foto('01-uvod-5s');
      await drz('Escape', 50); await cekej(1500); console.log('po Escape trvá:', await js('ladeni.pohled.rozhlizi')); await foto('02-start');
      await klavesa('keyDown', 'KeyW'); await dokud(`ladeni.hra.h.stav === 'leze'`); await cekej(400); await klavesa('keyUp', 'KeyW');
      // Seskok z liány: kamera se musí vrátit nahoru. Pak rozhled uprostřed hry s drženou klávesou.
      console.log('po lezení', await stav());
      const vyska = () => js('(ladeni.pohled.kamera.position.y - ladeni.hra.h.poz.y).toFixed(1)');
      await mech(3); console.log('kamera nad hrdinkou na zemi', await vyska());
      await js(`(({ hra: { h, obr } }) => { const l = obr.plochy.find(p => p.typ === 'liana' && p.cast.name === 'trup' && p.cil); h.stav = 'leze'; h.liana = l; h.na = null; h.lok.set(0, 0, -(l.pul.z + 0.4)); h.srazen = 0; })(ladeni)`);
      await cekej(1200); console.log('na liáně', await vyska(), await stav()); await klavesa('keyDown', 'KeyD'); await cekej(60); await drz('Space', 60); await klavesa('keyUp', 'KeyD'); await dokud(`ladeni.hra.h.stav === 'zem'`); await cekej(1500); console.log('po seskoku', await vyska(), await stav());
      await klavesa('keyDown', 'KeyW'); await js(`ladeni.hra.naMech(1); ladeni.pohled.znovu(); ladeni.pohled.rozhled(8)`); const od = Date.now();
      await cekej(4000); await foto('03-rozhled'); await dokud('!ladeni.pohled.rozhlizi'); await klavesa('keyUp', 'KeyW'); console.log('rozhled uprostřed hry trval', ((Date.now() - od) / 1000).toFixed(1), 's');
      await mech(1); await foto('03-koleno');
      // Skok na druhé koleno, když je níž. Pak stoj na plošině vedle nohy.
      await postav('kolenoP', 0, 11, 0, -9); await dokud(`(({ kolenoL: l, kolenoP: p }) => l.position.y < p.position.y - 2 && l.position.z < p.position.z - 3)(ladeni.hra.obr.cast)`); await foto('03-skok-pred');
      await klavesa('keyDown', 'KeyA'); await klavesa('keyDown', 'Space'); await cekej(600); await foto('03-skok'); await cekej(500); await klavesa('keyUp', 'KeyA'); await klavesa('keyUp', 'Space'); await dokud(`ladeni.hra.h.stav === 'zem'`); console.log('po skoku', await stav()); await foto('03-skok-po');
      await postav('kolenoL', 0, -9.5, 0, 2); await cekej(900); await foto('03-plosina'); console.log('na plošině', await stav());
      await postav('kolenoL', 0, 0, 0, -9); await cekej(300); await klavesa('keyDown', 'KeyW'); await cekej(2300); await foto('04-stehno-kameni'); await klavesa('keyUp', 'KeyW');
    },
    async pas() {
      await mech(2); await postav('trup', 0, -3, 2, -11); await cekej(1600); await foto('05-opasek');
      await mech(3); await postav('trup', 1, 4.8, 14, -24); await cekej(2200); await foto('06-zebra');
      await postav('trup', 2, 13, 20.4, -11); await cekej(2500); await foto('07-lana');
      await mech(4, 300); await postav('trup', 2, -13, 32.4, -11); await cekej(2600); await foto('08-knofliky');
    },
    async zada() {
      await mech(5); await postav('trup', 1, 10.5, 32.4, -24); await cekej(2000); await foto('09-most');
      await postav('trup', 0, -4, 33, -12);
      await dokud(`ladeni.hra.ruka.stav === 'miri' && ladeni.hra.ruka.cas > 1.3`); await foto('10-pest-zada');
      await mech(6); await foto('11-pater');
      await postav('trup', 0, 14, 62.5, -9.6); await cekej(2300); await foto('12-brectan');
    },
    async paze() {
      await mech(7); await foto('13-rameno');
      await postav('pazeP', 0, -14.6, 3.7, -2.6); await dokud(`ladeni.hra.oko.stav === 'diva'`); await cekej(500);
      await foto('14-oko-skryty'); console.log('skrytý:', await js('!ladeni.hra.oko.vidi'));
      await postav('pazeP', 0, -14.6, 3.7, 3); await js(`Object.assign(ladeni.hra.oko, { stav: 'varovani', cas: 0, zasah: 0 })`); await dokud(`ladeni.hra.oko.stav === 'diva'`); await cekej(120);
      await foto('15-oko-videny'); console.log('pády po oku:', await js('ladeni.hra.pady')); console.log('viděný:', await js('ladeni.hra.oko.vidi'));
      await mech(8, 1500); console.log('pády před letem:', await js('ladeni.hra.pady')); await dokud('ladeni.hra.obr.zdvih === 1', 15000); await cekej(400); await foto('16-dlan');
      await klavesa('keyDown', 'KeyW'); await cekej(700); await klavesa('keyDown', 'Space'); await cekej(2500); await foto('17-let');
      await dokud('ladeni.hra.mech >= 9'); await klavesa('keyUp', 'Space'); await klavesa('keyUp', 'KeyW'); console.log('přistál:', await stav());
    },
    async tvar() {
      await mech(9, 3000); await foto('18-tlama');
      await postav('hlava', 2, -3.2, 4, -17); await dokud(`ladeni.hra.oko.stav === 'diva'`); await cekej(400); await foto('19-zuby-skryty'); console.log('skrytý:', await js('!ladeni.hra.oko.vidi'));
      await postav('hlava', 2, -10, 4, -17); await cekej(300); await js(`Object.assign(ladeni.hra.oko, { stav: 'klid', cas: -9 })`); await dokud('ladeni.hra.obr.cas % 6 < 0.4'); await js(`Object.assign(ladeni.hra.oko, { stav: 'klid', cas: 0 })`); await klavesa('keyDown', 'KeyD'); await klavesa('keyDown', 'Space'); await cekej(500); await klavesa('keyUp', 'KeyD'); await cekej(900); await foto('20-vydech'); await klavesa('keyUp', 'Space'); console.log('výdech:', await stav());
      // Co hráč vidí na posledním zubu: bez výdechu, s výdechem a ve svitu oka.
      const rada = () => js(`document.getElementById('rada').textContent`);
      await mech(9, 600); await foto('20a-mech'); console.log(await rada());
      await postav('hlava', 2, -10, 4, -15.6); await dokud('ladeni.hra.obr.cas % 6 > 4.4'); await foto('20b-ceka'); console.log(await rada());
      await dokud('ladeni.hra.obr.cas % 6 > 0.9 && ladeni.hra.obr.cas % 6 < 2'); await foto('20c-vydech'); console.log(await rada());
      // Tři stavy oka ze stejného místa: spí, otevírá se, vidí.
      await postav('hlava', 2, -4, 4, -17); await cekej(400);
      for (const [stav, ms] of [['klid', 700], ['varovani', 600], ['diva', 500]]) { await dokud(`ladeni.hra.oko.stav === '${stav}' && ladeni.hra.oko.cas < 0.2`); await cekej(ms); await foto('20d-' + stav); console.log(stav, await rada()); }
      await mech(10); await foto('21-oboci');
    },
    async hlava() {
      await mech(10, 300); await postav('hlava', 1, -11, 25, -19); await cekej(2500); await foto('22-nausnice');
      await postav('hlava', 0, -16, 25, -16); await cekej(2500); await foto('23-vlasy');
      await mech(11); await foto('24-temeno');
    },
    async vyhraj() { await mech(11, 1200); await js(`(({ hra }) => { hra.krkavcice.kolo = 3; hra.runy.forEach(r => { r.zije = false; }); hra.konec = true; hra.udalosti.push('cil'); hra.cas = 754; hra.pady = 3; })(ladeni)`); await cekej(150); },
    async konecPas() { // snímek každé 1,2 s ze skutečného běhu; všichni kostrči jsou cestou rozsekaní a pěst zrovna mířila
      await mech(11, 1200); await js(`(({ hra }) => { hra.kostrci.forEach(k => { k.zije = false; }); hra.ruka.stav = 'miri'; hra.ruka.cas = 1; hra.ruka.kde = hra.obr.temeno; hra.ruka.x = hra.ruka.z = 0; })(ladeni)`); await this.vyhraj();
      const zeme = () => js(`(() => { let z = []; ladeni.pohled.scena.traverse(o => { if (o.name === '' && o.type === 'Group' && o.children[0]?.isInstancedMesh && o.children.length > 8) z.push(o.position.z); }); return JSON.stringify(z); })()`);
      let pred, hnulo = 0, n = 0; const od = Date.now();
      while (!await js(`!document.getElementById('panel').hidden`) && n < 60) {
        await writeFile(`${OUT}/97-${String(n).padStart(2, '0')}.jpg`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).result.data, 'base64'));
        const z = await zeme(); if (await js('ladeni.hra.finale.cas') > 3) { if (pred) hnulo = Math.max(hnulo, ...JSON.parse(z).map((v, i) => Math.abs(v - JSON.parse(pred)[i]))); pred ??= z; }
        n++; await cekej(Math.max(0, od + n * 1200 - Date.now()));
      }
      console.log('   snímků', n, 'dlaždic', JSON.parse(pred).length); console.log('   krajina se od zastavení posunula o', hnulo, 'm'); await over('krajina pod sedícím obrem stojí', String(hnulo < 0.01 && JSON.parse(pred).length === 3));
    },
    async prohra() {
      await mech(5, 1200); await js('ladeni.hra.cas = 1349.9'); await cekej(2500); await over('film se po prohře nespustí', `!ladeni.hra.finale.bezi && ladeni.hra.prohra && !document.body.classList.contains('film')`); await foto('98-prohra');
      await dokud(`!document.getElementById('panel').hidden`, 5000); await over('výsledek prohry', `document.getElementById('nadpis').textContent === 'Poklop došel ke stromu'`); await foto('98-prohra-vysledek');
    },
    async konecCely() { // celý film v opravdovém čase a bez stisku: kde se zasekne?
      await mech(11, 1200); await js(`globalThis.dlouhe = []; globalThis.snimku = 0; globalThis.posun = 0; (() => { let p = performance.now(), z0; const pas = []; ladeni.pohled.scena.traverse(o => { if (o.type === 'Group' && o.children.length > 8 && o.children[0].isInstancedMesh) pas.push(o); }); globalThis.pasu = pas.length; const f = t => { snimku++; if (ladeni.hra.finale.cas > 2) { z0 ??= pas.map(o => o.position.z); pas.forEach((o, i) => { posun = Math.max(posun, Math.abs(o.position.z - z0[i])); }); } if (t - p > 25) dlouhe.push([+ladeni.hra.finale.cas.toFixed(2), Math.round(t - p)]); p = t; requestAnimationFrame(f); }; requestAnimationFrame(f); })()`);
      const od = Date.now(); await this.vyhraj();
      await dokud(`!document.getElementById('panel').hidden`, 56000);
      await over('film doběhne sám', `!document.getElementById('panel').hidden`); console.log('   posun krajiny', await js('posun'), 'm, dlaždic', await js('pasu')); await over('krajina pod sedícím obrem stojí', 'pasu === 3 && posun < 0.01'); console.log('   trval', ((Date.now() - od) / 1000).toFixed(1), 's, snímky nad 25 ms [čas filmu, ms]:', JSON.stringify(await js('dlouhe')), 'z', await js('snimku'), '· rozlišení', await js('ladeni.pohled.kresli.getPixelRatio()'));
    },
    async konecOvladani() {
      const F = 'ladeni.hra.finale', znovu = async () => { await js(`globalThis.ladeni = undefined; location.reload()`); await cekej(400); for (let i = 0; i < 200 && !await js('!!globalThis.ladeni'); i++) await cekej(100); await cekej(300); await js(`document.querySelector('[data-postava=${POSTAVA}]').click()`); await cekej(300); await this.vyhraj(); };
      const klik = async v => { await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); const [x, y] = await js(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('${v}').getBoundingClientRect())`); await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cekej(60); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      const vysledek = async co => { await cekej(200); await over(co + ' přeskočí na výsledek', `!document.getElementById('panel').hidden && document.getElementById('text').textContent === 'Čas 12:34, duch tě chytal 3×.'`); };
      const stoji = async (co, ma) => { await cekej(80); const c = await js(F + '.cas'); await cekej(300); await over(co, `(${F}.cas === ${c}) === ${ma}`); };
      await this.vyhraj(); await drz('KeyP', 50); await stoji('P film zastaví', true); await foto('96-pauza'); await drz('KeyP', 50); await stoji('druhé P pustí', false);
      await js(`${F}.cas = 14.55`); await stoji('u stromu čeká na skok', true); await drz('Space', 50); await stoji('mezerník ho pustí', false); await over('a letí', `${F}.cas > 14.7 && ${F}.cas < 16`);
      await drz('Escape', 50); await vysledek('Escape');
      await znovu(); await js('pad.buttons[9].pressed = true'); await cekej(80); await js('pad.buttons[9].pressed = false'); await vysledek('Start');
      await znovu(); await js(`document.body.dataset.ovladani = 'dotyk'`);
      for (const [w, h, n] of [[1180, 820, 'ipad'], [844, 390, 'telefon']]) { await rozmer(w, h); for (const [t, z] of [[13.9, 'dlan'], [29, 'sedi'], [31.5, 'oslava'], [39, 'bazina']]) { await js(`${F}.cas = ${t}`); await cekej(250); await foto(`96-${n}-${z}`); } }
      await klik('#preskoc'); await vysledek('tlačítko Přeskočit'); await foto('96-telefon-vysledek');
    },
    async konec(pulka = 0) { // závěrečný film: vynutí výhru a vyfotí každou část; druhou půlku konec2
      const vyhraj = () => js(`(({ hra }) => { hra.krkavcice.kolo = 3; hra.runy.forEach(r => { r.zije = false; }); hra.konec = true; hra.udalosti.push('cil'); hra.cas = 754; hra.pady = 3; })(ladeni)`);
      const { CASTI: C } = await import('../src/finale.js');
      await mech(11, 1500); await vyhraj(); await cekej(300);
      const na = async (t, n, ms = 220) => { await js(`ladeni.hra.finale.cas = ${t}`); await cekej(ms); await foto(`95-${POSTAVA}-${n}`); };
      const zabery = [[0.9, '00-zlom'], [C.probuzeni + 0.5, '01-spirala'], [C.odfuk - 0.6, '02-oko'], [C.odfuk + 1.4, '03-nadech'], [C.odfuk + 2.7, '04-vydech'], [C.bazina - 0.5, '05-pryc'], [C.bazina + 1.1, '06-zblunk'], [C.skok - 0.6, '07-dlan'], [C.skok + 1.4, '08-let'], [C.skok + 3.4, '09-let2'], [C.dotek + 0.3, '10-dotek'],
        [C.rozkvet + 1, '11-vlna'], [C.rozkvet + 2.6, '12-vlna2'], [C.sed - 0.4, '13-kvete'], [C.oslava - 0.6, '14-sedi'], [C.oslava + 1.2, '15-oslava'], [C.tecka - 0.8, '16-oslava2'], [C.tecka + 2, '17-dupe'], [C.tecka + 3.7, '18-kytka'], [C.mrk + 1, '19-oko'], [C.mrk + 1.28, '20-mrk']];
      for (const [t, n] of zabery.filter(([t]) => (t >= C.rozkvet) === !!pulka)) await na(t, n);
      if (!pulka) return;
      await js(`ladeni.hra.finale.cas = 43.9`); await cekej(1200); await foto(`95-${POSTAVA}-21-vysledek`);
      await over('na konci je výsledek', `!document.getElementById('panel').hidden && document.getElementById('text').textContent`);
      console.log('  ', await js(`document.getElementById('text').textContent`));
    },
    konec2() { return this.konec(1); },
    async pauza() {
      const stoji = async co => { await cekej(60); const c = await js('ladeni.hra.obr.cas'); await cekej(400); await over(co + ': hra stojí', `!document.getElementById('pauza').hidden && ladeni.hra.obr.cas === ${c}`); };
      const bezi = async co => { await cekej(60); const c = await js('ladeni.hra.obr.cas'); await cekej(400); await over(co + ': hra běží', `document.getElementById('pauza').hidden && ladeni.hra.obr.cas > ${c}`); };
      const enter = async () => { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await klavesa('keyUp', 'Enter'); };
      const tukni = async i => { await js(`pad.buttons[${i}].pressed = true`); await cekej(80); await js(`pad.buttons[${i}].pressed = false`); await cekej(60); };
      const klik = async v => { const [x, y] = await js(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('${v}').getBoundingClientRect())`); for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
      const aktivni = id => `document.activeElement.id === '${id}'`;
      await drz('KeyP', 50); await stoji('P i při rozhledu'); await drz('KeyP', 50); await bezi('druhé P'); await over('rozhled pokračuje', 'ladeni.pohled.rozhlizi');
      await drz('Escape', 50); await cekej(1500); await over('Escape rozhled jen přeskočí', `!ladeni.pohled.rozhlizi && document.getElementById('pauza').hidden`);
      await drz('Escape', 50); await stoji('Escape'); await foto('90-pauza'); await over('vybrané je Pokračovat', aktivni('pokracuj'));
      await drz('ArrowDown', 50); await cekej(60); await over('šipka dolů vybere další', aktivni('znovu')); await drz('ArrowUp', 50); await cekej(60); await over('šipka nahoru zpátky', aktivni('pokracuj')); await sleduj(); await enter(); await bezi('Enter'); await over('Enter přitom neseká', `!bylo.includes('sek')`);
      await klik('#pozastav'); await stoji('tlačítko v rohu'); await rozmer(1180, 820); await cekej(300); await foto('91-pauza-velikost'); await rozmer(1440, 900); await klik('#pokracuj'); await bezi('kliknutí na Pokračovat');
      await js('bylo.length = 0'); await tukni(9); await stoji('Start'); await js('pad.axes[1] = 0.9'); await cekej(300); await js('pad.axes[1] = 0'); await cekej(60); await over('páčka posune jen o jedno', aktivni('znovu')); await js('pad.axes[1] = -0.9'); await cekej(80); await js('pad.axes[1] = 0'); await cekej(60);
      await tukni(0); await bezi('spodní tlačítko'); await over('a hrdina přitom neskočí', `!bylo.includes('skok')`); await tukni(9); await stoji('Start znovu'); await tukni(9); await bezi('Start zase pustí');
      await js(`dispatchEvent(new Event('blur'))`); await stoji('přepnutí jinam'); await drz('KeyP', 50); await bezi('po návratu');
      await rozmer(844, 390); await js(`document.body.dataset.ovladani = 'dotyk'`); await cekej(500); await foto('92-pauza-telefon-hra'); await klik('#pozastav'); await cekej(400); await foto('93-pauza-telefon'); await rozmer(1440, 900);
      await js(`globalThis.stara = true; document.getElementById('znovu').click()`); await cekej(500); for (let i = 0; i < 200 && !await js('!!globalThis.ladeni && !globalThis.stara'); i++) await cekej(100); await over('Začít znovu vede na výběr postavy', `!document.getElementById('vyber').hidden`);
    },
    async boj() { // celý souboj: hraje jednoduchý robot přes stejný vstup jako hráč
      const dal = `ladeni.hra.krkavcice`, f = n => foto(`8${n}-${POSTAVA}`);
      await mech(11, 0); await js(`(({ hra, pohled }) => { const { h, obr, krkavcice: k } = hra, p = obr.temeno, puvodni = hra.krok, V = h.poz.constructor, ja = new V(), kam = new V(); globalThis.stoj = false; globalThis.rady = new Set(); globalThis.mimo = {}; globalThis.snimku = 0;
        hra.krok = (dt, v) => { ja.copy(h.poz).applyMatrix4(p.inv); ja.y -= p.pul.y; const r = hra.ruka, dole = k.stav === 'omracena'; kam.set(dole ? k.poz.x : -3, 0, dole ? k.poz.z : 2);
          if (r.stav === 'miri' && r.cas > 0.9 && Math.abs(ja.x - r.x) < 4) kam.set(ja.x + (r.x > 8 ? -5 : 5), 0, ja.z);
          const d = Math.hypot(kam.x - ja.x, kam.z - ja.z), w = kam.sub(ja).setY(0).normalize().transformDirection(p.m), q = v.dopredu, jde = d > 1.6 && !stoj;
          const doVlny = Math.hypot(ja.x - k.vlna.poz.x, ja.z - k.vlna.poz.z) - k.vlna.r, skok = k.vlna.zije && doVlny > 0 && doVlny < 2.6;
          const blizko = hra.kostrci.some(o => o.zije && o.kolo && Math.hypot(o.poz.x - ja.x, o.poz.z - ja.z) < 2.2), kouleU = k.koule.zije && !k.koule.zpet && Math.hypot(k.koule.poz.x - ja.x, k.koule.poz.y - ja.y - 1, k.koule.poz.z - ja.z) < 2.4;
          puvodni(dt, { ...v, x: jde ? -q.z * w.x + q.x * w.z : 0, y: jde ? q.x * w.x + q.z * w.z : 0, skok: skok && h.stav === 'zem', drzi: skok || h.rych.y > 0, sek: !stoj && (kouleU || blizko || (dole && d < 2.4)) });
          if (hra.konec) globalThis.tKonec ??= performance.now(); rady.add(document.getElementById('rada').textContent);
          // Je Krkavčice i hrdina v záběru?
          if (!hra.konec && !['ceka', 'uvod'].includes(k.stav) && h.stav !== 'duch') { snimku++; for (const [kdo, b] of [['krkavcice', ja.copy(k.poz).setY(k.poz.y + p.pul.y + 2).applyMatrix4(p.m)], ['hrdina', kam.copy(h.poz).setY(h.poz.y + 1)]]) { b.project(pohled.kamera); if (Math.abs(b.x) > 0.97 || Math.abs(b.y) > 0.97 || b.z > 1) mimo[kdo] = (mimo[kdo] ?? 0) + 1; } } }; })(ladeni)`);
      await dokud(`${dal}.stav === 'uvod' && ${dal}.cas > 1.6`); await f('0-uvod');
      for (const kolo of [1, 2, 3]) {
        const v = `${dal}.kolo === ${kolo} && `;
        if (kolo === 3) { await dokud(v + `ladeni.hra.ruka.stav === 'miri' && ladeni.hra.ruka.cas > 1.2`, 20000); await f('3-pest'); }
        if (kolo === 2) { await dokud(v + `${dal}.vlna.zije && ${dal}.vlna.r > 6`, 20000); await f('2-vlna'); }
        await dokud(v + `${dal}.stav === 'kouzli' && ${dal}.utok === 'koule' && ${dal}.cas > 0.7`, 20000); await f(kolo + '-kouzli');
        await dokud(v + `${dal}.koule.zije && !${dal}.koule.zpet && ${dal}.cas > 0.9`, 20000); await f(kolo + '-koule');
        await dokud(v + `${dal}.koule.zpet`, 20000); await f(kolo + '-odpal');
        await dokud(v + `${dal}.stav === 'omracena' && ${dal}.cas > 0.6`, 20000); await f(kolo + '-omracena');
        await dokud(`!ladeni.hra.runy[${kolo - 1}].zije`, 20000); await cekej(250); await f(kolo + '-runa');
      }
      await over('třetí runa ukončí hru', 'ladeni.hra.konec && !ladeni.hra.prohra');
      await cekej(700); await f('4-zlom'); // zbytek filmu fotí scény konec a konec2
      await dokud('ladeni.hra.finale.cas > 2.5', 6000); await f('5-probuzeni'); await over('na výhru naváže film', `document.body.classList.contains('film')`);
      await drz('Escape', 50); await dokud(`!document.getElementById('panel').hidden`, 3000); await over('a po něm výsledek', `!document.getElementById('panel').hidden`); await cekej(300); await f('7-konec');
      console.log('souboj', await js('[ladeni.hra.cas.toFixed(0), "s, sily", ladeni.hra.sily, "pády", ladeni.hra.pady, "mimo záběr", JSON.stringify(mimo), "z", snimku].join(" ")')); console.log((await js('[...rady].join(" | ")')));
    },
  };
  await FOTKY[SCENA]();
  if (process.argv[3]) console.log(await js(process.argv[3]));
  console.log('fps:', await js(`new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)};f()})`));
  console.log('kreslení:', await js(`(async()=>{const i=ladeni.pohled.kresli.info;i.autoReset=false;const t0=ladeni.pohled.snimek;let ms=0,n=0;ladeni.pohled.snimek=d=>{const a=performance.now();t0.call(ladeni.pohled,d);ms+=performance.now()-a;n++};i.reset();await new Promise(r=>setTimeout(r,1000));ladeni.pohled.snimek=t0;i.autoReset=true;return (i.render.triangles/n/1e6).toFixed(2)+' M trojúhelníků, '+Math.round(i.render.calls/n)+' volání, '+(ms/n).toFixed(1)+' ms JS'})()`));
  console.log('chyby:', chyby.length ? chyby : 'žádné');
} finally { chrome.kill(); }
