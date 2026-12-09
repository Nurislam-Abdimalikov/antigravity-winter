// Сценарий промо-ролика. Каждая фраза озвучки (SEG) запускает свой эффект.
// Тайминги фраз приходят из ?seg=[[start,end],...] — их считает tools/promo/render.mjs по реальной озвучке.
(() => {
  const P = new URLSearchParams(location.search);
  const DEF = [[0, 0.6], [0.75, 2.9], [3.0, 3.8], [4.0, 5.6], [5.9, 8.1], [8.3, 10.6], [10.9, 13.6], [13.9, 17.6], [17.9, 19.6], [19.8, 22.8], [22.9, 25.4], [25.8, 27.2], [27.4, 29.2], [29.4, 30.8]];
  const SEG = JSON.parse(P.get('seg') || 'null') || DEF;
  const TOTAL = +(P.get('total') || SEG[SEG.length - 1][1] + 1.8);
  const DIG = JSON.parse(P.get('dig') || 'null') || [SEG[9][0], SEG[9][0] + 0.8, SEG[9][0] + 1.6];
  const CAPS = [null, 'Твой *Antigravity* до сих пор выглядит вот так?', 'Скучно.', 'Смотри, что я с ним *сделал*!', '_Снег_, который разлетается от *курсора*',
    '*Гирлянда*, сугробы — и даже *снеговики*', 'Агент думает — над окном _северное_ _сияние_', 'Свои *фото* и *видео* на фоне. Метель или _весна_', 'А ровно в *полночь* — обратный отсчёт…', null,
    'и настоящий *салют* прямо в редакторе', null, null, null];
  const $ = (id) => document.getElementById(id);
  const digit = $('digit'), cam = $('cam'), cap = $('cap'), slam = $('slam'), teaser = $('teaser'), flash = $('flash'), cursor = $('cursor'), ripple = $('ripple'), end = $('end'), think = $('think'), progress = $('progress');
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const back = (x) => { x = Math.min(1, Math.max(0, x)); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  window.__sfx = [];
  const sfx = (type, extra) => window.__sfx.push(Object.assign({ type, t: (performance.now() - T0) / 1000 }, extra || {}));

  let api, T0 = 0, started = false;
  const fired = new Set();
  const once = (key, fn) => { if (!fired.has(key)) { fired.add(key); fn(); } };
  const W = 540, H = 960;

  const CFG = { enabled: true, theme: true, snow: true, flakes: 170, mouse: true, clickBurst: true, piles: true, frost: true, icicles: true, background: '',
    backgroundOpacity: 0.34, backgroundBlur: 0, backgroundBlend: 'screen', slideshow: false, kenBurns: true, season: 'winter', weather: 'light', weatherCity: 'Москва',
    windMouse: true, dayNight: false, garland: true, garlandMode: 'twinkle', countdown: true, fireworks: true, snowman: true, countdownTz: 'local', fireworksSound: false,
    agentReact: true, sendVortex: true, typingFlakes: true, focusMode: false, fog: false, snowballs: true, sound: 'off', clickSound: false, hotkey: true, language: 'ru' };

  // --- субтитры: слова по одному, с акцентами *золотом* и _льдом_ ---
  let capSeg = -1, capWords = [];
  function setCaption(i) {
    if (capSeg === i) return; capSeg = i; cap.replaceChildren(); capWords = [];
    const text = CAPS[i]; if (!text) return;
    cap.style.top = i === 10 ? '74%' : '58%';
    for (const raw of text.split(' ')) {
      const w = document.createElement('span'); w.className = 'w';
      if (/^\*.*\*[,.…?!]?$/.test(raw)) { w.classList.add('gold'); w.textContent = raw.replace(/\*/g, ''); }
      else if (/^_.*_[,.…?!]?$/.test(raw)) { w.classList.add('ice'); w.textContent = raw.replace(/_/g, ''); }
      else w.textContent = raw;
      cap.appendChild(w); capWords.push(w);
    }
  }
  function drawCaption(t) {
    let i = SEG.findIndex(([a, b]) => t >= a - 0.05 && t < b + 0.35);
    if (i < 0 || !CAPS[i]) { cap.style.opacity = 0; return; }
    setCaption(i);
    const [a, b] = SEG[i], dur = Math.max(0.4, b - a), n = capWords.length;
    capWords.forEach((w, k) => {
      const at = a + (k / n) * dur * 0.8, p = (t - at) / 0.22;
      w.style.opacity = clamp01(p * 2);
      w.style.transform = `translateY(${(1 - ease(p)) * 14}px) scale(${0.7 + 0.3 * back(p)})`;
    });
    cap.style.opacity = t > b + 0.15 ? clamp01(1 - (t - b - 0.15) / 0.2) : 1;
  }

  // --- курсор ---
  let cx = W * 0.7, cy = H * 0.75, cursorOn = false;
  function moveCursor(x, y) {
    cx = x; cy = y;
    cursor.style.transform = `translate(${x - 4}px, ${y - 2}px)`;
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
  }
  function click(x, y, t) {
    window.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, bubbles: true }));
    ripple.style.left = x + 'px'; ripple.style.top = y + 'px'; ripple.dataset.t = t;
    sfx('pop');
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!started) return;
    const t = (performance.now() - T0) / 1000;
    const S = api._test.S, FW = api._test.FW;
    const s = (i) => SEG[i][0], e = (i) => SEG[i][1];
    progress.style.width = (clamp01(t / TOTAL) * 100) + '%';

    // 0 — СТОП
    const ps = (t - s(0)) / 0.35;
    slam.style.opacity = t < e(1) - 0.6 ? clamp01(ps * 3) : clamp01(1 - (t - (e(1) - 0.6)) / 0.25);
    const shake = t < s(0) + 0.5 ? Math.sin(t * 90) * 7 * (1 - clamp01((t - s(0)) / 0.5)) : 0;
    slam.style.transform = `translateX(${shake}px) scale(${2.2 - 1.2 * back(ps)})`;
    if (t >= s(0)) once('slam', () => sfx('slam'));
    teaser.style.opacity = t < s(8) ? clamp01((t - 0.5) / 0.25) : clamp01(1 - (t - s(8)) / 0.3);
    teaser.style.transform = `scale(${0.8 + 0.2 * back((t - 0.5) / 0.35)})`;

    // 1–2 — скучное окно, медленный наезд
    const after = t >= s(3) + 0.55;
    const z = after ? 1 : 1 + 0.07 * ease((t - s(1)) / (s(3) - s(1) + 0.6));
    cam.style.transform = `scale(${z})`;
    cam.style.filter = after ? 'none' : 'grayscale(.75) brightness(.8)';
    cursorOn = t >= s(2) && t < s(11);
    cursor.style.opacity = cursorOn ? clamp01((t - s(2)) / 0.3) : 0;
    if (t >= s(2) && t < s(3) + 0.5) moveCursor(W * 0.68 + Math.sin(t * 2.2) * 14, H * 0.7 + Math.cos(t * 1.7) * 10);

    // 3 — вспышка и включение зимы
    const fl = t - (s(3) + 0.5);
    flash.style.opacity = fl > -0.12 && fl < 0.5 ? (fl < 0 ? (fl + 0.12) / 0.12 * 0.85 : 0.85 * (1 - fl / 0.5)) : 0;
    if (fl >= 0) once('winter', () => {
      api.init(CFG); sfx('whoosh');
      for (let i = 0; i < 160; i++) S.parts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, ph: Math.random() * 6.28, rot: 0, vr: 0, o: 0.5 + Math.random() * 0.5, r: 0.6 + Math.random() * 2.3, s: 0.3 + Math.random() * 0.8 });
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, sp = 2 + Math.random() * 9; S.sparks.push({ x: W / 2, y: H * 0.45, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, dec: 0.012 + Math.random() * 0.01, size: 1 + Math.random() * 2.6, g: 0.05 }); }
    });

    // 4 — курсор разгоняет снег
    if (t >= s(4) - 0.3 && t < s(5)) {
      const k = clamp01((t - (s(4) - 0.3)) / (e(4) - s(4) + 0.3));
      moveCursor(W * (0.15 + 0.7 * k), H * (0.42 + 0.14 * Math.sin(k * Math.PI * 2.2)));
      if (k > 0.92) once('click1', () => click(cx, cy, t));
    }

    // 5 — сугробы и снеговики
    if (t >= s(5) - 0.2) once('piles', () => { for (let i = 0; i < S.pile.length; i++) S.pile[i] = Math.max(S.pile[i], 15 + 6 * Math.abs(Math.sin(i / 11))); });
    if (t >= s(5) + 0.4) once('sm1', () => { api._test.trySnowman(); sfx('pop'); });
    if (t >= s(5) + 1.2) once('sm2', () => { api._test.trySnowman(); sfx('pop'); });
    if (t >= s(5) && t < s(6)) { const k = clamp01((t - s(5)) / (e(5) - s(5))); moveCursor(W * (0.85 - 0.5 * k), H * (0.6 + 0.25 * ease(k))); }

    // 6 — агент думает: северное сияние
    const working = t >= s(6) - 0.2 && t < s(8) - 0.3;
    think.style.opacity = working ? 1 : 0;
    if (working) { S.agent.working = true; S.agent.quietWin = 0; S.agent.since = performance.now(); S.aurora = Math.min(2.6, 0.2 + (t - s(6) + 0.2) * 2); }
    else if (t >= s(8) - 0.3) once('stopAgent', () => { S.agent.since = performance.now(); S.agent.working = false; S.agent.busyWin = 0; });
    if (t >= s(6) && t < s(7)) { const k = clamp01((t - s(6)) / (e(6) - s(6))); moveCursor(W * (0.35 + 0.3 * k), H * (0.85 - 0.5 * ease(k))); }

    // 7 — свои фоны, метель, весна
    if (t >= s(7) - 0.1) once('bg', () => api.init(Object.assign({}, CFG, { backgroundOpacity: 0.62 })));
    const s7 = t - s(7), d7 = e(7) - s(7);
    if (s7 >= d7 * 0.28) once('spring', () => { api.init(Object.assign({}, CFG, { backgroundOpacity: 0.62, season: 'spring' })); sfx('whoosh'); });
    if (s7 >= d7 * 0.52) once('autumn', () => { api.init(Object.assign({}, CFG, { backgroundOpacity: 0.62, season: 'autumn' })); sfx('whoosh'); });
    if (s7 >= d7 * 0.76) once('blizz', () => { api.init(Object.assign({}, CFG, { backgroundOpacity: 0.62, weather: 'blizzard', flakes: 260 })); sfx('whoosh'); });
    if (t >= s(8) - 0.1) once('back', () => api.init(Object.assign({}, CFG, { backgroundOpacity: 0.4 })));
    if (t >= s(7) && t < s(8)) { const k = clamp01(s7 / d7); moveCursor(W * (0.6 + 0.25 * Math.sin(k * 5)), H * (0.4 + 0.1 * Math.cos(k * 4))); }

    // 8–9 — полночь: 3, 2, 1
    if (t >= s(9) - 0.05) once('count', () => { S.rehearsal = { end: performance.now() + (s(10) - s(9) + 0.05) * 1000 }; });
    // свои цифры 3-2-1 точно под голос
    let di = -1; DIG.forEach((dt, k) => { if (t >= dt) di = k; });
    if (di >= 0 && t < s(10)) {
      const dp = (t - DIG[di]) / 0.3; once('tick' + di, () => sfx('tick'));
      digit.textContent = String(3 - di); digit.style.opacity = clamp01(dp * 2);
      digit.style.transform = `scale(${2.4 - 1.4 * back(dp)})`; digit.style.filter = `blur(${(1 - clamp01(dp)) * 8}px)`;
    } else digit.style.opacity = 0;
    // ракета с «2027» взлетает во время отсчёта и раскрывается ровно в полночь
    if (t >= s(10) - 2.25) once('textRocket', () => FW.launch('text', '2027'));
    if (t >= s(10) && FW.show && !FW.show.__promo) { FW.show.__promo = true; FW.show.textDone = true; }

    // 10 — салют
    if (t >= s(10)) once('fw', () => { sfx('riser-end'); [0, 0.25, 0.5].forEach((dl, i) => setTimeout(() => FW.launch(['willow', 'peony', 'ring'][i]), dl * 1000)); });
    if (t >= s(10) && t < s(11)) { const z2 = 1 + 0.04 * ease((t - s(10)) / 1.5); cam.style.transform = `scale(${z2})`; }

    // 11+ — заставка
    const pe = (t - s(11)) / 0.5;
    end.style.opacity = clamp01(pe);
    if (t >= s(11)) once('end', () => sfx('end'));
    [...end.children].forEach((c, i) => { const p = (t - s(11) - 0.08 * i) / 0.45; c.style.opacity = clamp01(p * 1.5); c.style.transform = `translateY(${(1 - ease(p)) * 24}px) scale(${0.85 + 0.15 * back(p)})`; });
    const arrow = end.querySelector('.arrow'); if (t > s(11) + 1) arrow.style.transform = `translateY(${Math.abs(Math.sin((t - s(11)) * 4)) * 12}px)`;
    if (t >= s(11) + 0.2) once('endfw', () => { FW.launch('willow'); setTimeout(() => FW.launch('chrys'), 600); setTimeout(() => FW.launch('peony'), 1300); });

    // клик-рябь
    const rt = t - (+ripple.dataset.t || -9);
    ripple.style.opacity = rt >= 0 && rt < 0.5 ? 1 - rt / 0.5 : 0;
    ripple.style.transform = `scale(${0.4 + rt * 2.4})`;

    drawCaption(t);
  }

  async function boot() {
    api = window.__agyWinter;
    document.documentElement.classList.remove('agw-theme');
    api.ui.update({ cfg: Object.assign({}, CFG, { enabled: false }), items: [], selected: 'none', weather: { temp: -7, code: 73, wind: 9, isDay: false, geo: { name: 'Москва' } }, autostart: false });
    api.init(Object.assign({}, CFG, { enabled: false }));
    const buf = await (await fetch('/assets/backgrounds/winter-night.jpg')).arrayBuffer();
    const u = new Uint8Array(buf); let str = ''; for (let i = 0; i < u.length; i += 0x8000) str += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    api.beginMedia(); api.addChunk(btoa(str)); api.finishMedia('image/jpeg', 'image', 'promo');
    const FW = api._test.FW, burst = FW.burst.bind(FW), text = FW.text.bind(FW);
    FW.burst = (r) => { sfx('boom', { kind: r.type }); if (r.type === 'crackle') sfx('crackle', { delay: 1.1 }); return burst(r); };
    FW.text = (str2) => { sfx('boom', { kind: 'text' }); sfx('crackle', { delay: 1.5 }); return text(str2); };
    const launch = FW.launch.bind(FW); FW.launch = (...a) => { sfx('launch'); return launch(...a); };
    window.__promo = { start() { T0 = performance.now(); started = true; }, total: TOTAL, seg: SEG };
    window.__promoReady = true;
    requestAnimationFrame(frame);
  }
  boot();
})();
