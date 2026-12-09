// Antigravity Winter — промо v2. Вся анимация считается от времени t (секунды), привязанного к фразам озвучки.
(() => {
  const P = new URLSearchParams(location.search);
  const SEG = JSON.parse(P.get('seg') || 'null') || [[0.10, 0.77], [1.10, 3.53], [3.87, 4.54], [4.86, 6.29], [6.58, 8.62], [8.83, 11.51], [11.92, 14.52], [14.85, 18.80], [19.15, 21.28], [21.73, 23.69], [24.07, 26.58], [26.98, 28.57], [28.88, 30.74], [30.93, 32.02]];
  const DIG = JSON.parse(P.get('dig') || 'null') || [21.73, 22.45, 23.28];
  const TOTAL = +(P.get('total') || 33.6);
  const s = (i) => SEG[i][0], e = (i) => SEG[i][1];
  const W = 540, H = 960, DPR = 2;
  const $ = (id) => document.getElementById(id);

  // ---------- математика движения ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const eOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
  const eOut5 = (k) => 1 - Math.pow(1 - clamp(k), 5);
  const eIn = (k) => Math.pow(clamp(k), 3);
  const eInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  const eExpIn = (k) => (clamp(k) === 0 ? 0 : Math.pow(2, 10 * clamp(k) - 10));
  const eBack = (k) => { k = clamp(k); const c = 1.8; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const R = (a, b) => a + rnd() * (b - a);

  window.__sfx = [];
  let T = 0;
  const sfx = (type, extra) => window.__sfx.push(Object.assign({ type, t: T }, extra || {}));
  const fired = new Set();
  const once = (k, fn) => { if (!fired.has(k)) { fired.add(k); fn(); } };

  // ---------- тряска камеры ----------
  const kicks = [];
  const kick = (amp, decay = 7) => kicks.push({ t0: T, amp, decay });
  const shakeAt = (t) => { let x = 0, y = 0, r = 0;
    for (const k of kicks) { const d = t - k.t0; if (d < 0 || d > 1.5) continue; const a = k.amp * Math.exp(-d * k.decay);
      x += a * Math.sin(d * 63 + k.t0 * 7); y += a * Math.cos(d * 71 + k.t0 * 3); r += a * 0.08 * Math.sin(d * 41); }
    return { x, y, r }; };

  // ---------- холсты ----------
  const cv = (id) => { const c = $(id); c.width = W * DPR; c.height = H * DPR; const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); return g; };
  const gs = cv('sky'), gb = cv('snowBack'), gf = cv('snowFront');
  const stars = Array.from({ length: 170 }, () => ({ x: R(0, W), y: R(0, H * 0.7), r: R(0.3, 1.3), ph: R(0, 6.28), sp: R(0.8, 2.4) }));
  const bokeh = Array.from({ length: 28 }, () => ({ x: R(-20, W + 20), y: R(0, H), r: R(10, 46), vx: R(-0.06, 0.06), vy: R(-0.12, -0.02), hue: [42, 200, 190, 320, 38][Math.floor(R(0, 5))], a: R(0.05, 0.16) }));
  const sprite = (r, soft) => { const c = document.createElement('canvas'); c.width = c.height = r * 4; const g = c.getContext('2d');
    const gr = g.createRadialGradient(r * 2, r * 2, 0, r * 2, r * 2, r * 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(soft, 'rgba(240,248,255,.55)'); gr.addColorStop(1, 'rgba(230,245,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, r * 4, r * 4); return c; };
  const SOFT = sprite(32, 0.25), DOT = sprite(8, 0.55);

  function drawSky(t, st) {
    const g = gs;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const dull = g.createLinearGradient(0, 0, 0, H); dull.addColorStop(0, '#1d1f23'); dull.addColorStop(1, '#121315');
    g.fillStyle = dull; g.fillRect(0, 0, W, H);
    if (st.night > 0) {
      g.globalAlpha = st.night;
      const n = g.createLinearGradient(0, 0, 0, H); n.addColorStop(0, '#02060f'); n.addColorStop(0.45, '#071733'); n.addColorStop(0.8, '#0d2850'); n.addColorStop(1, '#123462');
      g.fillStyle = n; g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, H * 0.75); glow.addColorStop(0, 'rgba(90,150,255,.35)'); glow.addColorStop(1, 'rgba(90,150,255,0)');
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      for (const s0 of stars) { const a = (0.35 + 0.55 * Math.max(0, Math.sin(t * s0.sp + s0.ph))) * st.night; g.globalAlpha = a; g.drawImage(DOT, s0.x - s0.r * 2, s0.y - s0.r * 2, s0.r * 4, s0.r * 4); }
      if (st.aur > 0.01) {
        g.globalCompositeOperation = 'lighter';
        const bands = [[0.16, 150, 0], [0.23, 120, 2.1], [0.30, 100, 4.2]];
        bands.forEach(([yy, hh, ph], k) => {
          for (let x = -4; x < W + 4; x += 3) {
            const y0 = H * yy + Math.sin(x / 85 + t * 0.55 + ph) * 34 + Math.sin(x / 31 - t * 0.9 + k) * 9;
            const hgt = hh + 70 * Math.sin(x / 57 + t * 0.7 + ph);
            const hue = 150 + 120 * (x / W) + 25 * Math.sin(t * 0.3 + k);
            const a = st.aur * (0.16 + 0.1 * Math.sin(x / 40 + t * 1.3 + ph)) * st.night;
            const gr = g.createLinearGradient(0, y0 - hgt * 0.25, 0, y0 + hgt);
            gr.addColorStop(0, `hsla(${hue},95%,65%,0)`); gr.addColorStop(0.2, `hsla(${hue},95%,68%,${a})`); gr.addColorStop(1, `hsla(${hue + 30},90%,60%,0)`);
            g.fillStyle = gr; g.globalAlpha = 1; g.fillRect(x, y0 - hgt * 0.25, 3.2, hgt * 1.25);
          }
        });
        g.globalCompositeOperation = 'source-over';
      }
      if (st.bokeh > 0) {
        g.globalCompositeOperation = 'lighter';
        for (const b of bokeh) {
          b.x += b.vx; b.y += b.vy; if (b.y < -60) b.y = H + 60;
          const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); gr.addColorStop(0, `hsla(${b.hue},90%,70%,${b.a * st.bokeh})`); gr.addColorStop(0.7, `hsla(${b.hue},90%,65%,${b.a * 0.5 * st.bokeh})`); gr.addColorStop(1, `hsla(${b.hue},90%,60%,0)`);
          g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
      }
    }
    g.globalAlpha = 1;
  }

  // снег в глубине: дальний слой за окном, крупные размытые хлопья перед камерой, «гиперпространство» на превращении
  const back = Array.from({ length: 190 }, () => ({ x: R(0, W), y: R(0, H), r: R(0.6, 1.9), sp: R(0.35, 1.0), ph: R(0, 6.28) }));
  const fore = Array.from({ length: 16 }, () => ({ x: R(0, W), y: R(0, H), r: R(7, 19), sp: R(1.4, 2.8), ph: R(0, 6.28) }));
  let warp = [];
  function drawSnow(t, st) {
    gb.clearRect(0, 0, W, H); gf.clearRect(0, 0, W, H);
    const wind = st.wind || 0;
    if (st.snow > 0) {
      for (const p of back) { p.y += p.sp; p.x += Math.sin(t * 0.9 + p.ph) * 0.25 + wind * p.sp; if (p.y > H + 4) { p.y = -4; p.x = R(0, W); } if (p.x > W + 4) p.x = -4; if (p.x < -4) p.x = W + 4;
        gb.globalAlpha = 0.75 * st.snow; gb.drawImage(DOT, p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4); }
      for (const p of fore) { p.y += p.sp; p.x += Math.sin(t * 0.7 + p.ph) * 0.5 + wind * p.sp * 1.6; if (p.y > H + 40) { p.y = -40; p.x = R(0, W); } if (p.x > W + 40) p.x = -40; if (p.x < -40) p.x = W + 40;
        gf.globalAlpha = 0.5 * st.snow * st.fore; gf.drawImage(SOFT, p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4); }
    }
    if (warp.length) {
      gf.globalCompositeOperation = 'lighter';
      for (let i = warp.length - 1; i >= 0; i--) {
        const p = warp[i]; p.z -= p.v; if (p.z <= 0.04) { warp.splice(i, 1); continue; }
        const x = W / 2 + p.dx / p.z, y = H * 0.46 + p.dy / p.z, r = p.r / p.z, a = clamp((1 - p.z) * 1.4) * clamp(p.z * 6);
        if (x < -80 || x > W + 80 || y < -80 || y > H + 80) { warp.splice(i, 1); continue; }
        const px = W / 2 + p.dx / (p.z + p.v * 3), py = H * 0.46 + p.dy / (p.z + p.v * 3);
        gf.globalAlpha = a; gf.strokeStyle = 'rgba(235,245,255,.9)'; gf.lineWidth = Math.max(1, r * 0.5); gf.beginPath(); gf.moveTo(px, py); gf.lineTo(x, y); gf.stroke();
        gf.drawImage(DOT, x - r * 2, y - r * 2, r * 4, r * 4);
      }
      gf.globalCompositeOperation = 'source-over';
    }
    gb.globalAlpha = 1; gf.globalAlpha = 1;
  }
  const startWarp = () => { for (let i = 0; i < 320; i++) { const a = R(0, 6.283), d = R(4, 60); warp.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, z: R(0.4, 1.2), v: R(0.012, 0.03), r: R(0.6, 2.2) }); } };

  // ---------- 3D-окна Antigravity ----------
  const world = $('world'), backL = $('back'), front = $('front');
  const BASE = { enabled: true, theme: true, snow: true, flakes: 170, mouse: true, clickBurst: true, piles: true, frost: true, icicles: true, backgroundOpacity: 0.45,
    garland: true, countdown: true, fireworks: true, snowman: true, fog: false, focusMode: false, dayNight: false, agentReact: true, typingFlakes: true, sendVortex: true, fireworksSound: false, language: 'ru' };
  const devs = [];
  function mkDev(cfg) {
    const el = document.createElement('div'); el.className = 'dev';
    const glass = document.createElement('div'); glass.className = 'glass';
    const fr = document.createElement('iframe'); fr.src = '/docs/index.html?lang=ru&cfg=' + encodeURIComponent(JSON.stringify(cfg));
    const sheen = document.createElement('div'); sheen.className = 'sheen';
    const shade = document.createElement('div'); shade.className = 'shade';
    glass.append(fr); el.append(glass, sheen, shade); world.appendChild(el);
    const d = { el, fr, shade, cfg, get w() { return fr.contentWindow; }, get api() { return fr.contentWindow.__agyWinter; } };
    devs.push(d); return d;
  }
  const d1 = mkDev(Object.assign({}, BASE, { enabled: false, theme: false }));
  const d2 = mkDev(Object.assign({}, BASE, { season: 'spring', garland: false, flakes: 150 }));
  const d3 = mkDev(Object.assign({}, BASE, { season: 'autumn', garland: false, flakes: 150 }));
  const d4 = mkDev(Object.assign({}, BASE, { weather: 'blizzard', flakes: 300 }));
  function place(d, o) {
    const x = o.x ?? 270, y = o.y ?? 480, sc = o.s ?? 0.5;
    const pre = o.ring ? `translateZ(${-o.ring}px) rotateY(${o.th}deg) translateZ(${o.ring}px) ` : '';
    d.el.style.transform = `translate(${x - 500}px, ${y - 330}px) ${pre}translateZ(${o.z || 0}px) rotateX(${o.rx || 0}deg) rotateY(${o.ry || 0}deg) rotateZ(${o.rz || 0}deg) scale(${sc})`;
    d.el.style.opacity = o.op ?? 1;
    d.el.style.filter = `grayscale(${o.gray || 0}) brightness(${o.br ?? 1}) blur(${o.blur || 0}px)`;
    d.el.style.zIndex = o.zi ?? 3;
    d.shade.style.opacity = o.shade || 0;
    d.el.style.visibility = (o.op ?? 1) <= 0.001 ? 'hidden' : 'visible';
  }
  const focus = (fx, fy, sc, px, py) => ({ x: px - (fx - 500) * sc, y: py - (fy - 330) * sc, s: sc });

  // курсор внутри окна
  let cursorEl = null;
  function cursorTo(d, x, y, show) {
    const w = d.w; if (!w || !w.document) return;
    if (!cursorEl) { cursorEl = w.document.createElement('div'); cursorEl.style.cssText = 'position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483646;pointer-events:none;filter:drop-shadow(0 3px 6px rgba(0,0,0,.6))';
      cursorEl.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2l15 9-6.6 1.6L16 20l-2.8 1.3-3.6-7.6L4 18z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
      w.document.documentElement.appendChild(cursorEl); }
    cursorEl.style.opacity = show ? 1 : 0;
    cursorEl.style.transform = `translate(${x - 5}px, ${y - 3}px)`;
    if (show) w.dispatchEvent(new w.PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
  }

  // ---------- кинетическая типографика ----------
  const GLOW = { gold: 'drop-shadow(0 0 12px rgba(255,190,90,.6)) drop-shadow(0 4px 0 rgba(90,40,0,.35))', ice: 'drop-shadow(0 0 14px rgba(127,211,255,.65))', aur: 'drop-shadow(0 0 14px rgba(120,255,200,.5))' };
  function KT(parent, lines, cls, sizes, top, extra) {
    const el = document.createElement('div'); el.className = 'kt'; el.style.top = top; if (extra) Object.assign(el.style, extra);
    const chars = [];
    lines.forEach((ln, i) => { const L = document.createElement('span'); L.className = 'ln'; const c0 = Array.isArray(cls) ? cls[i] : cls;
      const want = Array.isArray(sizes) ? sizes[i] : sizes; const ls = extra && extra.letterSpacing ? 0.18 : 0;
      L.style.fontSize = Math.min(want, Math.floor(482 / ((0.9 + ls) * ln.length))) + 'px';
      for (const ch of ln) { const c = document.createElement('span'); c.className = 'ch ' + c0; c.dataset.glow = GLOW[c0] || ''; c.textContent = ch === ' ' ? ' ' : ch; L.appendChild(c); chars.push(c); }
      el.appendChild(L); });
    parent.appendChild(el); el.style.display = 'none';
    return { el, chars };
  }
  function animKT(o, t, t0, t1, opt = {}) {
    const stg = opt.stg ?? 0.035, din = opt.din ?? 0.42, dout = opt.dout ?? 0.28;
    if (t < t0 - 0.01 || t > t1 + dout) { o.el.style.display = 'none'; return; }
    o.el.style.display = 'block';
    const q = prog(t, t1, t1 + dout);
    o.chars.forEach((c, i) => {
      const p = prog(t, t0 + i * stg, t0 + i * stg + din), k = eOut5(p), b = eBack(p);
      const wave = opt.wave ? Math.sin(t * 3 + i * 0.6) * opt.wave * (p >= 1 ? 1 : 0) : 0;
      c.style.opacity = clamp(p * 1.8) * (1 - q);
      c.style.transform = `translateY(${(1 - k) * (opt.dy ?? 55) + wave}%) rotateX(${(1 - k) * -85}deg) scale(${0.55 + 0.45 * b})`;
      c.style.filter = `blur(${(1 - clamp(p * 1.4)) * 10 + q * 10}px) ${c.dataset.glow}`;
    });
    const sc = (opt.scale0 ?? 1) + (t - t0) * (opt.drift ?? 0.02) + q * 0.45;
    o.el.style.transform = `${opt.rot ? `rotate(${opt.rot}deg) ` : ''}scale(${sc})`;
  }

  const ktYours = KT(front, ['ТВОЙ', 'ANTIGRAVITY'], ['white', 'white'], [64, 46], '10%');
  const ktSo = KT(front, ['ВЫГЛЯДИТ ТАК?'], 'grey', 28, '23%');
  const ktBoring = KT(front, ['СКУЧНО'], 'grey', 96, '41%', { letterSpacing: '.02em' });
  const ktLook = KT(front, ['СМОТРИ'], 'gold', 104, '12%');
  const ktSnow = KT(backL, ['СНЕГ'], 'ice', 190, '4%');
  const ktGar = KT(front, ['ГИРЛЯНДА'], 'gold', 70, '64%');
  const ktMen = KT(front, ['СНЕГОВИКИ'], 'ice', 62, '11%');
  const ktAur = KT(backL, ['СЕВЕРНОЕ', 'СИЯНИЕ'], ['aur', 'aur'], [60, 78], '8%');
  const ktPhoto = KT(front, ['ФОТО', 'И ВИДЕО'], ['gold', 'white'], [92, 44], '7%');
  const ktSeason = KT(front, ['МЕТЕЛЬ', 'ИЛИ ВЕСНА'], ['ice', 'aur'], [82, 44], '7%');
  const ktMid = KT(front, ['ПОЛНОЧЬ'], 'white', 58, '12%', { fontWeight: 300, letterSpacing: '.18em' });
  const ktReal = KT(front, ['НАСТОЯЩИЙ', 'САЛЮТ'], ['white', 'gold'], [34, 112], '37%');

  // «СТОП» с глитчем
  const stopWrap = document.createElement('div'); stopWrap.className = 'stopwrap'; front.appendChild(stopWrap);
  const stopL = ['r', 'c', 'w'].map((c) => { const k = document.createElement('div'); k.className = 'kt ' + c; k.textContent = 'СТОП'; stopWrap.appendChild(k); return k; });

  // субтитры-караоке
  const SUBS = [null, 'Твой *Antigravity* до сих пор выглядит вот так?', 'Скучно.', 'Смотри, что я с ним *сделал!*', '*Снег,* который разлетается от *курсора.*',
    '*Гирлянда,* сугробы — и даже *снеговики.*', 'Агент думает — над окном *северное* *сияние.*', 'Свои *фото* и *видео* на фоне. Метель или весна — как захочешь.',
    'А ровно в *полночь* — обратный отсчёт…', null, 'И настоящий *салют* — прямо в редакторе!', null, null, null];
  const subEl = $('sub'); let subIdx = -2, subWords = [];
  function drawSub(t) {
    const i = SEG.findIndex(([a, b]) => t >= a - 0.08 && t < b + 0.3);
    if (i !== subIdx) {
      subIdx = i; subEl.replaceChildren(); subWords = [];
      if (i >= 0 && SUBS[i]) {
        const words = SUBS[i].split(' '); const total = words.reduce((n, w) => n + w.length + 1, 0); let acc = 0;
        const [a, b] = SEG[i];
        for (const w of words) { const sp = document.createElement('span'); sp.className = 'wd'; const hi = /^\*.*\*$/.test(w); sp.textContent = w.replace(/\*/g, '');
          sp.dataset.hi = hi ? 1 : 0; sp.dataset.t = a + (acc / total) * (b - a) * 0.95; acc += w.length + 1; subEl.appendChild(sp); subWords.push(sp); }
      }
    }
    for (const w of subWords) { const on = t >= +w.dataset.t; w.className = 'wd' + (on ? (w.dataset.hi === '1' ? ' hi' : ' on') : ''); }
    subEl.style.opacity = i >= 0 && SUBS[i] ? clamp((SEG[i][1] + 0.3 - t) / 0.15) : 0;
  }

  // ---------- главный кадр ----------
  let T0 = 0, started = false, last = 0, PFW = null, P_S = null;
  function frame() {
    requestAnimationFrame(frame);
    if (!started) return;
    const t = (performance.now() - T0) / 1000; T = t;
    const dt = t - last; last = t;
    const sky = { night: 0, aur: 0, bokeh: 0 };
    const snow = { snow: 0, fore: 0, wind: 0 };

    // фон по времени
    const reveal = s(3) + 1.43; // ≈6.29 — «сделал!»
    if (t >= reveal) { sky.night = 1; sky.bokeh = 0.8; sky.aur = 0.35; snow.snow = 1; snow.fore = 1; }
    if (t >= 11.85 && t < 14.8) sky.aur = 0.35 + 0.9 * eOut(prog(t, 11.85, 12.8));
    if (t >= 14.8 && t < 19) sky.aur = 0.55;
    const dimMid = t >= 19 && t < 24.07 ? eInOut(prog(t, 19.2, 21.6)) * 0.9 : 0;
    if (t >= 24.07) { sky.aur = 0.45; sky.bokeh = 1; }
    if (t >= 16.45 && t < 19) snow.wind = 1.4 * Math.max(0, Math.sin((t - 16.45) * 3));
    drawSky(t, sky); drawSnow(t, snow);

    // ======== A: СТОП ========
    const ps = prog(t, s(0) - 0.05, s(0) + 0.2);
    once('glitch', () => { sfx('glitch'); kick(10, 6); });
    const stopOn = t < 1.15;
    stopWrap.style.display = stopOn ? 'block' : 'none';
    if (stopOn) {
      const sc = 2.6 - 1.6 * eOut5(ps), jit = t < 0.9 ? 1 : 0;
      stopL.forEach((k, i) => {
        const off = i === 2 ? 0 : (i === 0 ? -1 : 1) * (6 + 10 * Math.abs(Math.sin(t * 37))) * jit;
        const sl = Math.floor(R(0, 70)); const cut = (t * 30 | 0) % 3 === 0 && i < 2 ? `inset(${sl}% 0 ${100 - sl - 18}% 0)` : 'none';
        k.style.transform = `translateX(${off}px) scale(${sc})`; k.style.clipPath = cut; k.style.opacity = clamp(ps * 2) * (1 - prog(t, 0.95, 1.15));
      });
    }

    // ======== B–D: скучное окно и влёт камеры ========
    const sh = shakeAt(t);
    if (t < reveal) {
      const pin = eOut(prog(t, 1.05, 1.7));
      let o = { x: 270, y: lerp(820, 500, pin), s: 0.47, rx: 14, ry: -24 + (t - 1.1) * 4, rz: -3, gray: 1, br: 0.78, op: pin };
      if (t >= 3.85) { const k = eOut(prog(t, 3.85, 4.5)); o = Object.assign(o, { ry: lerp(o.ry, -8, k), rx: lerp(14, 6, k), s: lerp(0.47, 0.44, k) }); }
      if (t >= s(3)) { // влёт: всё быстрее, к вспышке
        const k = eExpIn(prog(t, s(3), reveal));
        o = Object.assign(o, { s: lerp(0.44, 3.2, k), ry: lerp(-8, 0, k), rx: lerp(6, 0, k), rz: lerp(-3, 0, k), blur: k * 6, br: lerp(0.78, 1.6, k) });
        if (t > s(3) + 0.6) kick(0.25 * k, 20);
      }
      place(d1, o);
      [d2, d3, d4].forEach((d) => place(d, { op: 0 }));
      if (t >= 1.05) once('appear', () => { sfx('impact', { soft: 1 }); kick(4, 8); });
      if (t >= s(2)) once('stamp', () => { sfx('stamp'); kick(7, 9); });
      if (t >= s(3)) once('build', () => sfx('build', { dur: reveal - s(3) }));
    }
    animKT(ktYours, t, 1.12, 3.75, { stg: 0.03 });
    animKT(ktBoring, t, s(2) - 0.03, 4.8, { rot: -7, din: 0.25, stg: 0.02, scale0: 1.15, drift: -0.04 });
    animKT(ktLook, t, s(3) + 0.02, reveal - 0.05, { stg: 0.05, drift: 0.03 });

    // ======== вспышка: зима! ========
    const fl = t - reveal;
    $('flash').style.opacity = fl > -0.08 && fl < 0.55 ? (fl < 0 ? (fl + 0.08) / 0.08 : Math.pow(1 - fl / 0.55, 2)) : 0;
    if (fl >= 0) once('winter', () => {
      d1.api.init(Object.assign({}, BASE)); d1.w.document.documentElement.classList.add('agw-theme');
      startWarp(); sfx('impact'); sfx('whoosh'); kick(14, 6);
      const S1 = d1.api._test.S; for (let i = 0; i < 120; i++) { const a = R(0, 6.283), sp = R(3, 14); S1.sparks.push({ x: 650, y: 300, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, dec: R(0.008, 0.016), size: R(1, 3), g: 0.04 }); }
    });

    // ======== E: снег от курсора ========
    if (t >= reveal && t < 8.72) {
      const k = eOut5(prog(t, reveal, reveal + 0.9));
      const f = focus(640, 280, lerp(1.7, 1.0, k), 270, lerp(520, 585, k));
      place(d1, Object.assign(f, { rx: lerp(0, 8, k), ry: lerp(0, -10, k) + Math.sin(t * 0.6) * 2, rz: 0 }));
      const c = prog(t, 6.7, 8.5);
      cursorTo(d1, 380 + 560 * c, 160 + 200 * Math.sin(c * Math.PI * 2.1) * 0.5 + 120 * c, t > 6.6);
      if (c > 0.97) once('clk', () => { d1.w.dispatchEvent(new d1.w.PointerEvent('pointerdown', { clientX: 930, clientY: 300, bubbles: true })); sfx('pop'); kick(2, 12); });
    }
    animKT(ktSnow, t, 6.55, 8.6, { stg: 0.06, din: 0.5, drift: 0.03 });

    // ======== F1: гирлянда ========
    if (t >= 8.72 && t < 10.25) {
      once('whip1', () => { sfx('whip'); kick(5, 9); d1.api.init(Object.assign({}, BASE, { icicles: false, frost: false, garlandMode: 'chase' })); });
      const w = eOut5(prog(t, 8.72, 9.05));
      const f = focus(lerp(240, 760, prog(t, 8.72, 10.25)), 22, 2.3, 270, 400);
      place(d1, Object.assign(f, { x: f.x + (1 - w) * 640, rx: 16, ry: -6, blur: (1 - w) * 8 }));
      cursorTo(d1, 0, 0, false);
    }
    animKT(ktGar, t, 8.8, 10.15, { stg: 0.04, wave: 6 });

    // ======== F2: снеговики ========
    if (t >= 9.85) once('men', () => { const S1 = d1.api._test.S; for (let i = 0; i < S1.pile.length; i++) S1.pile[i] = Math.max(S1.pile[i], 15 + 6 * Math.abs(Math.sin(i / 13))); d1.api._test.trySnowman(); setTimeout(() => d1.api._test.trySnowman(), 250); });
    if (t >= 10.25 && t < 11.85) {
      once('whip2', () => { sfx('whip'); kick(5, 9); d1.api.init(Object.assign({}, BASE)); });
      const w = eOut5(prog(t, 10.25, 10.55));
      const SM = d1.api._test.S.snowmen; const fxm = SM.length ? SM.reduce((a, m) => a + m.x, 0) / SM.length : 640;
      const f = focus(clamp(fxm, 260, 740), 600, lerp(1.6, 1.8, prog(t, 10.25, 11.85)), 270, 560);
      place(d1, Object.assign(f, { y: f.y - (1 - w) * 700, rx: -10, ry: 6, blur: (1 - w) * 8 }));
    }
    animKT(ktMen, t, 10.3, 11.75, { stg: 0.035 });

    // ======== G: северное сияние ========
    if (t >= 11.85 && t < 14.8) {
      once('whip3', () => { sfx('whip'); kick(4, 9); });
      const k = eOut5(prog(t, 11.85, 12.5));
      place(d1, { x: 270, y: lerp(900, 555, k), s: lerp(0.9, 0.52, k), rx: lerp(25, 9, k), ry: -10 + 16 * eInOut(prog(t, 12, 14.8)), rz: 0 });
      const S1 = d1.api._test.S; S1.agent.working = true; S1.agent.quietWin = 0; S1.agent.since = performance.now(); S1.aurora = Math.min(2.6, 0.4 + (t - 11.85) * 2);
    }
    if (t >= 14.8) once('agentOff', () => { const S1 = d1.api._test.S; S1.agent.since = performance.now(); S1.agent.working = false; S1.agent.busyWin = 0; });
    animKT(ktAur, t, 11.95, 14.6, { stg: 0.04, wave: 5 });

    // ======== H: карусель окон-сезонов ========
    if (t >= 14.8) once('bgUp', () => d1.api.init(Object.assign({}, BASE, { backgroundOpacity: 0.7 })));
    if (t >= 14.8 && t < 19.0) {
      const keys = [[14.8, 0], [16.45, 0], [16.75, 52], [17.32, 52], [17.62, 104], [18.0, 104], [18.3, 156], [18.66, 156], [18.98, 0]];
      let A = 0; for (let i = 0; i < keys.length - 1; i++) { const [ta, va] = keys[i], [tb, vb] = keys[i + 1]; if (t >= ta && t <= tb) A = lerp(va, vb, eInOut(prog(t, ta, tb))); }
      if (t > 18.98) A = 0;
      [[16.45, 'spin1'], [17.32, 'spin2'], [18.0, 'spin3'], [18.7, 'spin4']].forEach(([tt, id]) => { if (t >= tt) once(id, () => { sfx('whip'); kick(3, 10); }); });
      const ent = eOut5(prog(t, 14.8, 15.35)), ex = eInOut(prog(t, 18.75, 19.0));
      const RAD = 420;
      [[d1, 0], [d4, 52], [d2, 104], [d3, 156]].forEach(([d, b]) => {
        const th = b - A, c = Math.cos(th * Math.PI / 180);
        const others = d !== d1 ? ent * (1 - ex) : 1;
        const spinBlur = Math.abs(Math.sin((A % 52) / 52 * Math.PI)) * 5;
        place(d, { x: 270, y: 545, s: d === d1 ? lerp(0.52, 0.47, ent) : 0.47, ring: RAD, th, rx: 6, op: others * clamp(c > -0.2 ? 1 : 0), shade: clamp((1 - c) * 0.9), zi: Math.round(5 + c * 4), blur: spinBlur });
      });
    } else if (t < 14.8) { [d2, d3, d4].forEach((d) => place(d, { op: 0 })); }
    animKT(ktPhoto, t, 14.9, 16.4, { stg: 0.045 });
    animKT(ktSeason, t, 16.5, 18.9, { stg: 0.045 });

    // ======== I: полночь ========
    if (t >= 19.0 && t < 24.07) {
      [d2, d3, d4].forEach((d) => place(d, { op: 0 }));
      const k = eInOut(prog(t, 19.0, 21.5));
      const f = focus(lerp(500, 790, k), lerp(330, 24, k), lerp(0.47, 2.1, k), 270, lerp(545, 470, k));
      const out = eIn(prog(t, 21.45, 21.85));
      place(d1, Object.assign(f, { rx: lerp(6, 0, k), s: f.s * (1 + out * 0.8), op: 1 - out, blur: out * 10, br: 1 - out * 0.5 }));
      if (t >= 19.0) once('mid', () => { sfx('impact', { soft: 1 }); sfx('drop'); });
      if (t >= 21.6) once('reh', () => { d1.api._test.S.rehearsal = { end: performance.now() + (s(10) - t) * 1000 }; });
    }
    animKT(ktMid, t, 19.2, 21.45, { stg: 0.07, din: 0.6, drift: 0.05 });
    $('dark').style.opacity = clamp(dimMid * 0.6 + (t >= 21.6 && t < 24.07 ? 0.35 : 0));

    // ======== J: 3 — 2 — 1 ========
    const dg = $('digit'), ring = $('ring');
    let di = -1; DIG.forEach((x, k) => { if (t >= x) di = k; });
    if (di >= 0 && t < s(10)) {
      const p = prog(t, DIG[di], DIG[di] + 0.22), nextT = DIG[di + 1] ?? s(10);
      const fade = prog(t, nextT - 0.12, nextT);
      dg.textContent = String(3 - di);
      dg.style.opacity = clamp(p * 2) * (1 - fade);
      dg.style.transform = `scale(${lerp(3.2, 1, eOut5(p)) * (1 + fade * 0.4)})`;
      dg.style.filter = `blur(${(1 - p) * 14 + fade * 10}px)`;
      once('d' + di, () => { sfx('tick'); kick(6, 10); });
      const rp = prog(t, DIG[di], DIG[di] + 0.6);
      ring.style.opacity = rp > 0.04 ? (1 - rp) * 0.9 : 0; const rs = 40 + eOut(rp) * 760; ring.style.width = ring.style.height = rs + 'px'; ring.style.margin = (-rs / 2) + 'px'; ring.style.transform = 'none';
    } else { dg.style.opacity = 0; ring.style.opacity = 0; }

    // ======== K: салют ========
    if (t >= s(10)) once('boom', () => {
      sfx('impact', { big: 1 }); sfx('cymbal'); kick(16, 5);
      PFW.text('2027');
      [0.15, 0.4, 0.7, 1.0, 1.35, 1.7, 2.1].forEach((dl, i) => setTimeout(() => PFW.launch(['willow', 'peony', 'ring', 'chrys', 'palm', 'double', 'crackle'][i]), dl * 1000));
    });
    if (t >= s(10) + 2.5 && t < TOTAL - 0.8) { const n = Math.floor((t - s(10) - 2.5) / 0.75); once('fwl' + n, () => PFW.launch()); }
    if (t >= s(10) && t < 26.95) {
      const k = eBack(prog(t, s(10) + 0.05, s(10) + 0.75));
      place(d1, { x: 270, y: lerp(1260, 745, k), s: 0.5, rx: lerp(28, 12, k), ry: Math.sin(t * 0.8) * 4, op: 1 });
    }
    animKT(ktReal, t, s(10) + 0.12, 26.85, { stg: 0.04 });
    const fdark = t >= s(10) ? 0 : null; if (fdark !== null) $('dark').style.opacity = 0;

    // ======== L: заставка ========
    const end = $('end');
    if (t >= 26.95) {
      const k = eIn(prog(t, 26.95, 27.45));
      place(d1, { x: 270, y: lerp(745, 1300, k), s: 0.5, rx: lerp(12, 40, k), op: 1 - k });
      end.style.opacity = clamp(prog(t, 26.95, 27.3));
      once('logo', () => { sfx('shimmer'); sfx('impact', { soft: 1 }); for (const p of PFW.ps) if (p.text) { p.hold = 0; p.dur = Math.min(p.dur, 1); } });
      const lp = prog(t, 27.0, 27.7);
      $('logo').style.transform = `scale(${0.3 + 0.7 * eBack(prog(t, 26.98, 27.5))}) rotate(${(1 - eOut(lp)) * -30}deg)`;
      $('flk').style.strokeDasharray = '1'; $('flk').style.strokeDashoffset = String(1 - eOut(lp));
      $('lsweep').style.transform = `translateX(${lerp(-120, 120, eInOut(prog(t, 27.6, 28.2)))}%)`;
      const np = prog(t, 27.15, 27.75);
      $('name').style.opacity = clamp(np * 1.5); $('name').style.transform = `translateY(${(1 - eOut5(np)) * 30}px) scale(${0.8 + 0.2 * eBack(np)})`; $('name').style.filter = `blur(${(1 - np) * 10}px)`;
      $('tsweep').style.transform = `translateX(${lerp(-120, 120, eInOut(prog(t, 27.9, 28.6)))}%)`;
      const tp = prog(t, 27.6, 28.0); $('tag').style.opacity = tp; $('tag').style.transform = `translateY(${(1 - eOut(tp)) * 14}px)`;
      [...$('pills').children].forEach((p, i) => { const q = prog(t, s(12) + i * 0.14, s(12) + i * 0.14 + 0.35); p.style.opacity = clamp(q * 2); p.style.transform = `scale(${0.4 + 0.6 * eBack(q)})`;
        if (q > 0) once('pill' + i, () => sfx('pop')); });
      const tq = prog(t, s(12) + 0.45, s(12) + 0.8); $('term').style.opacity = tq; $('term').style.transform = `translateY(${(1 - eOut5(tq)) * 30}px)`;
      const CMD = 'curl -fsSL …/install.sh | bash';
      const nch = Math.floor(clamp(prog(t, s(12) + 0.75, s(12) + 1.75)) * CMD.length);
      if (nch > 0) once('type' + nch, () => sfx('type'));
      $('tx').innerHTML = '<b>$</b> ' + CMD.slice(0, nch).replace(/&/g, '&amp;') + '<span class="caret" style="opacity:' + ((t * 2.2) % 1 < 0.6 ? 1 : 0) + '"></span>';
      const cq = prog(t, s(13), s(13) + 0.4); $('cta').style.opacity = clamp(cq * 2); $('cta').style.transform = `scale(${0.5 + 0.5 * eBack(cq)})`;
      $('cta').style.textShadow = `0 0 ${20 + 14 * Math.sin(t * 5)}px rgba(127,211,255,.85), 0 4px 0 rgba(0,0,0,.35)`;
      if (cq > 0) once('cta', () => { sfx('impact', { soft: 1 }); kick(3, 10); });
      $('arrow').style.opacity = clamp(prog(t, s(13) + 0.25, s(13) + 0.5)); $('arrow').style.transform = `translateY(${Math.abs(Math.sin((t - s(13)) * 5)) * 14}px)`;
    } else end.style.opacity = 0;

    // оверлеи
    const tz = $('teaser'); const tq2 = prog(t, 0.7, 1.05); const tout = prog(t, reveal - 0.3, reveal);
    tz.style.opacity = clamp(tq2 * 2) * (1 - tout); tz.style.transform = `translateX(-50%) scale(${0.6 + 0.4 * eBack(tq2)})`;
    $('prog').style.width = (clamp(t / TOTAL) * 100) + '%';
    drawSub(t);

    // тряска
    const S2 = shakeAt(t);
    const shake = `translate(${S2.x}px, ${S2.y}px) rotate(${S2.r}deg)`;
    world.style.transform = shake; front.style.transform = shake; if (P_S && P_S.root) P_S.root.style.transform = shake;
  }

  async function boot() {
    // салют на всё небо — тот же движок, что в приложении
    const papi = window.__agyWinter;
    papi.init({ enabled: true, theme: false, snow: false, flakes: 0, garland: false, frost: false, icicles: false, piles: false, fog: false, countdown: false, fireworks: true,
      agentReact: false, mouse: false, clickBurst: false, snowman: false, typingFlakes: false, sendVortex: false, focusMode: false, dayNight: false, background: 'none', hotkey: false, language: 'ru', fireworksSound: false });
    document.documentElement.classList.remove('agw-theme');
    PFW = papi._test.FW; P_S = papi._test.S;
    Object.defineProperty(PFW, 'sc', { get: () => 1.1 });
    const burst = PFW.burst.bind(PFW), text = PFW.text.bind(PFW), launch = PFW.launch.bind(PFW);
    PFW.burst = (r) => { sfx('boom', { kind: r.type }); kick(3.5, 7); if (r.type === 'crackle') sfx('crackle', { delay: 1.1 }); return burst(r); };
    PFW.text = (x) => { sfx('boom', { kind: 'text' }); sfx('crackle', { delay: 1.4 }); return text(x); };
    PFW.launch = (...a) => { sfx('launch'); return launch(...a); };
    // ждём шрифты и все окна
    await document.fonts.ready;
    for (let i = 0; i < 400; i++) { if (devs.every((d) => d.w && d.w.__demoReady)) break; await new Promise((r) => window.__realTimeout ? window.__realTimeout(r, 50) : r()); }
    for (const d of devs) { const st = d.w.document.createElement('style'); st.textContent = '.demo-note{display:none!important}'; d.w.document.head.appendChild(st); }
    window.__promo = { start() { T0 = performance.now(); started = true; }, total: TOTAL };
    window.__promoReady = true;
    requestAnimationFrame(frame);
  }
  boot();
})();
