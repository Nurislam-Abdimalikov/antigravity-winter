// Зимний Antigravity: подключается к главному процессу Antigravity при запуске через «Antigravity Winter».
// Файлы приложения не меняет. Следит за папкой ~/.antigravity-winter и применяет изменения сразу,
// включая правки этого файла (перезагружает себя без перезапуска Antigravity).
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { app, webContents, dialog, shell, nativeImage, BrowserWindow } = require('electron');

const DIR = path.join(os.homedir(), '.antigravity-winter');
const BG_DIR = path.join(DIR, 'background');
const CFG = path.join(DIR, 'config.json');
const WEATHER_FILE = path.join(DIR, 'weather.json');
const PLATFORM = process.platform;
const LAUNCH_AGENT = path.join(os.homedir(), 'Library', 'LaunchAgents', 'local.antigravity-winter.plist');
const LAUNCHER_APP = path.join(os.homedir(), 'Applications', 'Antigravity Winter.app');
const WIN_STARTUP = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Antigravity Winter.vbs');
const LINUX_AUTOSTART = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'antigravity-winter.desktop');
const TAG = '❄agw:';
const IMG = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.bmp': 'image/bmp' };
const VID = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm' };
const MAX_MEDIA = 300 * 1024 * 1024;

// все настройки: значение по умолчанию + что допустимо
const SCHEMA = {
  enabled: [true], theme: [true],
  snow: [true], flakes: [140, 0, 800], mouse: [true], clickBurst: [true], piles: [true],
  frost: [true], icicles: [true],
  background: [''], backgroundOpacity: [0.22, 0, 1], backgroundBlur: [0, 0, 30], backgroundBlend: ['screen', ['screen', 'normal', 'soft-light', 'overlay']],
  slideshow: [false], slideshowSeconds: [60, 5, 3600], kenBurns: [true],
  season: ['winter', ['auto', 'winter', 'spring', 'summer', 'autumn']],
  weather: ['light', ['light', 'blizzard', 'flakes', 'clear', 'real']],
  weatherCity: ['', 'text'], windMouse: [true], dayNight: [true],
  garland: [true], garlandMode: ['twinkle', ['twinkle', 'chase', 'steady']], countdown: [true], fireworks: [true], snowman: [true],
  countdownTz: ['local', 'tz'], fireworksSound: [true],
  agentReact: [true], sendVortex: [true], typingFlakes: [true], focusMode: [true],
  fog: [true], snowballs: [true],
  sound: ['off', ['off', 'wind', 'fire']], soundVolume: [0.35, 0, 1], clickSound: [false],
  hotkey: [true], language: ['auto', ['auto', 'ru', 'en']],
};
const DEFAULTS = Object.fromEntries(Object.entries(SCHEMA).map(([k, v]) => [k, v[0]]));
const PRESETS = {
  cozy: { snow: true, weather: 'light', flakes: 120, garland: true, garlandMode: 'twinkle', sound: 'fire', soundVolume: 0.3,
    backgroundOpacity: 0.3, backgroundBlur: 0, frost: true, icicles: true, piles: true, fog: true, focusMode: true },
  blizzard: { snow: true, weather: 'blizzard', flakes: 380, garland: false, sound: 'wind', soundVolume: 0.4,
    backgroundBlur: 4, frost: true, icicles: true, piles: true, fog: true },
  minimal: { snow: true, weather: 'light', flakes: 50, garland: false, sound: 'off', frost: false, icicles: false, piles: false,
    clickBurst: false, typingFlakes: false, fog: false, snowman: false, backgroundOpacity: 0.12 },
};

const MAIN_T = {
  ru: { pickTitle: 'Фон для зимнего Antigravity', pickBtn: 'Поставить фоном', media: 'Фото и видео', bigTitle: 'Файл больше 300 МБ',
    bigText: (n) => `Пропущено: ${n}. Выбери файл поменьше или сожми видео.` },
  en: { pickTitle: 'Background for Antigravity Winter', pickBtn: 'Set as background', media: 'Photos and videos', bigTitle: 'File is larger than 300 MB',
    bigText: (n) => `Skipped: ${n}. Pick a smaller file or compress the video.` },
};
function mainLang(cfg) {
  const l = (cfg && cfg.language) || 'auto';
  if (l === 'ru' || l === 'en') return l;
  let loc = ''; try { loc = app.getLocale(); } catch {}
  return /^(ru|be|uk|kk|ky|tg|uz)/i.test(loc) ? 'ru' : 'en';
}

function log(...a) {
  try { fs.appendFileSync(path.join(DIR, 'winter.log'), `${new Date().toISOString()} [main] ${a.join(' ')}\n`); } catch {}
}

// прошлую версию этого файла (если была) выключаем — новая займёт её место
if (global.__agyWinterMain && global.__agyWinterMain.dispose) {
  try { global.__agyWinterMain.dispose(); } catch (e) { log('dispose:', e.message); }
}

function clean(key, value) {
  const s = SCHEMA[key];
  if (!s || key === 'background') return undefined;
  const def = s[0];
  if (typeof def === 'boolean') return !!value;
  if (typeof def === 'number') { const v = Number(value); if (!Number.isFinite(v)) return undefined; return Math.min(s[2], Math.max(s[1], v)); }
  if (s[1] === 'text') return String(value ?? '').trim().slice(0, 60);
  if (s[1] === 'tz') return /^(local|[A-Za-z]+(\/[A-Za-z_+-]+){1,2})$/.test(String(value)) ? String(value) : undefined;
  if (Array.isArray(s[1])) return s[1].includes(value) ? value : undefined;
  return undefined;
}

let lastWritten = null;
function readConfig() {
  try { return Object.assign({}, DEFAULTS, JSON.parse(fs.readFileSync(CFG, 'utf8'))); }
  catch (e) { log('config.json не читается, беру настройки по умолчанию:', e.message); return Object.assign({}, DEFAULTS); }
}
function writeConfig(cfg) {
  const s = JSON.stringify(cfg, null, 2) + '\n';
  lastWritten = s;
  fs.writeFileSync(CFG, s);
}

// ---------- фоны ----------
const kindOf = (file) => { const e = path.extname(file).toLowerCase(); return IMG[e] ? 'image' : VID[e] ? 'video' : null; };
function listBackgrounds() {
  try {
    return fs.readdirSync(BG_DIR)
      .filter((n) => !n.startsWith('.') && kindOf(n))
      .map((n) => { const file = path.join(BG_DIR, n); const st = fs.statSync(file); return { name: n, file, kind: kindOf(n), mtime: st.mtimeMs, size: st.size }; })
      .sort((a, b) => b.mtime - a.mtime);
  } catch { return []; }
}
function selectedFile(cfg, items) {
  if (cfg.background === 'none') return null;
  if (cfg.background) {
    const f = cfg.background.replace(/^~(?=\/)/, os.homedir());
    if (fs.existsSync(f)) return f;
  }
  return items[0] ? items[0].file : null;
}
// слайд-шоу: какой файл показывать сейчас
const slide = { file: null, timer: null, seconds: 0 };
function currentFile(cfg) {
  const items = listBackgrounds();
  if (cfg.slideshow && cfg.background !== 'none' && items.length >= 2) {
    if (!slide.file || !items.some((i) => i.file === slide.file)) slide.file = selectedFile(cfg, items) || items[0].file;
    return slide.file;
  }
  slide.file = null;
  return selectedFile(cfg, items);
}
function mediaFor(file) {
  if (!file) return null;
  const ext = path.extname(file).toLowerCase();
  const mime = IMG[ext] || VID[ext];
  if (!mime) return null;
  let st; try { st = fs.statSync(file); } catch { return null; }
  if (st.size > MAX_MEDIA) { log('фон: файл больше 300 МБ, пропускаю', file); return null; }
  return { file, mime, kind: VID[ext] ? 'video' : 'image', key: `${file}:${st.mtimeMs}:${st.size}` };
}
const findBackground = (cfg) => mediaFor(currentFile(cfg));

function syncSlideshow(cfg) {
  const want = cfg.enabled !== false && cfg.slideshow && listBackgrounds().length >= 2 ? Math.round(cfg.slideshowSeconds) : 0;
  if (want === slide.seconds && (want === 0 || slide.timer)) return;
  clearInterval(slide.timer); slide.timer = null; slide.seconds = want;
  if (!want) return;
  slide.timer = setInterval(() => {
    const items = listBackgrounds();
    if (items.length < 2) return;
    const i = items.findIndex((x) => x.file === slide.file);
    slide.file = items[(i + 1) % items.length].file;
    applyAll('slideshow').catch((e) => log('слайд-шоу:', e.message));
  }, want * 1000);
}

function isHub(wc) {
  try {
    if (!wc || wc.isDestroyed() || wc.getType() !== 'window') return false;
    const u = new URL(wc.getURL());
    return (u.protocol === 'https:' || u.protocol === 'http:') && (u.hostname === '127.0.0.1' || u.hostname === 'localhost');
  } catch { return false; }
}
const hubs = () => webContents.getAllWebContents().filter(isHub);

// ---------- погода (Open-Meteo, только если в панели указан город) ----------
let weather = null;
try { weather = JSON.parse(fs.readFileSync(WEATHER_FILE, 'utf8')); } catch {}
let weatherTimer = null;
async function refreshWeather(force) {
  const cfg = readConfig();
  const city = (cfg.weatherCity || '').trim();
  if (!city) { weather = null; return; }
  if (!force && weather && weather.query === city && Date.now() - weather.at < 14 * 60 * 1000) return;
  try {
    let geo = weather && weather.query === city ? weather.geo : null;
    if (!geo) {
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name=${encodeURIComponent(city)}`);
      const j = await r.json();
      if (!j.results || !j.results[0]) { weather = { query: city, error: 'not-found', at: Date.now() }; return; }
      const g = j.results[0];
      geo = { lat: g.latitude, lon: g.longitude, name: g.name };
    }
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day`);
    const j = await r.json();
    const c = j.current || {};
    weather = { query: city, geo, at: Date.now(), temp: c.temperature_2m, code: c.weather_code, wind: c.wind_speed_10m, isDay: c.is_day === 1 };
    fs.writeFileSync(WEATHER_FILE, JSON.stringify(weather));
    log('погода:', geo.name, `${c.temperature_2m}°`, 'код', c.weather_code);
  } catch (e) { log('погода не загрузилась:', e.message); }
}
function startWeatherTimer() {
  clearInterval(weatherTimer);
  weatherTimer = setInterval(() => refreshWeather(false).then(() => applyAll('weather')).catch(() => {}), 15 * 60 * 1000);
}

// ---------- автозапуск ----------
const autostartFile = () => (PLATFORM === 'win32' ? WIN_STARTUP : PLATFORM === 'linux' ? LINUX_AUTOSTART : LAUNCH_AGENT);
const autostartOn = () => fs.existsSync(autostartFile());
function setAutostart(on) {
  const file = autostartFile();
  if (!on) { try { fs.unlinkSync(file); } catch {} log('автозапуск выключен'); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (PLATFORM === 'win32') {
    // тот же скрытый запуск, что и у ярлыка; UTF-16 — чтобы путь с кириллицей не сломался
    const vbs = fs.readFileSync(path.join(DIR, 'launcher.vbs'));
    fs.writeFileSync(file, vbs);
  } else if (PLATFORM === 'linux') {
    fs.writeFileSync(file, `[Desktop Entry]
Type=Application
Name=Antigravity Winter
Comment=Antigravity с зимним режимом
Exec=bash "${path.join(DIR, 'launch.sh')}" start
Icon=antigravity
X-GNOME-Autostart-enabled=true
`);
  } else {
    fs.writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.antigravity-winter</string>
  <key>ProgramArguments</key>
  <array><string>/usr/bin/open</string><string>-a</string><string>${LAUNCHER_APP}</string></array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
`);
  }
  log('автозапуск включён:', file);
}

// ---------- миниатюры для панели ----------
const thumbCache = new Map();
async function thumbOf(it) {
  const key = `${it.file}:${it.mtime}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  let b64 = null;
  try {
    const img = await nativeImage.createThumbnailFromPath(it.file, { width: 240, height: 150 });
    if (!img.isEmpty()) b64 = img.toPNG().toString('base64');
  } catch {}
  if (!b64 && it.kind === 'image') {
    try { const img = nativeImage.createFromPath(it.file); if (!img.isEmpty()) b64 = img.resize({ width: 240 }).toPNG().toString('base64'); } catch {}
  }
  thumbCache.set(key, b64);
  return b64;
}
async function buildState() {
  const cfg = readConfig();
  const items = listBackgrounds();
  const sel = selectedFile(cfg, items);
  const out = [];
  for (const it of items) out.push({ name: it.name, kind: it.kind, thumb: await thumbOf(it) });
  const selected = cfg.background === 'none' ? 'none' : (sel && path.dirname(sel) === BG_DIR ? path.basename(sel) : (sel ? 'custom' : 'none'));
  const w = weather && cfg.weatherCity && weather.query === cfg.weatherCity.trim() ? weather : null;
  return { cfg, items: out, selected, weather: w, autostart: autostartOn() };
}
async function pushState(wc, state) {
  state = state || await buildState();
  await wc.executeJavaScript(`window.__agyWinter && window.__agyWinter.ui && window.__agyWinter.ui.update(${JSON.stringify(state)})`);
}

// ---------- доставка фона в окно (с кэшем в окне — слайд-шоу не гоняет файлы заново) ----------
async function sendMedia(wc, bg) {
  if (!bg) { await wc.executeJavaScript('window.__agyWinter.clearMedia()'); return; }
  const status = await wc.executeJavaScript(`window.__agyWinter.useMedia(${JSON.stringify(bg.key)})`);
  if (status === 'shown') return;
  const data = fs.readFileSync(bg.file);
  await wc.executeJavaScript('window.__agyWinter.beginMedia()');
  const CH = 3 * 1024 * 1024;
  for (let i = 0; i < data.length; i += CH) {
    await wc.executeJavaScript(`window.__agyWinter.addChunk(${JSON.stringify(data.subarray(i, i + CH).toString('base64'))})`);
  }
  await wc.executeJavaScript(`window.__agyWinter.finishMedia(${JSON.stringify(bg.mime)}, ${JSON.stringify(bg.kind)}, ${JSON.stringify(bg.key)})`);
  log('фон загружен в окно:', path.basename(bg.file), `${Math.round(data.length / 1024)} КБ`);
}

async function probe(wc) {
  const code = `(() => ({ url: location.origin + location.pathname, htmlClass: document.documentElement.className,
    winter: window.__agyWinter ? window.__agyWinter.status() : null }))()`;
  try { fs.writeFileSync(path.join(DIR, 'debug.json'), JSON.stringify(await wc.executeJavaScript(code), null, 2)); }
  catch (e) { log('проба не удалась:', e.message); }
}

// ---------- внедрение в окно ----------
const cssKeys = new WeakMap();
const busy = new WeakMap();
async function inject(wc, why) {
  if (!isHub(wc)) return;
  if (busy.get(wc)) { busy.set(wc, 'again'); return; }
  busy.set(wc, true);
  try {
    const cfg = readConfig();
    const css = fs.readFileSync(path.join(DIR, 'winter.css'), 'utf8');
    const js = fs.readFileSync(path.join(DIR, 'winter-renderer.js'), 'utf8');
    const oldKey = cssKeys.get(wc);
    if (oldKey) { try { await wc.removeInsertedCSS(oldKey); } catch {} }
    cssKeys.set(wc, await wc.insertCSS(css, { cssOrigin: 'author' }));
    await wc.executeJavaScript(js);
    const state = await buildState();
    await pushState(wc, state);
    const res = await wc.executeJavaScript(`window.__agyWinter.init(${JSON.stringify(cfg)})`);
    await sendMedia(wc, cfg.enabled !== false ? findBackground(cfg) : null);
    log(`окно ${wc.id}: ${why} -> ${res}`);
  } catch (e) {
    log(`окно ${wc.id}: ошибка (${why}):`, e && e.stack || e);
  } finally {
    const again = busy.get(wc) === 'again';
    busy.delete(wc);
    if (again) inject(wc, 'again');
  }
}

// применить настройки и фон без пересборки слоя (снег и сугробы не сбрасываются)
async function applyAll(why) {
  const cfg = readConfig();
  syncSlideshow(cfg);
  const bg = cfg.enabled !== false ? findBackground(cfg) : null;
  const state = await buildState();
  for (const wc of hubs()) {
    try {
      const has = await wc.executeJavaScript('!!(window.__agyWinter && window.__agyWinter.ui)');
      if (!has) { inject(wc, why); continue; }
      await pushState(wc, state);
      await wc.executeJavaScript(`window.__agyWinter.init(${JSON.stringify(cfg)})`);
      await sendMedia(wc, bg);
    } catch (e) { log(`окно ${wc.id}: применить (${why}) не удалось:`, e.message); }
  }
}
function reinjectAll(why) { syncSlideshow(readConfig()); for (const wc of hubs()) inject(wc, why); }

// ---------- команды из панели ----------
function uniqueName(name) {
  const ext = path.extname(name), base = path.basename(name, ext).replace(/[^\p{L}\p{N}._ -]+/gu, '_').slice(0, 60) || 'background';
  let n = `${base}${ext.toLowerCase()}`, i = 2;
  while (fs.existsSync(path.join(BG_DIR, n))) n = `${base}-${i++}${ext.toLowerCase()}`;
  return n;
}
async function handleMessage(wc, msg) {
  const cfg = readConfig();
  switch (msg.type) {
    case 'hello':
      await pushState(wc);
      return;
    case 'set': {
      const v = clean(msg.key, msg.value);
      if (v === undefined) return;
      const cityChanged = msg.key === 'weatherCity' && v !== cfg.weatherCity;
      cfg[msg.key] = v;
      writeConfig(cfg);
      if (cityChanged || (msg.key === 'weather' && v === 'real')) await refreshWeather(cityChanged);
      await applyAll('panel');
      return;
    }
    case 'preset': {
      const p = PRESETS[msg.name];
      if (!p) return;
      Object.assign(cfg, p);
      writeConfig(cfg);
      log('пресет:', msg.name);
      await applyAll('panel');
      return;
    }
    case 'select': {
      if (msg.name === 'none') cfg.background = 'none';
      else {
        const f = path.join(BG_DIR, path.basename(String(msg.name)));
        if (!fs.existsSync(f)) return;
        cfg.background = f;
        slide.file = f;
      }
      writeConfig(cfg);
      await applyAll('panel');
      return;
    }
    case 'pick': {
      const win = BrowserWindow.fromWebContents(wc);
      const L = MAIN_T[mainLang(cfg)];
      const res = await dialog.showOpenDialog(win, {
        title: L.pickTitle,
        buttonLabel: L.pickBtn,
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: L.media, extensions: [...Object.keys(IMG), ...Object.keys(VID)].map((e) => e.slice(1)) }],
      });
      if (res.canceled || !res.filePaths.length) return;
      fs.mkdirSync(BG_DIR, { recursive: true });
      let last = null; const tooBig = [];
      for (const src of res.filePaths) {
        if (!kindOf(src)) continue;
        if (fs.statSync(src).size > MAX_MEDIA) { tooBig.push(path.basename(src)); continue; }
        const dest = path.join(BG_DIR, uniqueName(path.basename(src)));
        fs.copyFileSync(src, dest);
        last = dest;
        log('новый фон:', path.basename(dest));
      }
      if (tooBig.length) await dialog.showMessageBox(win, { type: 'warning', message: L.bigTitle, detail: L.bigText(tooBig.join(', ')) });
      if (!last) return;
      cfg.background = last; slide.file = last;
      writeConfig(cfg);
      await applyAll('panel');
      return;
    }
    case 'remove': {
      const f = path.join(BG_DIR, path.basename(String(msg.name)));
      if (!fs.existsSync(f)) return;
      await shell.trashItem(f);
      if (cfg.background === f) { cfg.background = ''; writeConfig(cfg); }
      log('фон убран в корзину:', path.basename(f));
      await applyAll('panel');
      return;
    }
    case 'openFolder':
      fs.mkdirSync(BG_DIR, { recursive: true });
      shell.openPath(BG_DIR);
      return;
    case 'autostart':
      setAutostart(!!msg.on);
      await applyAll('panel');
      return;
    case 'weatherRefresh':
      await refreshWeather(true);
      await applyAll('weather');
      return;
  }
}

// ---------- подписки на окна ----------
const hooks = new Map();
function hook(wc) {
  if (hooks.has(wc)) return;
  const dom = () => inject(wc, 'dom-ready');
  const con = (e, _level, message) => {
    const m = (e && typeof e.message === 'string') ? e.message : message;
    if (typeof m !== 'string' || !m.startsWith(TAG) || !isHub(wc)) return;
    let msg; try { msg = JSON.parse(m.slice(TAG.length)); } catch { return; }
    if (msg.type === 'log') { log('[окно]', String(msg.text).slice(0, 300)); return; }
    handleMessage(wc, msg).catch((err) => log('команда', msg.type, 'не выполнена:', err && err.stack || err));
  };
  const gone = () => hooks.delete(wc);
  wc.on('dom-ready', dom);
  wc.on('console-message', con);
  wc.once('destroyed', gone);
  hooks.set(wc, { dom, con, gone });
  if (!wc.isLoading()) inject(wc, 'existing');
}
const onCreated = (_e, wc) => hook(wc);
app.on('web-contents-created', onCreated);
for (const wc of webContents.getAllWebContents()) hook(wc);

// ---------- снимок окна для проверки: создай файл capture.request ----------
async function capture() {
  const req = path.join(DIR, 'capture.request');
  if (!fs.existsSync(req)) return;
  try { fs.unlinkSync(req); } catch {}
  for (const wc of hubs()) {
    try { const img = await wc.capturePage(); fs.writeFileSync(path.join(DIR, `shot-${wc.id}.png`), img.toPNG()); await probe(wc); }
    catch (e) { log('снимок не удался:', e.message); }
  }
}

// ---------- отладка: probe.request -> выполняет probe.js в окне, ответ в probe-result.json ----------
async function runProbe() {
  const req = path.join(DIR, 'probe.request');
  if (!fs.existsSync(req)) return;
  try { fs.unlinkSync(req); } catch {}
  let code; try { code = fs.readFileSync(path.join(DIR, 'probe.js'), 'utf8'); } catch { return; }
  const out = [];
  for (const wc of hubs()) {
    try { out.push(await wc.executeJavaScript(code)); } catch (e) { out.push({ error: e.message }); }
  }
  fs.writeFileSync(path.join(DIR, 'probe-result.json'), JSON.stringify(out, null, 2));
}

// ---------- слежение за файлами ----------
let timer = null;
const pending = new Set();
function schedule(what) {
  pending.add(what);
  clearTimeout(timer);
  timer = setTimeout(() => {
    const p = new Set(pending); pending.clear();
    if (p.has('self')) { reloadSelf(); return; }
    if (p.has('reinject')) reinjectAll('files changed');
    else if (p.has('apply')) applyAll('files changed');
  }, 350);
}
function reloadSelf() {
  log('winter-main.js изменён — перезагружаю');
  try { delete require.cache[require.resolve(__filename)]; require(__filename); }
  catch (e) { log('перезагрузка не удалась:', e && e.stack || e); }
}
const IGNORE = new Set(['debug.json', 'probe.js', 'probe-result.json', 'weather.json', 'README.txt']);
const onDirChange = (_t, name) => {
  if (!name) return;
  if (name === 'capture.request') { capture(); return; }
  if (name === 'probe.request') { runProbe(); return; }
  if (IGNORE.has(name) || name.endsWith('.log') || name.endsWith('.png') || name.startsWith('.')) return;
  if (name === 'winter-main.js') return schedule('self');
  if (name === 'winter.css' || name === 'winter-renderer.js') return schedule('reinject');
  if (name === 'config.json') {
    let s = null; try { s = fs.readFileSync(CFG, 'utf8'); } catch {}
    if (s !== null && s === lastWritten) return;
    return schedule('apply');
  }
};
try { fs.mkdirSync(BG_DIR, { recursive: true }); } catch {}
const watchers = [fs.watch(DIR, onDirChange), fs.watch(BG_DIR, () => schedule('apply'))];
try { fs.writeFileSync(path.join(DIR, '.injected-pid'), String(process.pid)); } catch {}
startWeatherTimer();

function dispose() {
  clearTimeout(timer);
  clearInterval(slide.timer);
  clearInterval(weatherTimer);
  app.off('web-contents-created', onCreated);
  for (const [wc, h] of hooks) {
    if (wc.isDestroyed()) continue;
    wc.off('dom-ready', h.dom); wc.off('console-message', h.con); wc.off('destroyed', h.gone);
  }
  hooks.clear();
  for (const w of watchers) { try { w.close(); } catch {} }
}

global.__agyWinterMain = { reinjectAll, applyAll, dispose };
log('подключено к Antigravity, pid', process.pid, 'Electron', process.versions.electron);
refreshWeather(false).finally(() => reinjectAll('main loaded'));
