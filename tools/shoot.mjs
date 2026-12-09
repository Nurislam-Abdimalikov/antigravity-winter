// Снимает скриншоты и кадры для README с демо-страницы (docs/index.html) через Chrome без окна.
// Запуск:  python3 -m http.server 8765 --directory docs &   затем   node tools/shoot.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let OUT = join(ROOT, 'assets', 'screens');
let LANG = 'ru';
let FRAMES = join(ROOT, 'tools', 'frames');
const URL0 = 'http://127.0.0.1:8765/';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = join(ROOT, 'tools', '.chrome-profile');
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });

let ws, id = 0; const wait = new Map();
async function connect() {
  for (let i = 0; i < 50; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find((t) => t.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {}
    await sleep(200);
  }
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
}
const cdp = (method, params = {}) => new Promise((res, rej) => { const n = ++id; wait.set(n, (m) => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expr) => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
async function open(w, h, scale, cfg = {}) {
  await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
  await cdp('Page.navigate', { url: URL0 + '?lang=' + LANG + '&cfg=' + encodeURIComponent(JSON.stringify(cfg)) });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await js('!!window.__demoReady')) break; } catch {} }
}
async function shot(name, clip, quality = 90) {
  const p = { format: 'jpeg', quality, captureBeyondViewport: false };
  if (clip) p.clip = Object.assign({ scale: 1 }, clip);
  const { data } = await cdp('Page.captureScreenshot', p);
  writeFileSync(join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
}
const T = 'window.__agyWinter._test';

await connect();
await cdp('Page.enable'); await cdp('Runtime.enable');

for (const lang of (process.argv[2] || 'ru,en').split(',')) {
LANG = lang;
OUT = lang === 'ru' ? join(ROOT, 'assets', 'screens') : join(ROOT, 'assets', 'screens', lang);
FRAMES = join(ROOT, 'tools', 'frames', lang);
mkdirSync(OUT, { recursive: true });
console.log('— язык:', lang);

// 1. Главный кадр: снег, гирлянда, сугробы, плашка и салют
await open(1440, 900, 2);
await js(`(() => { const S = ${T}.S; for (let i = 0; i < S.pile.length; i++) S.pile[i] = 8 + 6 * Math.abs(Math.sin(i / 9)); })()`);
await sleep(5000);
await js(`(() => { const F = ${T}.FW; ['willow','peony','ring','chrys'].forEach((t, i) => setTimeout(() => F.launch(t), i * 260)); })()`);
await sleep(2900);
await shot('hero.jpg');

// 2. Панель настроек
await open(1440, 900, 2);
await sleep(1500);
await js(`document.querySelector('#agy-winter-ui .agw-btn').click()`);
await sleep(900);
const pr = await js(`(() => { const r = document.querySelector('#agy-winter-ui .agw-panel').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 860) }; })()`);
await shot('panel.jpg', { x: Math.max(0, pr.x - 12), y: Math.max(0, pr.y - 40), width: pr.width + 24, height: pr.height + 52 });

// 3. Плашка отсчёта в верхней панели
const cr = await js(`(() => { const r = document.querySelector('#agy-winter-ui .agw-chip').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
await js(`document.querySelector('#agy-winter-ui .agw-btn').click()`);
await sleep(600);
await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 3, mobile: false });
await sleep(400);
await shot('chip.jpg', { x: cr.x - 14, y: Math.max(0, cr.y - 8), width: cr.width + 28, height: cr.height + 16 }, 95);

// 4. Новый год: обратный отсчёт и «2027» из искр
await open(1440, 900, 2);
await sleep(1200);
await js(`${T}.S.rehearsal = { end: performance.now() + 3600 }`);
await sleep(2300);
await shot('countdown.jpg');
await sleep(5800);
await shot('newyear.jpg');

// 5. Сезоны и погода
const seasons = [['winter', { weather: 'flakes' }], ['spring', {}], ['summer', {}], ['autumn', {}]];
for (const [s, extra] of seasons) {
  await open(1440, 900, 1.5, Object.assign({ season: s, garland: s === 'winter', fog: false }, extra));
  await sleep(4500);
  await shot(`season-${s}.jpg`, { x: 340, y: 44, width: 1088, height: 600 }, 86);
}

// 6. Кадры для GIF: салют с «2027»
rmSync(FRAMES, { recursive: true, force: true }); mkdirSync(FRAMES, { recursive: true });
await open(1100, 690, 1, { flakes: 130 });
await sleep(2500);
await js(`${T}.FW.start('mini', 30, '2027')`);
const t0 = Date.now(); let n = 0;
while (Date.now() - t0 < 9500) {
  const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  writeFileSync(join(FRAMES, `f${String(n++).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
}
console.log('  ✓ кадров для GIF:', n, 'за', ((Date.now() - t0) / 1000).toFixed(1), 'с');
writeFileSync(join(FRAMES, 'fps.txt'), String(n / ((Date.now() - t0) / 1000)));
}

ws.close(); chrome.kill();
