// Рендер промо-ролика кадр за кадром (1080×1920, 30 fps) через Chrome без окна.
//   python3 -m http.server 8766 &            (из корня репозитория)
//   node tools/promo/render.mjs frames  [seg.json] [fps]    — все кадры в tools/promo/out/frames
//   node tools/promo/render.mjs stills  [seg.json] t1,t2,…  — стоп-кадры в tools/promo/out/still-*.jpg
// Время в странице подменяется «виртуальными часами»: каждый кадр — ровно 1/fps секунды,
// поэтому анимации идеально плавные, сколько бы ни длился снимок.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, process.env.OUTDIR || 'out');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9341;
const [mode = 'stills', segFile, arg3] = process.argv.slice(2);
const seg = segFile && existsSync(segFile) ? JSON.parse(readFileSync(segFile, 'utf8')) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const CLOCK = `(() => {
  let now = 0; const base = Date.now(); const RealDate = Date;
  window.__realTimeout = window.setTimeout.bind(window);
  const rafs = new Map(); let rid = 0; const timers = new Map(); let tid = 0;
  performance.now = () => now;
  Date.now = () => base + now;
  window.requestAnimationFrame = (cb) => { rafs.set(++rid, cb); return rid; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  window.setTimeout = (cb, ms, ...a) => { timers.set(++tid, { cb: () => (typeof cb === 'function' ? cb(...a) : 0), at: now + Math.max(0, +ms || 0), every: 0 }); return tid; };
  window.setInterval = (cb, ms, ...a) => { timers.set(++tid, { cb: () => cb(...a), at: now + Math.max(1, +ms || 1), every: Math.max(1, +ms || 1) }); return tid; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.__tick = (dt) => {
    const target = now + dt;
    for (let guard = 0; guard < 10000; guard++) {
      let best = null;
      for (const [id, t] of timers) if (t.at <= target && (!best || t.at < best[1].at)) best = [id, t];
      if (!best) break;
      const [id, t] = best; now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      try { t.cb(); } catch (e) { console.error(e); }
    }
    now = target;
    for (const f of document.querySelectorAll('iframe')) { try { if (f.contentWindow && f.contentWindow.__tick) f.contentWindow.__tick(dt); } catch (e) {} }
    const cbs = [...rafs.values()]; rafs.clear();
    for (const cb of cbs) { try { cb(now); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) { if (a.__vt0 === undefined) a.__vt0 = now; a.pause(); a.currentTime = now - a.__vt0; }
    return now;
  };
})();`;

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(HERE, '.chrome')}`, '--hide-scrollbars',
  '--mute-audio', '--force-device-scale-factor=2', '--window-size=540,960', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const wait = new Map();
for (let i = 0; i < 60 && !ws; i++) {
  try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find((x) => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch {}
  if (!ws) await sleep(200);
}
await new Promise((r) => ws.addEventListener('open', r));
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
const cdp = (method, params = {}) => new Promise((res, rej) => { const n = ++id; wait.set(n, (m) => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expr) => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500)); return r.result.value; };

await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: false });
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
const q = seg ? `?seg=${encodeURIComponent(JSON.stringify(seg.seg))}&total=${seg.total}&dig=${encodeURIComponent(JSON.stringify(seg.dig || null))}` : '';
const PAGE = process.env.PAGE || 'tools/promo/index.html';
await cdp('Page.navigate', { url: `http://127.0.0.1:8766/${PAGE}${q}` });
for (let i = 0; i < 600; i++) { await sleep(100); try { if (await js('!!window.__promoReady')) break; } catch {} }
await js('__tick(50); __tick(50); 0');
await js('window.__promo.start(); 0');
const total = await js('window.__promo.total');
const shot = async (file) => { const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 93 }); writeFileSync(file, Buffer.from(data, 'base64')); };

if (mode === 'stills') {
  const times = (arg3 || '1,3,5,7,9,12,15,19,22,24,27,30').split(',').map(Number);
  let t = 0;
  for (const target of times) { while (t < target) { await js('__tick(33.3333)'); t += 1 / 30; } await shot(join(OUT, `still-${String(target).padStart(5, '0')}.jpg`)); console.log('  ✓ кадр', target, 'с'); }
} else {
  const fps = +(arg3 || 30), dir = join(OUT, 'frames');
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const n = Math.ceil(total * fps), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await js(`__tick(${1000 / fps})`);
    await shot(join(dir, `f${String(i).padStart(5, '0')}.jpg`));
    if (i % 60 === 0) console.log(`  кадр ${i}/${n}  (${((Date.now() - t0) / 1000).toFixed(0)} с)`);
  }
  console.log('  ✓ кадров:', n);
}
writeFileSync(join(OUT, 'sfx.json'), JSON.stringify(await js('window.__sfx'), null, 1));
ws.close(); chrome.kill();
