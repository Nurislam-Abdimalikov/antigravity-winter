// Зимний слой для окна Antigravity. Выполняется внутри окна, можно вызывать повторно.
// Снег и сезоны, погода, ветер, день/ночь, сугробы, снеговики, снежки, запотевшее стекло,
// гирлянда, отсчёт до Нового года, салют, реакции на агента, отправку и печать, звук, слайд-шоу,
// горячая клавиша, «не мешай», панель настроек.
(() => {
  const W = window;
  if (W.__agyWinter && W.__agyWinter.destroy) W.__agyWinter.destroy();
  const NS = 'http://www.w3.org/2000/svg';
  const TAG = '❄agw:';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = 4, R = 110, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const send = (msg) => console.debug(TAG + JSON.stringify(msg));
  const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent);
  const KEY = IS_MAC ? '⌥⇧W' : 'Alt+Shift+W', ALT = IS_MAC ? '⌥' : 'Alt';

  const S = {
    cfg: {}, w: 0, h: 0, dpr: 1, t: 0, raf: 0, listeners: [], timers: [],
    root: null, media: null, tint: null, cv: null, ctx: null, fogCv: null, fogCtx: null,
    parts: [], partKind: null, target: 0, sparks: [], fx: [], rockets: [], snowmen: [], balls: [], splats: [], stars: [],
    pile: new Float32Array(0), mx: -999, my: -999, pmx: -999, pmy: -999,
    gust: 0, lastType: 0, dim: 1, weather: null, aurora: 0, celebrateUntil: 0, nextRocket: 0,
    agent: { working: false, since: 0, busyWin: 0, quietWin: 0, muts: 0, signal: false },
    phase: 'night', season: 'winter', mode: { mode: 'light', k: 1, wind: 0 }, mediaStatus: 'none',
  };
  const M = W.__agyWinterMedia || (W.__agyWinterMedia = { cache: new Map(), current: null, buf: [] });
  if (!M.cache) { M.cache = new Map(); M.current = null; }

  const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); S.listeners.push([t, ev, fn, opt]); };
  const every = (ms, fn) => { const id = setInterval(fn, ms); S.timers.push(id); return id; };
  const svg = (tag, attrs, kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (kids || []).forEach((c) => e.appendChild(c)); return e; };
  const el = (tag, props, kids) => {
    const e = document.createElement(tag);
    for (const k in props || {}) {
      if (k === 'class') e.className = props[k];
      else if (k === 'text') e.textContent = props[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]);
      else e.setAttribute(k, props[k]);
    }
    (kids || []).forEach((c) => c && e.appendChild(c));
    return e;
  };
  const C = (k, d) => (S.cfg[k] === undefined ? d : S.cfg[k]);
  const flakeIcon = (size) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round' },
    [svg('path', { d: 'M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2M4.2 10.6l1-3.3-3.3-.9M19.8 13.4l-1 3.3 3.3.9M19.8 10.6l-1-3.3 3.3-.9M4.2 13.4l1 3.3-3.3.9' })]);

  const ic = (d, size = 16, cls) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: cls || '' },
    (Array.isArray(d) ? d : [d]).map((p) => svg('path', { d: p })));
  const I = {
    image: ['M4 5h16v14H4z', 'M4 15l4-4 5 5 3-3 4 4', 'M15.5 9h.01'],
    cloudSnow: ['M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 7.1 4 4 0 0 0 7 15z', 'M8 19h.01M12 20h.01M16 19h.01'],
    gift: ['M4 10h16v10H4z', 'M3 7h18v3H3z', 'M12 7v13', 'M12 7C10 3 7 4 8 6c.6 1 4 1 4 1zm0 0c2-4 5-3 4-1-.6 1-4 1-4 1z'],
    sparkle: ['M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z', 'M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z'],
    hand: ['M8 13V5.5a1.5 1.5 0 0 1 3 0V12', 'M11 11.5v-2a1.5 1.5 0 0 1 3 0V12', 'M14 10.5a1.5 1.5 0 0 1 3 0V12', 'M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.8-2.4L5 16.5a1.5 1.5 0 0 1 2.3-1.9L8 15'],
    flake: ['M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2'],
    sound: ['M4 10v4h4l5 4V6L8 10z', 'M16 9a4 4 0 0 1 0 6', 'M18.5 6.5a8 8 0 0 1 0 11'],
    gear: ['M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.9 10H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
    mug: ['M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16 11h1.5a2.5 2.5 0 0 1 0 5H16', 'M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3'],
    wind: ['M3 8h11a3 3 0 1 0-3-3', 'M3 12h15a3 3 0 1 1-3 3', 'M3 16h8'],
    star: ['M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z'],
    sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
    moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
    cloud: ['M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 10.1 4 4 0 0 0 7 18z'],
    rain: ['M7 14h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 6.1 4 4 0 0 0 7 14z', 'M8 17l-1 3M12 17l-1 3M16 17l-1 3'],
    storm: ['M7 14h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 6.1 4 4 0 0 0 7 14z', 'M12 14l-2 4h3l-2 4'],
    fog: ['M4 10h16M6 14h12M8 18h8', 'M7 7h10'],
  };
  const treeIcon = (size) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'agw-tree' }, [
    svg('path', { d: 'M12 4l4.2 6H14l4.5 6H5.5L10 10H7.8z', fill: 'currentColor' }),
    svg('rect', { x: '10.8', y: '16', width: '2.4', height: '4', rx: '.6', fill: '#B9875A' }),
    svg('path', { class: 'agw-tree-star', d: 'M12 .6l.9 2 2.1.2-1.6 1.4.5 2.1L12 5.2l-1.9 1.1.5-2.1L9 2.8l2.1-.2z', fill: '#FFE08A' }),
    svg('circle', { class: 'agw-ball b1', cx: '10', cy: '12.5', r: '.9', fill: '#FF6B6B' }),
    svg('circle', { class: 'agw-ball b2', cx: '14', cy: '14.3', r: '.9', fill: '#7FD3FF' }),
    svg('circle', { class: 'agw-ball b3', cx: '12.6', cy: '9.6', r: '.8', fill: '#FFD27A' }),
  ]);
  const wxKind = (c, day) => c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'flake' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'rain'
    : c === 45 || c === 48 ? 'fog' : c >= 2 ? 'cloud' : day === false ? 'moon' : 'sun';
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };

  // ---------- языки интерфейса ----------
  const DICT = {
    ru: {
      tzLocal: 'Мой часовой пояс',
      tz: { 'Europe/Moscow': 'Москва', 'Asia/Bishkek': 'Бишкек', 'Asia/Almaty': 'Алматы', 'Asia/Tashkent': 'Ташкент', 'Asia/Dushanbe': 'Душанбе', 'Europe/Minsk': 'Минск',
        'Europe/Kyiv': 'Киев', 'Asia/Yekaterinburg': 'Екатеринбург', 'Asia/Novosibirsk': 'Новосибирск', 'Asia/Vladivostok': 'Владивосток', 'Europe/Istanbul': 'Стамбул',
        'Asia/Dubai': 'Дубай', 'Europe/Berlin': 'Берлин', 'Europe/London': 'Лондон', 'America/New_York': 'Нью-Йорк' },
      happy: 'С Новым годом!', happyYear: (y) => `С Новым ${y} годом!`,
      short: { d: 'дн', h: 'ч', m: 'мин', s: 'с' },
      long: { d: (n) => plural(n, 'день', 'дня', 'дней'), h: (n) => plural(n, 'час', 'часа', 'часов'), m: (n) => plural(n, 'минута', 'минуты', 'минут'), s: (n) => plural(n, 'секунда', 'секунды', 'секунд') },
      chipTitle: (y, label, off) => `Новый год ${y}${label ? ' по времени: ' + label + ' (' + off + ')' : ''}. Нажми — настройки`,
      cdOff: 'Отсчёт выключен', cdDone: 'Праздник наступил', cdUntil: (y, label) => `до Нового ${y} года${label ? ' · ' + label : ''}`,
      on: 'Зимний режим включён', off: (k) => `Зимний режим выключен · ${k} — вернуть`,
      settings: 'Зимние настройки', settingsTitle: (k) => `Зимние настройки (${k} — вкл/выкл)`,
      title: 'Зимний режим', cityPh: 'Город, например Бишкек',
      cozy: 'Уютно', cozyT: 'Лёгкий снег, гирлянда, камин', blizzard: 'Метель', blizzardT: 'Сильный снег с ветром и вой ветра', minimal: 'Минимум', minimalT: 'Немного снега, без лишнего',
      sBg: 'Фон', openFolder: 'Открыть папку', pick: 'Выбрать фото или видео', brightness: 'Яркость', blur: 'Размытие', slideshow: 'Слайд-шоу', kenBurns: 'Плавный наезд',
      every: 'Смена через', sec: 'с', min: 'мин',
      sWeather: 'Погода и сезон', season: 'Сезон', seasons: { auto: 'Авто', winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' },
      weather: 'Погода', weathers: { light: 'Снежок', blizzard: 'Метель', flakes: 'Хлопья', clear: 'Ясно', real: 'За окном' },
      refresh: 'Обновить', flakes: 'Снежинок', windMouse: 'Ветер от мышки', dayNight: 'День и ночь',
      sHoliday: 'Праздник', countdown: 'Отсчёт до НГ', fireworks: 'Салют в полночь', fireworksSound: 'Звук салюта', garland: 'Гирлянда', snowman: 'Снеговики',
      nyTz: 'Новый год по времени', garlandModes: { twinkle: 'Мерцает', chase: 'Бежит', steady: 'Горит' },
      fwBtn: 'Салют', fwBtnT: 'Салют на 25 секунд', rehearsal: 'Репетиция Нового года', rehearsalT: 'Отсчёт 10 секунд и новогодний финал',
      sReact: 'Реакции', agentReact: 'Агент работает', agentReactT: 'Пока агент работает — северное сияние и больше снега, закончил — салют',
      sendVortex: 'Вихрь при отправке', typingFlakes: 'Снег при печати', focusMode: 'Не мешать при печати', focusModeT: 'Пока печатаешь, эффекты приглушаются',
      sPlay: 'Интерактив', mouse: 'Реакция на мышку', clickBurst: 'Взрыв по клику', snowballs: 'Снежки', snowballsT: 'Двойной клик — бросить снежок',
      fog: 'Запотевшее стекло', fogT: (a) => `Зажми ${a} и води мышкой`,
      playNote: (a) => `Двойной клик — снежок. ${a} + мышь — рисовать по запотевшему стеклу. Клик по снеговику — разбить.`,
      sFx: 'Эффекты', snow: 'Снег', piles: 'Сугробы', frost: 'Иней', icicles: 'Сосульки', theme: 'Тема Frost',
      sSound: 'Звук', sounds: { off: 'Выкл', wind: 'Метель', fire: 'Камин' }, volume: 'Громкость', clickSound: 'Хруст снега',
      sSys: 'Система', hotkey: (k) => 'Клавиша ' + k, hotkeyT: (k) => k + ' — быстро выключить или включить зиму',
      autostart: 'Автозапуск', autostartT: 'Открывать Antigravity Winter при входе в систему', language: 'Язык',
      langs: { auto: 'Авто', ru: 'Русский', en: 'English' },
      foot: (k) => `Изменения сохраняются сами · ${k} — вкл/выкл`,
      wxNoCity: 'Чтобы снег шёл как за окном, впиши свой город.', wxLoading: 'Погода загружается…', wxNotFound: 'Город не найден',
      wxLine: (name, t, w, txt) => `${name}: ${t}°, ветер ${w} км/ч, ${txt}`,
      wx: { clear: 'ясно', cloudy: 'облачно', fog: 'туман', rain: 'дождь', snow: 'снег', shower: 'ливень', snowfall: 'снегопад', storm: 'гроза', code: 'погода' },
      noBg: 'Без фона', video: 'видео', trash: 'Убрать в корзину',
    },
    en: {
      tzLocal: 'My time zone',
      tz: { 'Europe/Moscow': 'Moscow', 'Asia/Bishkek': 'Bishkek', 'Asia/Almaty': 'Almaty', 'Asia/Tashkent': 'Tashkent', 'Asia/Dushanbe': 'Dushanbe', 'Europe/Minsk': 'Minsk',
        'Europe/Kyiv': 'Kyiv', 'Asia/Yekaterinburg': 'Yekaterinburg', 'Asia/Novosibirsk': 'Novosibirsk', 'Asia/Vladivostok': 'Vladivostok', 'Europe/Istanbul': 'Istanbul',
        'Asia/Dubai': 'Dubai', 'Europe/Berlin': 'Berlin', 'Europe/London': 'London', 'America/New_York': 'New York' },
      happy: 'Happy New Year!', happyYear: (y) => `Happy New Year ${y}!`,
      short: { d: 'd', h: 'h', m: 'm', s: 's' },
      long: { d: (n) => (n === 1 ? 'day' : 'days'), h: (n) => (n === 1 ? 'hour' : 'hours'), m: (n) => (n === 1 ? 'minute' : 'minutes'), s: (n) => (n === 1 ? 'second' : 'seconds') },
      chipTitle: (y, label, off) => `New Year ${y}${label ? ' in ' + label + ' (' + off + ')' : ''}. Click for settings`,
      cdOff: 'Countdown is off', cdDone: 'The holiday is here', cdUntil: (y, label) => `until New Year ${y}${label ? ' · ' + label : ''}`,
      on: 'Winter mode on', off: (k) => `Winter mode off · ${k} to bring it back`,
      settings: 'Winter settings', settingsTitle: (k) => `Winter settings (${k} to toggle)`,
      title: 'Winter mode', cityPh: 'City, e.g. Berlin',
      cozy: 'Cozy', cozyT: 'Light snow, garland, fireplace', blizzard: 'Blizzard', blizzardT: 'Heavy snow, wind and a howling blizzard', minimal: 'Minimal', minimalT: 'A little snow, nothing extra',
      sBg: 'Background', openFolder: 'Open folder', pick: 'Choose photo or video', brightness: 'Brightness', blur: 'Blur', slideshow: 'Slideshow', kenBurns: 'Slow zoom',
      every: 'Change every', sec: 's', min: 'min',
      sWeather: 'Weather and season', season: 'Season', seasons: { auto: 'Auto', winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' },
      weather: 'Weather', weathers: { light: 'Light', blizzard: 'Blizzard', flakes: 'Flakes', clear: 'Clear', real: 'Outside' },
      refresh: 'Refresh', flakes: 'Snowflakes', windMouse: 'Wind from mouse', dayNight: 'Day and night',
      sHoliday: 'Holiday', countdown: 'NY countdown', fireworks: 'Midnight fireworks', fireworksSound: 'Fireworks sound', garland: 'Garland', snowman: 'Snowmen',
      nyTz: 'New Year in time zone', garlandModes: { twinkle: 'Twinkle', chase: 'Chase', steady: 'Steady' },
      fwBtn: 'Fireworks', fwBtnT: '25 seconds of fireworks', rehearsal: 'New Year rehearsal', rehearsalT: 'A 10-second countdown and the New Year finale',
      sReact: 'Reactions', agentReact: 'Agent at work', agentReactT: 'Northern lights and more snow while the agent works, fireworks when it is done',
      sendVortex: 'Swirl on send', typingFlakes: 'Snow while typing', focusMode: 'Dim while typing', focusModeT: 'Effects dim while you type',
      sPlay: 'Interactive', mouse: 'Mouse reactions', clickBurst: 'Burst on click', snowballs: 'Snowballs', snowballsT: 'Double-click to throw a snowball',
      fog: 'Fogged glass', fogT: (a) => `Hold ${a} and move the mouse`,
      playNote: (a) => `Double-click to throw a snowball. ${a} + mouse to draw on the fogged glass. Click a snowman to smash it.`,
      sFx: 'Effects', snow: 'Snow', piles: 'Snowdrifts', frost: 'Frost', icicles: 'Icicles', theme: 'Frost theme',
      sSound: 'Sound', sounds: { off: 'Off', wind: 'Blizzard', fire: 'Fireplace' }, volume: 'Volume', clickSound: 'Snow crunch',
      sSys: 'System', hotkey: (k) => 'Shortcut ' + k, hotkeyT: (k) => k + ' quickly turns winter off or on',
      autostart: 'Start at login', autostartT: 'Open Antigravity Winter when you log in', language: 'Language',
      langs: { auto: 'Auto', ru: 'Русский', en: 'English' },
      foot: (k) => `Changes save automatically · ${k} to toggle`,
      wxNoCity: 'Enter your city to make it snow like outside.', wxLoading: 'Loading weather…', wxNotFound: 'City not found',
      wxLine: (name, t, w, txt) => `${name}: ${t}°, wind ${w} km/h, ${txt}`,
      wx: { clear: 'clear', cloudy: 'cloudy', fog: 'fog', rain: 'rain', snow: 'snow', shower: 'showers', snowfall: 'snowfall', storm: 'thunderstorm', code: 'weather' },
      noBg: 'No background', video: 'video', trash: 'Move to Trash',
    },
  };
  const resolveLang = (cfg) => { const l = (cfg && cfg.language) || 'auto'; if (l === 'ru' || l === 'en') return l;
    return /^(ru|be|uk|kk|ky|tg|uz)/i.test(navigator.language || '') ? 'ru' : 'en'; };
  let LANG = resolveLang(W.__agyWinterBootCfg);
  const tr = (k) => { const v = DICT[LANG][k]; return v === undefined ? DICT.ru[k] : v; };

  // ---------- спрайты (рисуются один раз) ----------
  const sprite = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return c; };
  const glow = (color, size = 48) => sprite(size, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, color); r.addColorStop(0.25, color.replace(/[\d.]+\)$/, '0.55)')); r.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const SPR = {
    crystal: sprite(64, (g, s) => { g.translate(s / 2, s / 2); g.strokeStyle = 'rgba(235,245,255,.95)'; g.lineWidth = 2.2; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28);
        g.moveTo(0, -12); g.lineTo(-7, -19); g.moveTo(0, -12); g.lineTo(7, -19); g.moveTo(0, -20); g.lineTo(-5, -25); g.moveTo(0, -20); g.lineTo(5, -25); g.stroke(); } }),
    firefly: glow('rgba(214,255,120,1)', 40),
    smoke: sprite(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, 'rgba(170,180,195,1)'); r.addColorStop(0.5, 'rgba(150,160,175,.45)'); r.addColorStop(1, 'rgba(140,150,165,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }),
    bulbs: ['rgba(255,90,90,1)', 'rgba(255,205,90,1)', 'rgba(110,230,140,1)', 'rgba(110,180,255,1)', 'rgba(255,130,220,1)'].map((c) => ({ c, g: glow(c, 30) })),
    splat: sprite(96, (g, s) => { g.translate(s / 2, s / 2); g.fillStyle = 'rgba(240,248,255,.92)'; g.beginPath();
      for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU, r = 22 + Math.random() * 12 + (i % 3 === 0 ? 10 : 0); i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.fill(); for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, r = 34 + Math.random() * 10; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2 + Math.random() * 3, 0, TAU); g.fill(); } }),
  };

  // ---------- слой эффектов ----------
  function build() {
    const root = el('div', { id: 'agy-winter', 'aria-hidden': 'true' });
    const media = el('div', { class: 'agw-media' });
    const tint = el('div', { class: 'agw-tint' });
    const fogCv = el('canvas', { class: 'agw-fog' });
    const cv = el('canvas', { class: 'agw-snow' });
    const fwCv = el('canvas', { class: 'agw-fw' });
    const big = el('div', { class: 'agw-big' });
    const frost = el('div', { class: 'agw-frost' });
    const cap = svg('svg', { class: 'agw-cap', viewBox: '0 0 1000 9', preserveAspectRatio: 'none' },
      [svg('path', { d: 'M0 0H1000V3C960 7 930 4 890 6S820 9 780 5 700 8 650 5 560 9 500 5 420 7 380 4 300 8 250 5 160 8 110 4 40 7 0 4Z', fill: '#F2F8FF', 'fill-opacity': '.85' })]);
    const g = svg('g', { fill: '#DDEEFF', 'fill-opacity': '.7' });
    for (let i = 0; i < 90; i++) {
      const x = i * 11.2 + ((i * 7) % 5), l = 3 + ((i * 29) % 17) * (i % 3 === 0 ? 1.1 : 0.6);
      g.appendChild(svg('path', { d: `M${x} 0 L${x + 2.6} ${l} L${x + 5.2} 0Z` }));
    }
    frost.append(cap, svg('svg', { class: 'agw-icicles', viewBox: '0 0 1000 22', preserveAspectRatio: 'none' }, [g]));
    root.append(media, tint, fogCv, cv, fwCv, frost, big);
    document.documentElement.appendChild(root);
    Object.assign(S, { root, media, tint, cv, ctx: cv.getContext('2d'), fogCv, fogCtx: fogCv.getContext('2d'), big });
    FW.cv = fwCv;
  }

  function size() {
    S.dpr = Math.min(2, W.devicePixelRatio || 1);
    S.w = W.innerWidth; S.h = W.innerHeight;
    S.cv.width = S.w * S.dpr; S.cv.height = S.h * S.dpr;
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    const old = S.pile; S.pile = new Float32Array(Math.ceil(S.w / COL) + 1);
    S.pile.set(old.subarray(0, Math.min(old.length, S.pile.length)));
    S.stars = Array.from({ length: 70 }, () => ({ x: Math.random() * S.w, y: Math.random() * S.h * 0.45, r: rnd(0.4, 1.4), ph: Math.random() * TAU, sp: rnd(0.6, 2) }));
    Fog.resize();
    FW.resize();
  }

  // ---------- сезон, погода, день и ночь ----------
  function resolveSeason() {
    const s = C('season', 'winter');
    if (s !== 'auto') return s;
    const m = new Date().getMonth();
    return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
  }
  function resolveMode() {
    const w = C('weather', 'light');
    if (w !== 'real') return { mode: w, k: 1, wind: 0 };
    const x = S.weather;
    if (!x || x.code === undefined) return { mode: 'light', k: 1, wind: 0 };
    const wind = clamp((x.wind || 0) / 14, 0, 3.5), c = x.code;
    if (c === 71 || c === 85) return { mode: 'light', k: 0.6, wind };
    if (c === 73) return { mode: 'light', k: 1.2, wind };
    if (c === 75 || c === 86) return { mode: 'blizzard', k: 1, wind: Math.max(1.5, wind) };
    if (c === 77) return { mode: 'light', k: 0.45, wind };
    if (c >= 51 && c <= 67 || c >= 80 && c <= 82) return { mode: 'light', k: 0.25, wind };
    return { mode: 'clear', k: 0, wind };
  }
  function resolvePhase() {
    if (S.weather && typeof S.weather.isDay === 'boolean' && C('weather') === 'real') {
      const h = new Date().getHours();
      if (!S.weather.isDay) return 'night';
      return h < 9 ? 'dawn' : h >= 16 ? 'dusk' : 'day';
    }
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h < 5.5 ? 'night' : h < 8 ? 'dawn' : h < 16.5 ? 'day' : h < 18.5 ? 'dusk' : 'night';
  }
  function applyEnv() {
    S.season = resolveSeason();
    S.mode = resolveMode();
    S.phase = C('dayNight', true) ? resolvePhase() : 'night';
    S.root.dataset.phase = S.phase;
    S.root.dataset.season = S.season;
    const kind = S.season === 'winter' ? (S.mode.mode === 'flakes' ? 'crystal' : S.mode.mode === 'blizzard' ? 'streak' : 'dot')
      : S.season === 'spring' ? 'petal' : S.season === 'autumn' ? 'leaf' : 'firefly';
    if (kind !== S.partKind) { S.partKind = kind; S.parts = []; }
    const base = C('snow', true) ? C('flakes', 140) : 0;
    let n = base;
    if (S.season === 'winter') n = S.mode.mode === 'blizzard' ? base * 2.2 : S.mode.mode === 'flakes' ? Math.max(15, base * 0.3) : S.mode.mode === 'clear' ? 0 : base * S.mode.k;
    else n = base * (kind === 'firefly' ? 0.3 : kind === 'leaf' ? 0.28 : 0.4);
    S.target = Math.round(clamp(n, 0, 800));
  }

  function newPart(top) {
    const k = S.partKind, w = S.w, h = S.h;
    const p = { x: Math.random() * w, y: top ? rnd(-40, -6) : Math.random() * h, vx: 0, vy: 0, ph: Math.random() * TAU, rot: Math.random() * TAU, vr: rnd(-0.03, 0.03), o: rnd(0.4, 0.95) };
    if (k === 'dot') Object.assign(p, { r: rnd(0.6, 2.9), s: rnd(0.3, 1.1) });
    else if (k === 'streak') Object.assign(p, { r: rnd(0.5, 1.8), s: rnd(2.2, 4.4) });
    else if (k === 'crystal') Object.assign(p, { r: rnd(4, 11), s: rnd(0.35, 0.9), vr: rnd(-0.015, 0.015) });
    else if (k === 'petal') Object.assign(p, { r: rnd(3.5, 6.5), s: rnd(0.35, 0.85), col: ['#FFC4DA', '#FFB0CC', '#FFD9E6', '#F7A1C4'][Math.random() * 4 | 0], vr: rnd(-0.05, 0.05) });
    else if (k === 'leaf') Object.assign(p, { r: rnd(6, 11), s: rnd(0.6, 1.3), col: ['#E8833A', '#D9532B', '#F2B33D', '#B5462A', '#E0A030'][Math.random() * 5 | 0], vr: rnd(-0.06, 0.06) });
    else Object.assign(p, { r: rnd(1.5, 3), s: 0, y: rnd(h * 0.25, h), vx: rnd(-0.4, 0.4), vy: rnd(-0.3, 0.3), o: rnd(0.5, 1) });
    return p;
  }

  // ---------- салют: реалистичные залпы ----------
  // Отдельный холст с «послесвечением»: каждый кадр он чуть гаснет, поэтому у искр остаются следы.
  const PAL = [{ h: 2, s: 95, l: 60 }, { h: 42, s: 98, l: 60 }, { h: 130, s: 75, l: 55 }, { h: 212, s: 95, l: 64 }, { h: 278, s: 85, l: 68 },
    { h: 322, s: 90, l: 65 }, { h: 186, s: 90, l: 60 }, { h: 24, s: 100, l: 58 }, { h: 0, s: 0, l: 94 }];
  const GOLD = { h: 38, s: 96, l: 60 }, SILVER = { h: 210, s: 15, l: 92 };
  const pick = (a) => a[Math.random() * a.length | 0];
  const TYPES = ['peony', 'peony', 'chrys', 'chrys', 'willow', 'willow', 'palm', 'ring', 'crossette', 'crackle', 'strobe', 'double', 'double'];
  const FW = {
    cv: null, ctx: null, rockets: [], ps: [], glit: [], flashes: [], smoke: [], show: null, last: 0, idle: 0, dirty: false,
    get sc() { return clamp(Math.min(S.w, S.h) / 760, 0.65, 1.7); },
    resize() { if (!this.cv) return; this.cv.width = S.w * S.dpr; this.cv.height = S.h * S.dpr; this.ctx = this.cv.getContext('2d'); this.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); },
    busy() { return this.rockets.length + this.ps.length + this.glit.length + this.flashes.length > 0; },
    launch(type, payload) {
      if (!this.ctx) return;
      type = type || pick(TYPES);
      const text = type === 'text';
      const tx = text ? S.w / 2 : rnd(S.w * 0.12, S.w * 0.88), ty = text ? S.h * 0.25 : rnd(S.h * 0.1, S.h * 0.42);
      const g = 0.075, vy = -Math.sqrt(2 * g * (S.h + 10 - ty)), x0 = text ? tx : tx + rnd(-70, 70);
      this.rockets.push({ x: x0, y: S.h + 10, vx: (tx - x0) / (-vy / g), vy, g, type, payload, wob: rnd(0, TAU) });
      Sound.whoosh();
    },
    burst(r) {
      const sc = this.sc, t = r.type, c1 = t === 'willow' || t === 'palm' ? GOLD : t === 'strobe' ? SILVER : pick(PAL);
      let c2 = pick(PAL); if (c2 === c1) c2 = GOLD;
      const add = (o) => this.ps.push(Object.assign({ x: r.x, y: r.y, life: 1, drag: 0.976, g: 0.042, decay: rnd(0.0105, 0.0145), size: 1.7, c: c1 }, o));
      const sphere = (n, sp, o) => { for (let i = 0; i < n; i++) { const u = rnd(-1, 1), th = rnd(0, TAU), k = Math.sqrt(1 - u * u), s = sp * sc * rnd(0.9, 1.07);
        add(Object.assign({ vx: Math.cos(th) * k * s, vy: Math.sin(th) * k * s }, typeof o === 'function' ? o(i) : o)); } };
      switch (t) {
        case 'peony': sphere(160, 5.2, (i) => ({ c: i % 6 === 0 ? c2 : c1 })); break;
        case 'chrys': sphere(140, 5.4, { trail: true }); break;
        case 'willow': sphere(130, 4.2, { c: GOLD, drag: 0.962, g: 0.026, decay: rnd(0.0042, 0.0056), size: 1.5, trail: true, ember: true }); break;
        case 'palm': for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rnd(-0.1, 0.1), s = 4.6 * sc;
          add({ vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.8, size: 3, c: GOLD, trail: true, heavy: true, decay: 0.0085, drag: 0.968, g: 0.038, ember: true }); }
          sphere(45, 1.8, { c: c2, size: 1.3 }); break;
        case 'ring': { const tilt = rnd(0, TAU), sq = rnd(0.3, 1);
          for (let i = 0; i < 110; i++) { const a = i / 110 * TAU, s = 5 * sc * rnd(0.97, 1.03), x = Math.cos(a) * s, y = Math.sin(a) * s * sq;
            add({ vx: x * Math.cos(tilt) - y * Math.sin(tilt), vy: x * Math.sin(tilt) + y * Math.cos(tilt) }); }
          sphere(35, 1.6, { c: c2, size: 1.4 }); break; }
        case 'crossette': sphere(28, 4.4, { cross: true, size: 2.3, decay: 0.012 }); break;
        case 'crackle': sphere(140, 4.8, { c: { h: 46, s: 70, l: 74 }, crackle: true, decay: rnd(0.012, 0.016) }); break;
        case 'strobe': sphere(140, 5, { c: SILVER, strobe: true, decay: 0.0085 }); break;
        default: sphere(150, 5.3, { c: c1 }); sphere(70, 2.5, { c: c2, size: 1.5 });
      }
      this.flashes.push({ x: r.x, y: r.y, a: 0.5, c: c1 });
      for (let i = 0; i < 8; i++) this.smoke.push({ x: r.x + rnd(-35, 35) * sc, y: r.y + rnd(-35, 35) * sc, r: rnd(30, 70) * sc, a: rnd(0.05, 0.09), vx: rnd(-0.25, 0.25), vy: rnd(-0.12, 0.18), t0: performance.now() });
      Sound.boom(t === 'willow' ? 0.8 : 1);
      if (t === 'crackle') setTimeout(() => Sound.crackle(1), 1100);
    },
    text(str) {
      const fs = Math.round(clamp(S.w / (str.length * 0.68), 70, 230));
      const oc = document.createElement('canvas'), g = oc.getContext('2d');
      const font = `800 ${fs}px "Google Sans Flex", "Google Sans", system-ui, sans-serif`;
      g.font = font; oc.width = Math.ceil(g.measureText(str).width) + 20; oc.height = Math.ceil(fs * 1.25);
      g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(str, 10, oc.height / 2);
      const d = g.getImageData(0, 0, oc.width, oc.height).data, pts = [], st = Math.max(3, Math.round(fs / 30));
      for (let y = 0; y < oc.height; y += st) for (let x = (y / st) % 2 ? st / 2 : 0; x < oc.width; x += st) if (d[((y | 0) * oc.width + (x | 0)) * 4 + 3] > 140) pts.push([x, y]);
      const ox = (S.w - oc.width) / 2, cy = S.h * 0.25, oy = cy - oc.height / 2, cx = S.w / 2, t0 = performance.now();
      for (const [x, y] of pts) this.ps.push({ text: true, x: cx, y: cy, sx: cx, sy: cy, tx: ox + x + rnd(-st, st) * 0.12, ty: oy + y + rnd(-st, st) * 0.12, t0, dur: rnd(700, 1100), hold: rnd(3400, 3800),
        life: 1, decay: rnd(0.006, 0.01), drag: 0.97, g: 0.03, size: rnd(1.4, 2), c: Math.random() < 0.5 ? { h: 42, s: 100, l: 66 } : { h: 45, s: 40, l: 94 }, vx: 0, vy: 0, tw: rnd(0, TAU) });
      for (let i = 0; i < 90; i++) { const a = rnd(0, TAU), s = rnd(2, 7) * this.sc;
        this.ps.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, drag: 0.965, g: 0.035, decay: rnd(0.008, 0.012), size: 1.5, c: GOLD, trail: true, ember: true }); }
      this.flashes.push({ x: cx, y: cy, a: 0.85, c: GOLD });
      Sound.boom(1.5); setTimeout(() => Sound.crackle(1.4), 1500);
    },
    start(kind, dur, text) { this.show = { kind, dur, t0: performance.now(), next: 0, text, textAt: text ? (kind === 'finale' ? 0.2 : 3.5) : null, textDone: false }; },
    runShow(now) {
      const s = this.show; if (!s) return;
      const e = (now - s.t0) / 1000;
      if (e > s.dur) { this.show = null; return; }
      // надпись из искр — главный момент: вокруг неё несколько секунд тишины
      if (s.textAt !== null && !s.textDone && e >= s.textAt) { s.textDone = true; this.launch('text', s.text); s.next = now + 6500; return; }
      if (now < s.next) return;
      const k = e / s.dur; let n = 1, gap;
      if (s.kind === 'finale') {
        if (k < 0.5) gap = rnd(750, 1400);
        else if (k < 0.82) { gap = rnd(380, 760); n = Math.random() < 0.5 ? 2 : 1; }
        else { gap = rnd(110, 230); n = Math.random() < 0.6 ? 2 : 3; }
      } else if (s.kind === 'mini') gap = rnd(650, 1250);
      else gap = 1e9;
      for (let i = 0; i < n; i++) setTimeout(() => this.launch(), i * 140);
      s.next = now + gap;
    },
    drawSmoke(c, now, wind) {
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const p = this.smoke[i], age = (now - p.t0) / 1000;
        if (age > 6) { this.smoke.splice(i, 1); continue; }
        p.x += p.vx + wind * 0.15; p.y += p.vy;
        const r = p.r * (1 + age * 0.35), a = p.a * Math.min(1, age * 3) * (1 - age / 6);
        c.globalAlpha = a; c.drawImage(SPR.smoke, p.x - r, p.y - r, r * 2, r * 2);
      }
      c.globalAlpha = 1;
    },
    step(now) {
      const dt = this.last ? clamp((now - this.last) / 16.67, 0.25, 3) : 1; this.last = now;
      const c = this.ctx; if (!c) return;
      this.runShow(now);
      if (!this.busy()) { if (!this.idle) this.idle = now; else if (this.dirty && now - this.idle > 1500) { c.clearRect(0, 0, S.w, S.h); this.dirty = false; } return; }
      this.idle = 0; this.dirty = true;
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${clamp(0.2 * dt, 0.08, 0.5)})`; c.fillRect(0, 0, S.w, S.h);
      c.globalCompositeOperation = 'lighter';
      const sc = this.sc;
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const f = this.flashes[i], R = 420 * sc, g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
        g.addColorStop(0, `hsla(${f.c.h},${Math.min(f.c.s, 55)}%,78%,${f.a * 0.55})`); g.addColorStop(0.35, `hsla(${f.c.h},${Math.min(f.c.s, 55)}%,60%,${f.a * 0.12})`); g.addColorStop(1, 'hsla(0,0%,0%,0)');
        c.fillStyle = g; c.fillRect(f.x - R, f.y - R, R * 2, R * 2);
        f.a *= Math.pow(0.78, dt); if (f.a < 0.01) this.flashes.splice(i, 1);
      }
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.wob += 0.35 * dt; r.x += (r.vx + Math.sin(r.wob) * 0.22) * dt; r.y += r.vy * dt; r.vy += r.g * dt;
        for (let k = 0; k < 3; k++) this.glit.push({ x: r.x + rnd(-1, 1), y: r.y + rnd(0, 4), vx: rnd(-0.35, 0.35), vy: rnd(0.4, 1.4), life: rnd(0.6, 1), decay: rnd(0.035, 0.07), gold: true });
        c.fillStyle = 'rgba(255,236,200,1)'; c.beginPath(); c.arc(r.x, r.y, 1.9, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,200,120,.18)'; c.beginPath(); c.arc(r.x, r.y, 6, 0, TAU); c.fill();
        if (r.vy >= -0.25) { this.rockets.splice(i, 1); if (r.type === 'text') this.text(r.payload || String(new Date().getFullYear() + 1)); else this.burst(r); }
      }
      for (let i = this.ps.length - 1; i >= 0; i--) {
        const p = this.ps[i];
        if (p.text) {
          const e = now - p.t0;
          if (e < p.dur) { const k = 1 - Math.pow(1 - e / p.dur, 3); p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k; }
          else if (e < p.dur + p.hold) { p.x = p.tx; p.y = p.ty; if (Math.random() < 0.006 * dt) this.glit.push({ x: p.x, y: p.y, vx: rnd(-0.2, 0.2), vy: rnd(0.2, 0.8), life: 0.8, decay: 0.03, gold: true }); }
          else { if (!p.fall) { p.fall = true; p.vx = rnd(-0.35, 0.35); p.vy = rnd(-0.2, 0.5); }
            const dr = Math.pow(p.drag, dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt; p.ember = true;
            if (Math.random() < 0.25 * dt) this.glit.push({ x: p.x, y: p.y, vx: 0, vy: 0.5, life: 0.7, decay: 0.04, gold: true }); }
        } else {
          const dr = Math.pow(p.drag, dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
          if (p.trail && Math.random() < (p.heavy ? 1 : 0.4) * dt) this.glit.push({ x: p.x, y: p.y, vx: p.vx * 0.08 + rnd(-0.15, 0.15), vy: p.vy * 0.08 + rnd(0, 0.35), life: p.heavy ? 1 : 0.75, decay: rnd(0.022, 0.045), gold: true });
          if (p.cross && !p.split && p.life < 0.6) { p.split = true; p.life = 0; const a0 = rnd(0, TAU);
            for (let k = 0; k < 4; k++) { const a = a0 + k * TAU / 4, s = 2.5 * sc; this.ps.push({ x: p.x, y: p.y, vx: Math.cos(a) * s + p.vx * 0.3, vy: Math.sin(a) * s + p.vy * 0.3, life: 0.6, drag: 0.97, g: 0.04, decay: 0.017, size: 1.5, c: p.c, trail: true }); }
            Sound.crackle(0.15); }
          if (p.crackle && p.life <= 0) for (let k = 0; k < 4; k++) this.glit.push({ x: p.x, y: p.y, vx: rnd(-1.6, 1.6), vy: rnd(-1.6, 1.6), life: 0.55, decay: 0.09, white: true });
        }
        if (p.life <= 0) { this.ps.splice(i, 1); continue; }
        const age = 1 - p.life; let h = p.c.h, s = p.c.s, l = p.c.l;
        if (age < 0.07 && !p.text) { s = Math.min(s, 25); l = 95; }
        else { l = l * (0.55 + 0.45 * p.life); if (p.ember && p.life < 0.5) { const k = (0.5 - p.life) / 0.5; h = h + (20 - h) * k; s = 100; l *= 1 - 0.35 * k; } }
        if (p.strobe && p.life < 0.6 && ((now / 55 + p.x * 0.7) | 0) % 2) continue;
        let a = Math.min(1, p.life * 1.6); const rr = Math.max(0.45, p.size * sc * (0.45 + 0.55 * p.life));
        if (p.text && !p.fall) a *= 0.65 + 0.35 * Math.sin(now / 160 + p.tw);
        c.fillStyle = `hsla(${h | 0},${s | 0}%,${l | 0}%,${a})`; c.beginPath(); c.arc(p.x, p.y, rr, 0, TAU); c.fill();
        c.fillStyle = `hsla(${h | 0},${s | 0}%,${l | 0}%,${a * 0.12})`; c.beginPath(); c.arc(p.x, p.y, rr * 3.6, 0, TAU); c.fill();
      }
      for (let i = this.glit.length - 1; i >= 0; i--) {
        const g = this.glit[i];
        g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 0.018 * dt; g.life -= g.decay * dt;
        if (g.life <= 0) { this.glit.splice(i, 1); continue; }
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(now / 37 + g.x * 3));
        c.fillStyle = g.white ? `rgba(255,255,255,${g.life})` : `hsla(38,100%,${55 + 35 * g.life}%,${g.life * tw})`;
        c.fillRect(g.x - 0.7, g.y - 0.7, 1.5, 1.5);
      }
      if (this.ps.length > 6000) this.ps.splice(0, this.ps.length - 6000);
      if (this.glit.length > 5000) this.glit.splice(0, this.glit.length - 5000);
      c.globalCompositeOperation = 'source-over';
    },
  };
  const nextYear = () => new Date().getFullYear() + 1;
  function celebrate(seconds, quick) {
    if (quick) { for (let i = 0; i < quick; i++) setTimeout(() => FW.launch(), i * 420); return; }
    FW.start('finale', seconds, String(S.nyYear || nextYear()));
  }

  // ---------- погодный вихрь и снежинки при печати ----------
  function vortex(x, y) {
    for (let i = 0; i < 70; i++) S.sparks.push({ spiral: true, cx: x, cy: y, a: Math.random() * TAU, rad: rnd(2, 20), va: rnd(0.12, 0.22) * (Math.random() < 0.5 ? 1 : -1), vr: rnd(1.2, 3.2), life: 1, dec: rnd(0.012, 0.02), size: rnd(1, 2.6), star: Math.random() < 0.2 });
    Sound.crunch(0.5);
  }

  // ---------- главный кадр ----------
  function step(t) {
    S.t = t;
    const c = S.ctx, w = S.w, h = S.h, pile = S.pile, floor = h, now = performance.now();
    c.clearRect(0, 0, w, h);
    if (C('enabled', true) === false) return;
    const move = !reduce, mouse = C('mouse', true), winter = S.season === 'winter';
    const piles = C('piles', true) && winter;

    // «не мешай»: пока печатаешь — эффекты приглушаются
    const typing = C('focusMode', true) && now - S.lastType < 1500;
    S.dim += ((typing ? 0.28 : 1) - S.dim) * 0.08;

    // ветер: погода + порывы от мышки
    const blizzard = winter && S.mode.mode === 'blizzard';
    const baseWind = S.mode.wind + (blizzard ? 1.6 + Math.sin(t / 1700) * 1.2 + Math.sin(t / 530) * 0.5 : 0);
    S.gust *= 0.965;
    const wind = baseWind + S.gust;

    // число частиц плавно тянется к нужному
    const agentBoost = C('agentReact', true) && S.agent.working && winter ? 1.5 : 1;
    const want = Math.round(clamp(S.target * agentBoost, 0, 900));
    for (let i = 0; i < 4 && S.parts.length < want; i++) S.parts.push(newPart(true));
    if (S.parts.length > want) S.parts.length = Math.max(want, S.parts.length - 6);

    // звёзды в ясную ночь
    if (winter && S.mode.mode === 'clear' && (S.phase === 'night' || S.phase === 'dusk')) {
      for (const s of S.stars) { const a = 0.35 + 0.45 * Math.sin(t / 1000 * s.sp + s.ph); c.fillStyle = `rgba(230,240,255,${a * S.dim})`; c.fillRect(s.x, s.y, s.r, s.r); }
      if (move && Math.random() < 0.002) S.sparks.push({ meteor: true, x: rnd(w * 0.2, w), y: rnd(10, h * 0.3), vx: -rnd(7, 11), vy: rnd(2, 4), life: 1, dec: 0.025 });
    }

    // северное сияние, пока агент работает
    const auroraWant = C('agentReact', true) && S.agent.working ? 1 : 0;
    S.aurora += (auroraWant - S.aurora) * 0.03;
    if (S.aurora > 0.01) drawAurora(c, t, w);

    // частицы
    const kind = S.partKind;
    c.globalAlpha = S.dim;
    for (const p of S.parts) {
      if (move) {
        if (mouse && S.mx > -900) { const dx = p.x - S.mx, dy = p.y - S.my, d2 = dx * dx + dy * dy;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 1, k = (1 - d / R) * (kind === 'firefly' ? 0.5 : 1.3); p.vx += dx / d * k; p.vy += dy / d * k; } }
        if (kind === 'firefly') {
          p.vx += rnd(-0.06, 0.06); p.vy += rnd(-0.06, 0.06); const sp = Math.hypot(p.vx, p.vy); if (sp > 0.9) { p.vx *= 0.9 / sp; p.vy *= 0.9 / sp; }
          p.x += p.vx + wind * 0.2; p.y += p.vy;
          if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10; if (p.y < h * 0.15) p.vy += 0.03; if (p.y > h - 10) p.vy -= 0.05;
        } else {
          p.vx *= 0.93; p.vy *= 0.93;
          const depth = 0.5 + p.r / 4;
          p.y += p.s + p.vy;
          p.x += Math.sin(t / (kind === 'leaf' || kind === 'petal' ? 900 : 1400) + p.ph) * (kind === 'leaf' ? 1.1 : kind === 'petal' ? 0.8 : 0.35) + p.vx + wind * depth;
          p.rot += p.vr;
          if (p.x > w + 20) p.x = -20; if (p.x < -20) p.x = w + 20;
          const ci = clamp((p.x / COL) | 0, 0, pile.length - 1);
          const ground = floor - (piles ? pile[ci] : 0);
          if (p.y >= ground) {
            if (piles && kind !== 'crystal' && p.y < ground + 8) { const add = p.r * 0.2; pile[ci] = Math.min(24, pile[ci] + add);
              if (ci > 0) pile[ci - 1] = Math.min(24, pile[ci - 1] + add * 0.5); if (ci < pile.length - 1) pile[ci + 1] = Math.min(24, pile[ci + 1] + add * 0.5); }
            Object.assign(p, newPart(true));
          } else if (p.y < -80) p.y = -6;
        }
      }
      drawPart(c, p, kind, t, wind);
    }
    c.globalAlpha = 1;

    // сугробы и снеговики
    if (piles) {
      if (move) {
        for (let i = 1; i < pile.length - 1; i++) { const avg = (pile[i - 1] + pile[i + 1]) / 2; if (pile[i] - avg > 3) pile[i] -= (pile[i] - avg) * 0.08; pile[i] *= 0.99992; }
        if (mouse && S.mx > -900 && S.my > floor - 44) {
          const c0 = Math.max(0, ((S.mx - 36) / COL) | 0), c1 = Math.min(pile.length - 1, ((S.mx + 36) / COL) | 0);
          for (let i = c0; i <= c1; i++) if (pile[i] > 1.5 && S.my > floor - pile[i] - 18) { pile[i] -= pile[i] * 0.12;
            if (Math.random() < 0.35) S.sparks.push({ x: i * COL, y: floor - pile[i], vx: rnd(-1.5, 1.5), vy: rnd(-3.5, -1), life: 1, dec: 0.015, size: rnd(1, 2.8), g: 0.08 }); }
        }
        if (C('snowman', true) && (t | 0) % 60 < 1) trySnowman();
      }
      c.beginPath(); c.moveTo(0, floor + 1);
      for (let i = 0; i < pile.length; i++) c.lineTo(i * COL, floor - pile[i]);
      c.lineTo(w, floor + 1); c.closePath(); c.fillStyle = 'rgba(240,247,255,.9)'; c.fill();
    } else if (S.snowmen.length) S.snowmen = [];
    for (const sm of S.snowmen) drawSnowman(c, sm, t);

    // снежки и следы от них
    for (let i = S.balls.length - 1; i >= 0; i--) {
      const b = S.balls[i], k = clamp((now - b.t0) / b.dur, 0, 1);
      const x = b.sx + (b.tx - b.sx) * k, y = b.sy + (b.ty - b.sy) * k - Math.sin(Math.PI * k) * b.arc, r = 15 - 6 * k;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#F4F9FF'; c.fill();
      c.beginPath(); c.arc(x + r * 0.3, y + r * 0.3, r * 0.75, 0, TAU); c.fillStyle = 'rgba(170,205,235,.35)'; c.fill();
      if (k >= 1) {
        S.balls.splice(i, 1);
        S.splats.push({ x: b.tx, y: b.ty, t0: now, rot: Math.random() * TAU, s: rnd(0.8, 1.15) });
        for (let j = 0; j < 36; j++) { const a = Math.random() * TAU, sp = rnd(1, 5); S.sparks.push({ x: b.tx, y: b.ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 1, dec: rnd(0.015, 0.03), size: rnd(1, 3), g: 0.12 }); }
        Sound.crunch(1);
      }
    }
    for (let i = S.splats.length - 1; i >= 0; i--) {
      const s = S.splats[i], age = (now - s.t0) / 1000;
      if (age > 6) { S.splats.splice(i, 1); continue; }
      c.save(); c.globalAlpha = age < 4 ? 0.9 : 0.9 * (1 - (age - 4) / 2); c.translate(s.x, s.y + age * 4); c.rotate(s.rot); c.scale(s.s, s.s + age * 0.03);
      c.drawImage(SPR.splat, -48, -48); c.restore();
    }

    // гирлянда
    if (C('garland', true)) drawGarland(c, t, w);

    // салют (свой холст) и дым от него
    FW.step(now);
    if (FW.smoke.length) FW.drawSmoke(c, now, wind);

    // искры, вихри, метеоры
    for (let i = S.sparks.length - 1; i >= 0; i--) {
      const s = S.sparks[i];
      if (s.spiral) { s.a += s.va; s.rad += s.vr; s.cy -= 0.4; s.x = s.cx + Math.cos(s.a) * s.rad; s.y = s.cy + Math.sin(s.a) * s.rad * 0.6; s.life -= s.dec; }
      else if (move) { s.x += s.vx; s.y += s.vy; s.vy += s.g || 0; s.vx *= 0.97; s.life -= s.dec; } else s.life -= 0.2;
      if (s.life <= 0) { S.sparks.splice(i, 1); continue; }
      if (s.meteor) { c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 8, s.y - s.vy * 8); const g = c.createLinearGradient(s.x, s.y, s.x - s.vx * 8, s.y - s.vy * 8);
        g.addColorStop(0, `rgba(255,255,255,${s.life})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 1.5; c.stroke(); }
      else if (s.star) { c.beginPath(); drawStar(c, s.x, s.y, s.size * 2 * s.life + 1); c.strokeStyle = `rgba(190,230,255,${s.life * 0.9})`; c.lineWidth = 1; c.stroke(); }
      else { c.beginPath(); c.arc(s.x, s.y, s.size, 0, TAU); c.fillStyle = `rgba(240,248,255,${s.life})`; c.fill(); }
    }
    if (S.sparks.length > 900) S.sparks.splice(0, S.sparks.length - 900);
  }
  function loop(t) { try { step(t); } catch (e) { send({ type: 'log', text: 'кадр: ' + e.message }); } if (!reduce) S.raf = requestAnimationFrame(loop); }

  function drawStar(c, x, y, s) { c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s);
    c.moveTo(x - s * 0.6, y - s * 0.6); c.lineTo(x + s * 0.6, y + s * 0.6); c.moveTo(x - s * 0.6, y + s * 0.6); c.lineTo(x + s * 0.6, y - s * 0.6); }

  function drawPart(c, p, kind, t, wind) {
    if (kind === 'dot') { c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fillStyle = `rgba(236,245,255,${p.o})`; c.fill(); return; }
    if (kind === 'streak') { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - (wind + p.vx) * 2.4, p.y - p.s * 2.6); c.strokeStyle = `rgba(236,245,255,${p.o * 0.8})`; c.lineWidth = p.r; c.lineCap = 'round'; c.stroke(); return; }
    if (kind === 'crystal') { const s = p.r * 2; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = p.o * S.dim; c.drawImage(SPR.crystal, -s, -s, s * 2, s * 2); c.restore(); return; }
    if (kind === 'petal') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t / 500 + p.ph)));
      c.beginPath(); c.moveTo(0, -p.r); c.bezierCurveTo(p.r, -p.r, p.r, p.r * 0.6, 0, p.r); c.bezierCurveTo(-p.r, p.r * 0.6, -p.r, -p.r, 0, -p.r); c.fillStyle = p.col; c.globalAlpha = p.o * S.dim; c.fill(); c.restore(); return; }
    if (kind === 'leaf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.6 + 0.4 * Math.abs(Math.sin(t / 600 + p.ph))); c.globalAlpha = p.o * S.dim;
      c.beginPath(); c.moveTo(0, -p.r); c.quadraticCurveTo(p.r * 0.9, -p.r * 0.2, 0, p.r); c.quadraticCurveTo(-p.r * 0.9, -p.r * 0.2, 0, -p.r); c.fillStyle = p.col; c.fill();
      c.beginPath(); c.moveTo(0, -p.r); c.lineTo(0, p.r * 1.3); c.strokeStyle = 'rgba(90,40,20,.6)'; c.lineWidth = 0.8; c.stroke(); c.restore(); return; }
    const a = (0.35 + 0.65 * Math.max(0, Math.sin(t / 700 + p.ph))) * p.o * S.dim;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(SPR.firefly, p.x - 14, p.y - 14, 28, 28); c.globalAlpha = S.dim; c.globalCompositeOperation = 'source-over';
  }

  function drawAurora(c, t, w) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const base = 50 + k * 34, amp = 22 + k * 8;
      const grad = c.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(93,224,181,0)'); grad.addColorStop(0.3, 'rgba(93,224,181,.55)'); grad.addColorStop(0.65, 'rgba(140,130,255,.5)'); grad.addColorStop(1, 'rgba(140,130,255,0)');
      c.globalAlpha = S.aurora * (0.28 + 0.12 * Math.sin(t / 800 + k));
      c.beginPath();
      for (let x = 0; x <= w; x += 16) { const y = base + Math.sin(x / 170 + t / 1300 + k * 2) * amp + Math.sin(x / 61 + t / 900) * 6; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      for (let x = w; x >= 0; x -= 16) { const y = base + 90 + Math.sin(x / 190 + t / 1500 + k) * amp; c.lineTo(x, y); }
      c.closePath(); c.fillStyle = grad; c.fill();
    }
    c.restore();
  }

  function drawGarland(c, t, w) {
    const span = 170, sag = 11, y0 = 1;
    c.strokeStyle = 'rgba(30,45,60,.9)'; c.lineWidth = 1.2; c.beginPath();
    for (let x = 0; x <= w; x += 4) { const u = (x % span) / span, y = y0 + sag * 4 * u * (1 - u); x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    const mode = C('garlandMode', 'twinkle'), n = Math.ceil(w / 24);
    for (let i = 0; i < n; i++) {
      const x = 12 + i * 24, u = (x % span) / span, y = y0 + sag * 4 * u * (1 - u) + 4;
      const b = SPR.bulbs[i % SPR.bulbs.length];
      let br = 1;
      if (mode === 'twinkle') br = 0.35 + 0.65 * Math.max(0, Math.sin(t / 380 + i * 1.7) * Math.sin(t / 970 + i * 0.6) + 0.35);
      else if (mode === 'chase') br = (i + Math.floor(t / 160)) % 4 === 0 ? 1 : 0.25;
      br = clamp(br, 0.15, 1);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = br * 0.85; c.drawImage(b.g, x - 15, y - 13, 30, 30);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.6 + 0.4 * br;
      c.beginPath(); c.ellipse(x, y + 2, 2.6, 3.6, 0, 0, TAU); c.fillStyle = b.c; c.fill();
      c.fillStyle = 'rgba(40,55,70,1)'; c.fillRect(x - 1.5, y - 2.5, 3, 2.5);
    }
    c.globalAlpha = 1;
  }

  // ---------- снеговик ----------
  function trySnowman() {
    if (S.snowmen.length >= 2) return;
    const pile = S.pile, win = 18;
    for (let i = win; i < pile.length - win; i += 6) {
      let sum = 0; for (let j = i - win / 2; j < i + win / 2; j++) sum += pile[j];
      if (sum / win < 14) continue;
      const x = i * COL;
      if (S.snowmen.some((s) => Math.abs(s.x - x) < 220) || x < 60 || x > S.w - 60) continue;
      // не лепим снеговика поверх кнопок и ссылок (например, Settings внизу слева)
      const under = [12, 30, 50].map((dy) => document.elementFromPoint(x, S.h - dy));
      if (under.some((n) => n && n.closest && n.closest('button, a, [role="button"], input, [contenteditable="true"]'))) continue;
      for (let j = i - win; j < i + win; j++) pile[j] *= 0.55;
      S.snowmen.push({ x, born: S.t, hit: null, tilt: rnd(-0.05, 0.05) });
      return;
    }
  }
  function drawSnowman(c, sm, t) {
    const grow = clamp((t - sm.born) / 1500, 0, 1), k = 1 - Math.pow(1 - grow, 3);
    const ci = clamp((sm.x / COL) | 0, 0, S.pile.length - 1), base = S.h - S.pile[ci] * 0.6;
    const r1 = 17 * k, r2 = 12 * k, r3 = 8.5 * k;
    const y1 = base - r1, y2 = y1 - r1 - r2 + 5 * k, y3 = y2 - r2 - r3 + 4 * k;
    sm.box = [sm.x - r1 - 4, y3 - r3 - 10, sm.x + r1 + 4, base];
    c.save(); c.translate(sm.x, base); c.rotate(sm.tilt + Math.sin(t / 1800) * 0.02); c.translate(-sm.x, -base);
    const ball = (y, r) => { const g = c.createRadialGradient(sm.x - r * 0.35, y - r * 0.4, r * 0.2, sm.x, y, r); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C9DDF0');
      c.beginPath(); c.arc(sm.x, y, r, 0, TAU); c.fillStyle = g; c.fill(); };
    ball(y1, r1); ball(y2, r2); ball(y3, r3);
    if (k > 0.8) {
      c.strokeStyle = '#6B4A2E'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sm.x - r2 * 0.8, y2); c.lineTo(sm.x - r2 * 1.9, y2 - 8); c.moveTo(sm.x - r2 * 1.6, y2 - 6); c.lineTo(sm.x - r2 * 1.9, y2 - 1);
      c.moveTo(sm.x + r2 * 0.8, y2); c.lineTo(sm.x + r2 * 1.9, y2 - 9); c.stroke();
      c.fillStyle = '#1C2530'; c.beginPath(); c.arc(sm.x - 3, y3 - 2, 1.3, 0, TAU); c.arc(sm.x + 3, y3 - 2, 1.3, 0, TAU); c.fill();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(sm.x, y2 - 4 + i * 4.5, 1.2, 0, TAU); c.fill(); }
      c.fillStyle = '#F08A2C'; c.beginPath(); c.moveTo(sm.x, y3 + 0.5); c.lineTo(sm.x + 9, y3 + 2); c.lineTo(sm.x, y3 + 3); c.fill();
      c.fillStyle = '#D63A3A'; c.fillRect(sm.x - r3, y3 + r3 - 3, r3 * 2, 3.5); c.fillRect(sm.x + r3 * 0.3, y3 + r3, 3.5, 8);
      c.fillStyle = '#1C2530'; c.fillRect(sm.x - r3 * 0.8, y3 - r3 - 1, r3 * 1.6, 2.5); c.fillRect(sm.x - r3 * 0.55, y3 - r3 - 10, r3 * 1.1, 9);
    }
    c.restore();
  }
  function hitSnowman(x, y) {
    for (let i = S.snowmen.length - 1; i >= 0; i--) {
      const b = S.snowmen[i].box;
      if (b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) {
        const sm = S.snowmen[i]; S.snowmen.splice(i, 1);
        for (let j = 0; j < 90; j++) { const a = Math.random() * TAU, sp = rnd(1, 6); S.sparks.push({ x: sm.x + rnd(-14, 14), y: rnd(b[1], b[3]), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 1, dec: rnd(0.01, 0.02), size: rnd(1.2, 3.5), g: 0.14 }); }
        const ci = (sm.x / COL) | 0; for (let j = ci - 12; j < ci + 12; j++) if (j >= 0 && j < S.pile.length) S.pile[j] = Math.min(24, S.pile[j] + 6);
        Sound.crunch(1.2);
        return true;
      }
    }
    return false;
  }

  // ---------- запотевшее стекло (⌥ + мышь) ----------
  const Fog = {
    tex: null, mask: null, mctx: null, lastWipe: 0, dirty: true, lastDraw: 0,
    resize() {
      const w = Math.max(1, S.w), h = Math.max(1, S.h);
      S.fogCv.width = w; S.fogCv.height = h;
      this.tex = document.createElement('canvas'); this.tex.width = w; this.tex.height = h;
      const g = this.tex.getContext('2d');
      g.fillStyle = 'rgba(205,225,245,0.075)'; g.fillRect(0, 0, w, h);
      const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      v.addColorStop(0, 'rgba(215,232,250,0)'); v.addColorStop(1, 'rgba(215,232,250,0.20)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      for (let i = 0; i < w * h / 900; i++) { g.fillStyle = `rgba(235,245,255,${rnd(0.03, 0.12)})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rnd(0.4, 1.6), 0, TAU); g.fill(); }
      const old = this.mask;
      this.mask = document.createElement('canvas'); this.mask.width = w; this.mask.height = h; this.mctx = this.mask.getContext('2d');
      if (old) this.mctx.drawImage(old, 0, 0);
      this.dirty = true;
    },
    wipe(x0, y0, x1, y1) {
      const m = this.mctx; m.globalCompositeOperation = 'source-over'; m.strokeStyle = '#fff'; m.lineCap = 'round'; m.lineJoin = 'round';
      m.lineWidth = 30; m.beginPath(); m.moveTo(x0, y0); m.lineTo(x1, y1); m.stroke();
      this.lastWipe = performance.now(); this.dirty = true;
    },
    tick(now) {
      if (!C('fog', true) || C('enabled', true) === false) { if (S.fogCv.style.display !== 'none') S.fogCv.style.display = 'none'; return; }
      if (S.fogCv.style.display === 'none') { S.fogCv.style.display = ''; this.dirty = true; }
      if (now - this.lastWipe < 120000 && now - this.lastDraw > 90) {
        const m = this.mctx; m.globalCompositeOperation = 'destination-out'; m.fillStyle = 'rgba(0,0,0,0.004)'; m.fillRect(0, 0, this.mask.width, this.mask.height); this.dirty = true;
      }
      if (!this.dirty || now - this.lastDraw < 60) return;
      const g = S.fogCtx; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S.fogCv.width, S.fogCv.height);
      g.globalAlpha = S.dim < 0.9 ? 0.5 : 1; g.drawImage(this.tex, 0, 0); g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out'; g.drawImage(this.mask, 0, 0); g.globalCompositeOperation = 'source-over';
      this.dirty = false; this.lastDraw = now;
    },
  };

  // ---------- звук (всё синтезируется, без файлов) ----------
  const Sound = {
    ctx: null, master: null, amb: null, ambKind: null, crackle: 0,
    ensure() {
      if (!this.ctx) { try { this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); } catch { return false; } }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.master.gain.value = C('soundVolume', 0.35);
      return true;
    },
    noise(sec, brown) {
      const n = this.ctx.sampleRate * sec, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { const wv = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * wv) / 1.02; d[i] = last * 3.5; } else d[i] = wv; }
      return b;
    },
    setAmbient(kind) {
      if (kind === this.ambKind) { if (this.master) this.master.gain.value = C('soundVolume', 0.35); return; }
      this.stopAmbient(); this.ambKind = kind;
      if (kind === 'off' || !this.ensure()) return;
      const a = this.ctx, nodes = [];
      if (kind === 'wind') {
        const src = a.createBufferSource(); src.buffer = this.noise(4); src.loop = true;
        const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.9;
        const g = a.createGain(); g.gain.value = 0.55;
        const l1 = a.createOscillator(); l1.frequency.value = 0.07; const l1g = a.createGain(); l1g.gain.value = 320; l1.connect(l1g); l1g.connect(bp.frequency);
        const l2 = a.createOscillator(); l2.frequency.value = 0.13; const l2g = a.createGain(); l2g.gain.value = 0.3; l2.connect(l2g); l2g.connect(g.gain);
        src.connect(bp); bp.connect(g); g.connect(this.master); src.start(); l1.start(); l2.start();
        nodes.push(src, l1, l2);
      } else if (kind === 'fire') {
        const src = a.createBufferSource(); src.buffer = this.noise(4, true); src.loop = true;
        const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 450;
        const g = a.createGain(); g.gain.value = 0.5; src.connect(lp); lp.connect(g); g.connect(this.master); src.start(); nodes.push(src);
        const crack = () => {
          if (this.ambKind !== 'fire') return;
          const n = a.createBufferSource(); n.buffer = this.noise(0.03);
          const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = rnd(1500, 4000);
          const eg = a.createGain(); const t0 = a.currentTime; eg.gain.setValueAtTime(rnd(0.15, 0.6), t0); eg.gain.exponentialRampToValueAtTime(0.001, t0 + rnd(0.01, 0.04));
          n.connect(hp); hp.connect(eg); eg.connect(this.master); n.start();
          this.crackle = setTimeout(crack, Math.random() < 0.2 ? rnd(20, 60) : rnd(120, 650));
        };
        crack();
      }
      this.amb = nodes;
    },
    stopAmbient() { clearTimeout(this.crackle); (this.amb || []).forEach((n) => { try { n.stop(); } catch {} }); this.amb = null; this.ambKind = null; },
    burst(dur, freq, vol, type = 'bandpass') {
      if (!this.ensure()) return;
      const a = this.ctx, n = a.createBufferSource(); n.buffer = this.noise(dur);
      const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
      const g = a.createGain(), t0 = a.currentTime; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      n.connect(f); f.connect(g); g.connect(this.master); n.start();
    },
    crunch(v = 1) { if (C('clickSound', false) && C('sound', 'off') !== 'off' || C('clickSound', false)) this.burst(0.09, rnd(1200, 2000), 0.5 * v); },
    // --- звук салюта: свист ракеты, бабах (с задержкой, как издалека), треск ---
    fwOn() { return C('fireworksSound', true) && C('enabled', true) !== false && this.ensure(); },
    white() { return this._w || (this._w = this.noise(2)); },
    brown() { return this._b || (this._b = this.noise(3, true)); },
    shot(buf, at, dur, filters, vol, attack = 0.004) {
      const a = this.ctx, n = a.createBufferSource(); n.buffer = buf;
      let node = n;
      for (const [type, freq, q] of filters) { const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; node.connect(f); node = f; }
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      node.connect(g); g.connect(this.master); n.start(at, Math.random() * (buf.duration - dur - 0.05 > 0 ? buf.duration - dur - 0.05 : 0), dur + 0.05);
      return g;
    },
    whoosh() {
      if (!this.fwOn()) return;
      const a = this.ctx, t0 = a.currentTime, n = a.createBufferSource(); n.buffer = this.white();
      const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(rnd(500, 800), t0); bp.frequency.exponentialRampToValueAtTime(rnd(2200, 3400), t0 + 1);
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
      n.connect(bp); bp.connect(g); g.connect(this.master); n.start(t0, 0, 1.2);
    },
    boom(k = 1) {
      if (!this.fwOn()) return;
      const at = this.ctx.currentTime + rnd(0.18, 0.5);
      this.shot(this.brown(), at, 1.8 * k, [['lowpass', 140, 0.7]], 0.95 * Math.min(1.2, k), 0.006);
      this.shot(this.white(), at, 0.5, [['lowpass', 900, 0.5]], 0.35 * k, 0.003);
      this.shot(this.white(), at, 0.09, [['highpass', 1800]], 0.25, 0.002);
    },
    crackle(k = 1) {
      if (!this.fwOn()) return;
      const t0 = this.ctx.currentTime;
      for (let i = 0; i < 40 * k; i++) this.shot(this.white(), t0 + rnd(0, 1.3), rnd(0.006, 0.02), [['highpass', rnd(2500, 6000)]], rnd(0.05, 0.22), 0.001);
    },
    chime() {
      if (!C('fireworksSound', true) && C('sound', 'off') === 'off' && !C('clickSound', false)) return;
      if (!this.ensure()) return;
      const a = this.ctx; [1318.5, 1975.5, 2637].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + i * 0.12;
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
        o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + 1.3); });
    },
    destroy() { this.stopAmbient(); if (this.ctx) this.ctx.close().catch(() => {}); this.ctx = null; },
  };

  // ---------- агент: работает / закончил ----------
  const composer = () => document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [aria-label="Message input"]');
  function agentSignal() {
    const box = document.querySelector('[data-testid="agent-input-box"]');
    const inBox = box && box.querySelector('button[aria-label^="Stop" i], button[aria-label^="Cancel" i], button[aria-label*="interrupt" i], [data-testid*="stop" i]');
    const any = document.querySelector('[data-testid*="thinking" i], [data-testid*="generating" i], [data-testid*="streaming" i], [aria-label*="Stop generating" i], [aria-label*="Stop agent" i]');
    return !!(inBox || any);
  }
  let mo = null;
  function watchAgent() {
    mo = new MutationObserver((list) => {
      for (const m of list) {
        const n = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!n || n.closest('#agy-winter-ui, #agy-winter, [data-testid="agent-input-box"], [data-testid="conversation-list-sidebar"]')) continue;
        S.agent.muts++;
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    every(500, () => {
      const a = S.agent, now = performance.now();
      const sig = agentSignal();
      if (a.muts > 6) { a.busyWin++; a.quietWin = 0; } else { a.quietWin++; if (a.muts < 2) a.busyWin = 0; }
      a.muts = 0;
      const working = sig || a.busyWin >= 4 || (a.working && a.quietWin < 6);
      if (working && !a.working) { a.working = true; a.since = now; }
      else if (!working && a.working) {
        a.working = false;
        if (now - a.since > 5000 && C('agentReact', true) && C('enabled', true) !== false) { celebrate(0, 3); setTimeout(() => Sound.chime(), 700); }
      }
    });
  }

  // ---------- верхняя плашка: погода и отсчёт до Нового года ----------
  const TZ_IDS = ['local', 'Europe/Moscow', 'Asia/Bishkek', 'Asia/Almaty', 'Asia/Tashkent', 'Asia/Dushanbe', 'Europe/Minsk', 'Europe/Kyiv', 'Asia/Yekaterinburg',
    'Asia/Novosibirsk', 'Asia/Vladivostok', 'Europe/Istanbul', 'Asia/Dubai', 'Europe/Berlin', 'Europe/London', 'America/New_York'];
  const tzName = (id) => (id === 'local' ? tr('tzLocal') : tr('tz')[id] || id.split('/').pop().replace(/_/g, ' '));
  const localTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
  function tzOffset(tz) {
    try { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz === 'local' ? undefined : tz, timeZoneName: 'shortOffset' }).formatToParts(new Date());
      return (p.find((x) => x.type === 'timeZoneName') || {}).value || ''; } catch { return ''; }
  }
  // сколько осталось до 1 января 00:00 в выбранном часовом поясе
  function untilNY() {
    const tz = C('countdownTz', 'local'), now = new Date();
    let z;
    if (tz === 'local') z = { y: now.getFullYear(), mo: now.getMonth() + 1, d: now.getDate(), h: now.getHours(), mi: now.getMinutes(), s: now.getSeconds() };
    else {
      try {
        const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now)) p[x.type] = x.value;
        z = { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
      } catch { return untilNY.call(null, (S.cfg.countdownTz = 'local')); }
    }
    const wall = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi, z.s) + now.getMilliseconds();
    return { left: Date.UTC(z.y + 1, 0, 1) - wall, jan1: z.mo === 1 && z.d === 1, year: z.y + 1, cur: z.y, firstMinute: z.mo === 1 && z.d === 1 && z.h === 0 && z.mi === 0 };
  }
  const tzLabel = () => { const tz = C('countdownTz', 'local'); return tz === 'local' ? '' : tzName(tz); };
  const p2 = (v) => String(v).padStart(2, '0');
  let prevLeft = null, bigShown = null, nyHold = 0;
  function bigText(text, cls) {
    const b = S.big; if (!b) return;
    if (text === bigShown) return;
    bigShown = text;
    if (!text) { b.className = 'agw-big'; b.textContent = ''; return; }
    b.className = 'agw-big'; void b.offsetWidth; b.textContent = text; b.className = 'agw-big show ' + (cls || '');
  }
  function newYear(year) {
    S.nyYear = year;
    bigText(tr('happy'), 'ny'); nyHold = performance.now() + 7000;
    if (C('fireworks', true)) FW.start('finale', S.rehearsal ? 45 : 95, String(year));
    Sound.chime();
  }
  // блок отсчёта: плитки с числами (в плашке — коротко, в панели — крупно и словами)
  function cdBlock(size) {
    const units = {}, wrap = el('span', { class: 'agw-cd ' + size });
    for (const k of ['d', 'h', 'm', 's']) {
      const n = el('b', { class: 'agw-n' }), l = el('i', { class: 'agw-l' }), u = el('span', { class: 'agw-u' }, [n, l]);
      units[k] = { u, n, l }; wrap.appendChild(u);
    }
    const msg = el('span', { class: 'agw-cd-msg' }); msg.hidden = true; wrap.appendChild(msg);
    return { wrap, units, msg, size };
  }

  function renderCd(ref, cd) {
    if (cd.msg) { ref.msg.textContent = cd.msg; ref.msg.hidden = false; for (const k in ref.units) ref.units[k].u.hidden = true; return; }
    ref.msg.hidden = true;
    const show = cd.d >= 1 ? 'dhm' : 'hms', lg = ref.size === 'lg';
    for (const k of ['d', 'h', 'm', 's']) {
      const x = ref.units[k]; x.u.hidden = !show.includes(k);
      if (x.u.hidden) continue;
      const v = k === 'd' ? String(cd.d) : p2(cd[k]);
      if (x.n.textContent !== v) { x.n.textContent = v; x.n.classList.remove('flip'); void x.n.offsetWidth; x.n.classList.add('flip'); }
      const lab = lg ? tr('long')[k](cd[k]) : tr('short')[k]; if (x.l.textContent !== lab) x.l.textContent = lab;
    }
  }
  function tickChip() {
    if (!UI.chip) return;
    const wx = S.weather, hasWx = !!(wx && typeof wx.temp === 'number');
    const on = C('enabled', true) !== false;
    const u = untilNY();
    let left = u.left;
    const year = u.year;
    if (S.rehearsal) left = S.rehearsal.end - performance.now();
    const label = tzLabel();
    let cd = null;
    if (C('countdown', true)) {
      if (u.jan1 && !S.rehearsal) cd = { msg: tr('happyYear')(u.cur) };
      else if (left >= 0) cd = { d: Math.floor(left / 864e5), h: Math.floor(left / 36e5) % 24, m: Math.floor(left / 6e4) % 60, s: Math.floor(left / 1e3) % 60 };
    }
    // плашка в верхней панели
    UI.chipWx.hidden = !hasWx;
    if (hasWx) {
      const t = Math.round(wx.temp), kind = wxKind(wx.code, wx.isDay);
      UI.chipTemp.textContent = `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}°`;
      UI.chipCity.textContent = wx.geo ? wx.geo.name : '';
      if (UI.chipWxIcon.dataset.k !== kind) { UI.chipWxIcon.dataset.k = kind; UI.chipWxIcon.replaceChildren(ic(I[kind], 14)); }
    }
    UI.chipSep.hidden = !(hasWx && cd);
    UI.chipNy.hidden = !cd;
    if (cd) renderCd(UI.chipCd, cd);
    UI.chipTz.hidden = !(cd && label && !cd.msg); UI.chipTz.textContent = label;
    UI.chip.title = tr('chipTitle')(year, label, tzOffset(C('countdownTz', 'local')));
    // крупный отсчёт в шапке панели
    if (UI.heroCd) {
      UI.hero.classList.toggle('nocd', !cd);
      if (cd) renderCd(UI.heroCd, cd);
      UI.heroLbl.textContent = !cd ? tr('cdOff') : cd.msg ? tr('cdDone') : tr('cdUntil')(year, label);
    }
    // последние 10 секунд — большие цифры, в полночь — финал
    const now = performance.now();
    if (on && C('countdown', true) && left > 0 && left <= 10500) bigText(String(Math.ceil(left / 1000)), 'num');
    else if (now > nyHold) bigText('');
    const crossed = (prevLeft !== null && prevLeft > 0 && prevLeft < 20000 && (left <= 0 || left > 1e9)) || (u.firstMinute && !S._nyDone && !S.rehearsal);
    if (crossed && on) { const reh = !!S.rehearsal; if (!reh) S._nyDone = true; newYear(reh ? year : u.cur + (left > 1e9 ? 0 : 1)); S.rehearsal = null; }
    if (S.rehearsal && left <= 0) S.rehearsal = null;
    prevLeft = left;
    UI.chip.hidden = !on || (!hasWx && !cd);
    // снежинку ставим сразу за кнопкой поиска: на Windows и Linux кнопки слева расположены иначе, чем на Mac
    const srch = document.querySelector('[data-testid="sidebar-search-button"]');
    const sr = srch && srch.getBoundingClientRect();
    if (sr && sr.width && sr.top < 60) { UI.btn.style.left = Math.round(sr.right + 6) + 'px'; UI.btn.style.top = Math.round(sr.top + (sr.height - 28) / 2) + 'px'; }
    // ставим плашку слева от кнопки «⋮», чтобы не закрывать название чата
    const more = document.querySelector('[data-testid="titlebar-more-actions"]');
    const r = more && more.getBoundingClientRect();
    if (r && r.width) { UI.chip.style.left = 'auto'; UI.chip.style.right = Math.round(W.innerWidth - r.left + 8) + 'px'; }
    else { UI.chip.style.left = ''; UI.chip.style.right = ''; }
  }

  // ---------- ввод ----------
  const inUI = (e) => !!(e.target && e.target.closest && e.target.closest('#agy-winter-ui'));
  const isEditable = (n) => n && (n.isContentEditable || n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /^(text|search|)$/.test(n.type)));
  function caretPoint(target) {
    try {
      const sel = getSelection();
      if (sel && sel.rangeCount) { const r = sel.getRangeAt(0).getClientRects(); const last = r[r.length - 1]; if (last && last.width + last.height > 0) return [last.right, last.top]; }
    } catch {}
    const b = target.getBoundingClientRect(); return [b.left + 16, b.top + b.height / 2];
  }
  function attachInput() {
    on(W, 'resize', size);
    on(W, 'pointermove', (e) => {
      S.pmx = S.mx; S.pmy = S.my; S.mx = e.clientX; S.my = e.clientY;
      if (C('enabled', true) === false) return;
      const dx = S.pmx > -900 ? S.mx - S.pmx : 0, dy = S.pmy > -900 ? S.my - S.pmy : 0;
      if (C('windMouse', true) && Math.abs(dx) > 6) S.gust = clamp(S.gust + dx * 0.012, -5, 5);
      if (e.altKey && C('fog', true) && S.pmx > -900) Fog.wipe(S.pmx, S.pmy, S.mx, S.my);
      if (!C('mouse', true)) return;
      const sp = Math.hypot(dx, dy);
      if (sp > 2 && !inUI(e) && !e.altKey) for (let i = 0; i < Math.min(3, sp / 6); i++)
        S.sparks.push({ x: S.mx + rnd(-4, 4), y: S.my + rnd(-4, 4), vx: rnd(-0.3, 0.3), vy: rnd(-0.3, 0.3), life: 1, dec: rnd(0.02, 0.04), size: rnd(2, 5), star: true });
      if (!reduce && S.media.firstChild) { const nx = S.mx / S.w - 0.5, ny = S.my / S.h - 0.5; S.media.style.translate = `${-nx * 16}px ${-ny * 10}px`; }
    }, { capture: true, passive: true });
    on(document, 'mouseout', (e) => { if (!e.relatedTarget) { S.mx = S.my = S.pmx = S.pmy = -999; S.media.style.translate = ''; } }, { capture: true, passive: true });
    on(W, 'pointerdown', (e) => {
      if (C('sound', 'off') !== 'off' || C('clickSound', false)) { Sound.ensure(); Sound.setAmbient(C('sound', 'off')); }
      if (inUI(e)) return;
      if (UI.open) setOpen(false);
      if (C('enabled', true) === false) return;
      if (hitSnowman(e.clientX, e.clientY)) return;
      if (!C('mouse', true) || !C('clickBurst', true)) return;
      const x = e.clientX, y = e.clientY;
      for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, s = rnd(1.5, 6); S.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, dec: rnd(0.01, 0.022), size: rnd(1, 3.2), g: 0.06 }); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.sparks.push({ x, y, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, life: 1, dec: 0.028, size: 2.5, star: true }); }
      Sound.crunch(0.7);
    }, { capture: true, passive: true });
    on(W, 'dblclick', (e) => {
      if (inUI(e) || C('enabled', true) === false || !C('snowballs', true) || isEditable(e.target)) return;
      S.balls.push({ sx: S.w / 2 + rnd(-120, 120), sy: S.h + 20, tx: e.clientX, ty: e.clientY, t0: performance.now(), dur: 420, arc: rnd(90, 160) });
    }, { capture: true, passive: true });
    on(W, 'keydown', (e) => {
      if (e.key === 'Escape' && UI.open) { setOpen(false); return; }
      if (C('hotkey', true) && e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyW') {
        e.preventDefault(); e.stopPropagation();
        const v = C('enabled', true) === false;
        change('enabled', v); toast(v ? tr('on') : tr('off')(KEY));
        return;
      }
      const t = e.target;
      if (isEditable(t) && !inUI(e)) {
        S.lastType = performance.now();
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && C('sendVortex', true) && t.closest('[data-testid="agent-input-box"]')) {
          const before = (t.innerText || t.value || '').trim().length;
          setTimeout(() => {
            const box = composer() || t; const after = ((box.innerText || box.value || '')).trim().length;
            if (before > 0 && after === 0 && C('enabled', true) !== false) { const b = box.getBoundingClientRect(); vortex(b.left + b.width / 2, b.top + b.height / 2); }
          }, 140);
        }
      }
    }, { capture: true });
    on(document, 'input', (e) => {
      const t = e.target;
      if (!isEditable(t) || inUI(e)) return;
      S.lastType = performance.now();
      if (!C('typingFlakes', true) || C('enabled', true) === false) return;
      const [x, y] = caretPoint(t);
      for (let i = 0; i < 3; i++) S.sparks.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 4), vx: rnd(-0.6, 0.6), vy: rnd(-1.8, -0.6), life: 1, dec: rnd(0.025, 0.04), size: rnd(0.8, 1.8), g: -0.005 });
    }, { capture: true, passive: true });
    on(document, 'click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('[data-testid="agent-input-box"] button');
      if (!b || !C('sendVortex', true) || C('enabled', true) === false) return;
      const label = (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('data-testid') || '');
      if (/send|submit|отправ/i.test(label)) { const r = (composer() || b).getBoundingClientRect(); vortex(r.left + r.width / 2, r.top + r.height / 2); }
    }, { capture: true, passive: true });
  }

  // ---------- фон и слайд-шоу ----------
  function showMediaEntry(entry) {
    const old = Array.from(S.media.children);
    let node;
    if (entry.type === 'video') {
      node = el('video', { muted: '' }); node.muted = true; node.loop = true; node.autoplay = true; node.playsInline = true;
      node.onloadeddata = () => { S.mediaStatus = 'video-ok'; }; node.onerror = () => { S.mediaStatus = 'video-error'; };
      node.src = entry.url; node.play().catch(() => {});
    } else {
      node = el('img', { alt: '' });
      node.onload = () => { S.mediaStatus = 'image-ok'; };
      node.onerror = () => { S.mediaStatus = 'image-error'; };
      node.src = entry.url;
      if (C('kenBurns', true)) {
        node.classList.add('agw-kb');
        node.style.setProperty('--agw-kb-dur', Math.max(12, C('slideshow', false) ? C('slideshowSeconds', 60) : 40) + 's');
        node.style.transformOrigin = `${rnd(20, 80)}% ${rnd(20, 80)}%`;
      }
    }
    node.classList.add('agw-m');
    S.media.appendChild(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('in')));
    for (const o of old) { o.classList.remove('in'); setTimeout(() => o.remove(), 1600); }
  }
  function trimCache() {
    const keys = Array.from(M.cache.keys());
    while (keys.length > 6) { const k = keys.shift(); if (k === M.current) { keys.push(k); continue; } URL.revokeObjectURL(M.cache.get(k).url); M.cache.delete(k); }
  }

  // ---------- день и ночь ----------
  function applyPhase() { S.phase = C('dayNight', true) ? resolvePhase() : 'night'; S.root.dataset.phase = S.phase; }

  // ---------- подсказки ----------
  let toastTimer = 0;
  function toast(text) {
    if (!UI.toast) return;
    UI.toast.textContent = text; UI.toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => UI.toast.classList.remove('show'), 2600);
  }

  // ---------- панель настроек ----------
  const UI = { wrap: null, btn: null, chip: null, toast: null, panel: null, open: !!W.__agyWinterUIOpen, thumbs: null, ctl: [], thumbUrls: [], state: null, sendTimer: null, autostart: null, weatherNote: null };
  const openSecs = W.__agyWinterSecs || (W.__agyWinterSecs = { bg: true });

  function setOpen(v) {
    UI.open = v; W.__agyWinterUIOpen = v;
    UI.panel.hidden = !v; UI.btn.classList.toggle('on', v);
    if (v) send({ type: 'hello' });
  }
  function change(key, value, immediate) {
    S.cfg = Object.assign({}, S.cfg, { [key]: value });
    api.init(S.cfg);
    clearTimeout(UI.sendTimer);
    const go = () => send({ type: 'set', key, value });
    if (immediate) go(); else UI.sendTimer = setTimeout(go, 200);
  }
  const reg = (o) => { UI.ctl.push(o); return o.node; };
  function toggle(key, label, def = true, hint) {
    const input = el('input', { type: 'checkbox', class: 'agw-switch' });
    input.addEventListener('change', () => change(key, input.checked, true));
    return reg({ key, def, kind: 'bool', input, node: el('label', { class: 'agw-toggle', title: hint || '' }, [el('span', { text: label }), input]) });
  }
  function slider(key, label, min, max, stepv, def, fmt) {
    const out = el('output', { class: 'agw-val' });
    const input = el('input', { type: 'range', min, max, step: stepv, class: 'agw-range' });
    input.addEventListener('input', () => { const v = Number(input.value); out.textContent = fmt(v); change(key, v); });
    return reg({ key, def, kind: 'num', input, out, fmt, node: el('label', { class: 'agw-slider' }, [el('span', { text: label }), input, out]) });
  }
  function seg(key, options, def) {
    const btns = options.map(([v, l]) => el('button', { type: 'button', class: 'agw-seg-b', 'data-v': v, text: l, onclick: () => change(key, v, true) }));
    return reg({ key, def, kind: 'seg', btns, node: el('div', { class: 'agw-seg', role: 'group' }, btns) });
  }
  function select(key, options, def) {
    const s = el('select', { class: 'agw-select' }, options.map(([v, l]) => { const o = el('option', { value: v }); o.textContent = l; return o; }));
    s.addEventListener('change', () => change(key, s.value, true));
    s.addEventListener('keydown', (e) => e.stopPropagation());
    return reg({ key, def, kind: 'select', input: s, node: s });
  }
  function section(id, title, icon, kids) {
    const d = el('details', { class: 'agw-det' }, [el('summary', {}, [el('span', { class: 'agw-st' }, [ic(icon, 15), el('span', { text: title })])]), el('div', { class: 'agw-sec' }, kids)]);
    d.open = !!openSecs[id];
    d.addEventListener('toggle', () => { openSecs[id] = d.open; });
    return d;
  }

  function buildUI() {
    UI.lang = LANG; UI.ctl = [];
    const btn = el('button', { class: 'agw-btn', type: 'button', title: tr('settingsTitle')(KEY), 'aria-label': tr('settings'), onclick: () => setOpen(!UI.open) }, [flakeIcon(16)]);
    const chipWxIcon = el('span', { class: 'agw-wi' }), chipTemp = el('b', { class: 'agw-temp' }), chipCity = el('span', { class: 'agw-cityn' });
    const chipWx = el('span', { class: 'agw-chip-wx' }, [chipWxIcon, chipTemp, chipCity]);
    const chipSep = el('span', { class: 'agw-chip-sep' });
    const chipCd = cdBlock('sm');
    const chipNy = el('span', { class: 'agw-chip-ny' }, [treeIcon(15), chipCd.wrap]);
    const chipTz = el('span', { class: 'agw-chip-tz' });
    const chip = el('button', { class: 'agw-chip', type: 'button', onclick: () => setOpen(!UI.open) }, [el('span', { class: 'agw-shine' }), chipWx, chipSep, chipNy, chipTz]);
    Object.assign(UI, { chipWxIcon, chipTemp, chipCity, chipWx, chipSep, chipCd, chipNy, chipTz });
    // шапка панели: горы, северное сияние, звёзды и крупный отсчёт
    const heroCd = cdBlock('lg'), heroLbl = el('div', { class: 'agw-hero-lbl' });
    const art = svg('svg', { class: 'agw-hero-art', viewBox: '0 0 372 190', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, [
      svg('defs', {}, [
        svg('linearGradient', { id: 'agwAur', x1: '0', y1: '0', x2: '1', y2: '0' }, [
          svg('stop', { offset: '0', 'stop-color': '#5DE0B5', 'stop-opacity': '0' }), svg('stop', { offset: '.3', 'stop-color': '#5DE0B5', 'stop-opacity': '.75' }),
          svg('stop', { offset: '.65', 'stop-color': '#8C82FF', 'stop-opacity': '.6' }), svg('stop', { offset: '1', 'stop-color': '#8C82FF', 'stop-opacity': '0' })]),
        svg('filter', { id: 'agwBlur', x: '-20%', y: '-50%', width: '140%', height: '200%' }, [svg('feGaussianBlur', { stdDeviation: '9' })]),
        svg('linearGradient', { id: 'agwSnow', x1: '0', y1: '0', x2: '0', y2: '1' }, [svg('stop', { offset: '0', 'stop-color': '#EAF4FF' }), svg('stop', { offset: '1', 'stop-color': '#9FC2E4' })]),
      ]),
      svg('path', { class: 'agw-aur', d: 'M-20 70 C 60 20, 130 95, 210 50 S 340 10, 400 55 L400 95 C 330 60, 260 120, 200 90 S 60 70,-20 115Z', fill: 'url(#agwAur)', filter: 'url(#agwBlur)' }),
      ...Array.from({ length: 34 }, (_, i) => svg('circle', { class: 'agw-tw', cx: String((i * 97) % 372), cy: String(8 + (i * 53) % 95), r: i % 6 ? '.7' : '1.2', fill: '#EAF2FF', style: `animation-delay:${(i * 0.37) % 3}s` })),
      svg('circle', { cx: '262', cy: '28', r: '10', fill: '#F2F6FF', opacity: '.9' }), svg('circle', { cx: '266.5', cy: '25.5', r: '9', fill: '#0A1830', opacity: '.92' }),
      svg('path', { d: 'M0 150 L45 118 L80 138 L130 96 L175 132 L220 104 L262 140 L305 110 L350 136 L372 124 V190 H0Z', fill: '#16305A', opacity: '.9' }),
      svg('path', { d: 'M130 96 L117 107 L125 106 L136 113 L143 104Z M305 110 L294 119 L302 118 L311 124 L316 116Z M220 104 L211 112 L218 111 L226 116Z', fill: 'url(#agwSnow)', opacity: '.85' }),
      svg('path', { d: 'M0 166 L60 142 L120 162 L190 140 L250 160 L320 144 L372 158 V190 H0Z', fill: '#0D2140' }),
      ...Array.from({ length: 16 }, (_, i) => { const x = i * 24 + ((i * 13) % 9), h = 16 + ((i * 29) % 16);
        return svg('path', { d: `M${x} 190 L${x + 7} ${190 - h} L${x + 14} 190Z`, fill: '#081429' }); }),
      svg('rect', { y: '184', width: '372', height: '6', fill: '#DDEBFA', opacity: '.18' }),
    ]);
    const toastEl = el('div', { class: 'agw-toast', role: 'status' });
    const master = el('input', { type: 'checkbox', class: 'agw-switch' });
    master.addEventListener('change', () => change('enabled', master.checked, true));
    UI.ctl.push({ key: 'enabled', def: true, kind: 'bool', input: master });
    const thumbs = el('div', { class: 'agw-thumbs' });
    const city = el('input', { type: 'text', class: 'agw-text', placeholder: tr('cityPh'), maxlength: '60', spellcheck: 'false' });
    city.addEventListener('change', () => change('weatherCity', city.value.trim(), true));
    city.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') city.blur(); });
    UI.ctl.push({ key: 'weatherCity', def: '', kind: 'text', input: city });
    const weatherNote = el('div', { class: 'agw-note' });
    const autostart = el('input', { type: 'checkbox', class: 'agw-switch' });
    autostart.addEventListener('change', () => send({ type: 'autostart', on: autostart.checked }));
    const pct = (v) => Math.round(v * 100) + '%';

    const panel = el('div', { class: 'agw-panel', role: 'dialog', 'aria-label': tr('settings') }, [
      el('div', { class: 'agw-hero' }, [
        art,
        el('div', { class: 'agw-hero-top' }, [
          el('div', { class: 'agw-title' }, [el('span', { class: 'agw-logo' }, [flakeIcon(16)]), el('div', {}, [el('div', { class: 'agw-t1', text: tr('title') }), el('div', { class: 'agw-t2', text: 'Antigravity Winter' })])]),
          master]),
        el('div', { class: 'agw-hero-cd' }, [heroCd.wrap, heroLbl]),
      ]),
      el('div', { class: 'agw-presets' }, [
        el('button', { type: 'button', title: tr('cozyT'), onclick: () => send({ type: 'preset', name: 'cozy' }) }, [ic(I.mug, 18), el('span', { text: tr('cozy') })]),
        el('button', { type: 'button', title: tr('blizzardT'), onclick: () => send({ type: 'preset', name: 'blizzard' }) }, [ic(I.wind, 18), el('span', { text: tr('blizzard') })]),
        el('button', { type: 'button', title: tr('minimalT'), onclick: () => send({ type: 'preset', name: 'minimal' }) }, [ic(I.star, 18), el('span', { text: tr('minimal') })]),
      ]),
      section('bg', tr('sBg'), I.image, [
        el('div', { class: 'agw-row-r' }, [el('button', { class: 'agw-link', type: 'button', text: tr('openFolder'), onclick: () => send({ type: 'openFolder' }) })]),
        thumbs,
        el('button', { class: 'agw-add', type: 'button', onclick: () => send({ type: 'pick' }) }, [el('span', { class: 'agw-plus', text: '+' }), el('span', { text: tr('pick') })]),
        slider('backgroundOpacity', tr('brightness'), 0.05, 1, 0.05, 0.22, pct),
        slider('backgroundBlur', tr('blur'), 0, 20, 1, 0, (v) => v + ' px'),
        el('div', { class: 'agw-grid' }, [toggle('slideshow', tr('slideshow'), false), toggle('kenBurns', tr('kenBurns'))]),
        slider('slideshowSeconds', tr('every'), 5, 600, 5, 60, (v) => v < 60 ? v + ' ' + tr('sec') : Math.round(v / 6) / 10 + ' ' + tr('min')),
      ]),
      section('weather', tr('sWeather'), I.cloudSnow, [
        el('div', { class: 'agw-lbl', text: tr('season') }),
        seg('season', ['auto', 'winter', 'spring', 'summer', 'autumn'].map((v) => [v, tr('seasons')[v]]), 'winter'),
        el('div', { class: 'agw-lbl', text: tr('weather') }),
        seg('weather', ['light', 'blizzard', 'flakes', 'clear', 'real'].map((v) => [v, tr('weathers')[v]]), 'light'),
        el('div', { class: 'agw-city' }, [city, el('button', { type: 'button', class: 'agw-mini', text: tr('refresh'), onclick: () => send({ type: 'weatherRefresh' }) })]),
        weatherNote,
        slider('flakes', tr('flakes'), 0, 600, 10, 140, String),
        el('div', { class: 'agw-grid' }, [toggle('windMouse', tr('windMouse')), toggle('dayNight', tr('dayNight'))]),
      ]),
      section('holiday', tr('sHoliday'), I.gift, [
        el('div', { class: 'agw-grid' }, [toggle('countdown', tr('countdown')), toggle('fireworks', tr('fireworks')), toggle('fireworksSound', tr('fireworksSound')), toggle('garland', tr('garland')), toggle('snowman', tr('snowman'))]),
        el('div', { class: 'agw-lbl', text: tr('nyTz') }),
        select('countdownTz', TZ_IDS.map((v) => [v, v === 'local' ? `${tr('tzLocal')}${localTz ? ' (' + tzName(TZ_IDS.includes(localTz) ? localTz : 'x/' + localTz.split('/').pop()) + ')' : ''} · ${tzOffset('local')}` : `${tzName(v)} · ${tzOffset(v)}`]), 'local'),
        el('div', { class: 'agw-lbl', text: tr('garland') }),
        seg('garlandMode', ['twinkle', 'chase', 'steady'].map((v) => [v, tr('garlandModes')[v]]), 'twinkle'),
        el('div', { class: 'agw-two' }, [
          el('button', { class: 'agw-add', type: 'button', title: tr('fwBtnT'), onclick: () => { FW.start('mini', 25, String(nextYear())); setOpen(false); } }, [el('span', { text: tr('fwBtn') })]),
          el('button', { class: 'agw-add', type: 'button', title: tr('rehearsalT'), onclick: () => { S.rehearsal = { end: performance.now() + 10400 }; prevLeft = null; setOpen(false); } }, [el('span', { text: tr('rehearsal') })]),
        ]),
      ]),
      section('react', tr('sReact'), I.sparkle, [
        el('div', { class: 'agw-grid' }, [toggle('agentReact', tr('agentReact'), true, tr('agentReactT')),
          toggle('sendVortex', tr('sendVortex')), toggle('typingFlakes', tr('typingFlakes')), toggle('focusMode', tr('focusMode'), true, tr('focusModeT'))]),
      ]),
      section('play', tr('sPlay'), I.hand, [
        el('div', { class: 'agw-grid' }, [toggle('mouse', tr('mouse')), toggle('clickBurst', tr('clickBurst')), toggle('snowballs', tr('snowballs'), true, tr('snowballsT')), toggle('fog', tr('fog'), true, tr('fogT')(ALT))]),
        el('div', { class: 'agw-note', text: tr('playNote')(ALT) }),
      ]),
      section('fx', tr('sFx'), I.flake, [
        el('div', { class: 'agw-grid' }, [toggle('snow', tr('snow')), toggle('piles', tr('piles')), toggle('frost', tr('frost')), toggle('icicles', tr('icicles')), toggle('theme', tr('theme'))]),
      ]),
      section('sound', tr('sSound'), I.sound, [
        seg('sound', ['off', 'wind', 'fire'].map((v) => [v, tr('sounds')[v]]), 'off'),
        slider('soundVolume', tr('volume'), 0, 1, 0.05, 0.35, pct),
        el('div', { class: 'agw-grid' }, [toggle('clickSound', tr('clickSound'), false)]),
      ]),
      section('sys', tr('sSys'), I.gear, [
        el('div', { class: 'agw-grid' }, [toggle('hotkey', tr('hotkey')(KEY), true, tr('hotkeyT')(KEY)),
          el('label', { class: 'agw-toggle', title: tr('autostartT') }, [el('span', { text: tr('autostart') }), autostart])]),
        el('div', { class: 'agw-lbl', text: tr('language') }),
        seg('language', ['auto', 'ru', 'en'].map((v) => [v, tr('langs')[v]]), 'auto'),
      ]),
      el('div', { class: 'agw-foot', text: tr('foot')(KEY) }),
    ]);
    panel.hidden = true;
    const wrap = el('div', { id: 'agy-winter-ui' }, [btn, chip, panel, toastEl]);
    document.documentElement.appendChild(wrap);
    Object.assign(UI, { wrap, btn, chip, toast: toastEl, panel, thumbs, autostart, weatherNote, heroCd, heroLbl, hero: panel.querySelector('.agw-hero') });
    syncControls();
    if (UI.open) setOpen(true);
  }
  // язык поменялся — пересобираем панель и плашку с новыми подписями
  function rebuildUI() {
    UI.thumbUrls.forEach((u) => URL.revokeObjectURL(u)); UI.thumbUrls = [];
    if (UI.wrap) UI.wrap.remove();
    buildUI();
    if (UI.state) { renderThumbs(UI.state); }
    tickChip();
  }
  function syncControls() {
    if (!UI.panel) return;
    for (const o of UI.ctl) {
      const v = S.cfg[o.key] === undefined ? o.def : S.cfg[o.key];
      if (o.kind === 'bool') o.input.checked = v !== false;
      else if (o.kind === 'num') { if (document.activeElement !== o.input) o.input.value = v; o.out.textContent = o.fmt(Number(o.input.value)); }
      else if (o.kind === 'seg') o.btns.forEach((b) => b.classList.toggle('on', b.dataset.v === v));
      else if (o.kind === 'text' && document.activeElement !== o.input) o.input.value = v || '';
      else if (o.kind === 'select' && document.activeElement !== o.input) o.input.value = v;
    }
    UI.panel.classList.toggle('agw-off', S.cfg.enabled === false);
    if (UI.state) UI.autostart.checked = !!UI.state.autostart;
    const wx = S.weather, city = (S.cfg.weatherCity || '').trim();
    UI.weatherNote.textContent = !city ? tr('wxNoCity')
      : wx && wx.error ? tr('wxNotFound')
      : wx && typeof wx.temp === 'number' ? tr('wxLine')(wx.geo ? wx.geo.name : city, Math.round(wx.temp), Math.round(wx.wind || 0), weatherText(wx.code))
      : tr('wxLoading');
  }
  function weatherText(c) {
    const w = tr('wx');
    if (c === 0) return w.clear; if (c <= 3) return w.cloudy; if (c === 45 || c === 48) return w.fog;
    if (c >= 51 && c <= 67) return w.rain; if (c >= 71 && c <= 77) return w.snow; if (c >= 80 && c <= 82) return w.shower;
    if (c === 85 || c === 86) return w.snowfall; if (c >= 95) return w.storm; return w.code + ' ' + c;
  }
  function b64url(b64, type) {
    const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type })); UI.thumbUrls.push(url); return url;
  }
  function renderThumbs(state) {
    UI.thumbUrls.forEach((u) => URL.revokeObjectURL(u)); UI.thumbUrls = [];
    const tiles = [el('button', { type: 'button', class: 'agw-thumb agw-none' + (state.selected === 'none' ? ' sel' : ''), title: tr('noBg'), onclick: () => send({ type: 'select', name: 'none' }) }, [el('span', { text: tr('noBg') })])];
    for (const it of state.items) {
      const kids = [];
      if (it.thumb) { const img = el('img', { alt: '' }); img.src = b64url(it.thumb, 'image/png'); kids.push(img); }
      else kids.push(el('span', { text: it.name }));
      if (it.kind === 'video') kids.push(el('span', { class: 'agw-badge', text: tr('video') }));
      kids.push(el('span', { class: 'agw-del', role: 'button', title: tr('trash'), text: '×', onclick: (e) => { e.stopPropagation(); send({ type: 'remove', name: it.name }); } }));
      tiles.push(el('button', { type: 'button', class: 'agw-thumb' + (state.selected === it.name ? ' sel' : ''), title: it.name, onclick: () => send({ type: 'select', name: it.name }) }, kids));
    }
    UI.thumbs.replaceChildren(...tiles);
  }

  // ---------- API для главного процесса ----------
  const api = {
    init(cfg) {
      S.cfg = cfg || {};
      LANG = resolveLang(S.cfg);
      if (UI.wrap && UI.lang !== LANG) rebuildUI();
      const enabled = S.cfg.enabled !== false;
      document.documentElement.classList.toggle('agw-theme', enabled && S.cfg.theme !== false);
      syncControls(); tickChip();
      Sound.setAmbient(enabled ? C('sound', 'off') : 'off');
      if (!enabled) { S.root.style.display = 'none'; return 'off'; }
      S.root.style.display = '';
      applyEnv();
      const winter = S.season === 'winter';
      S.root.classList.toggle('agw-no-frost', S.cfg.frost === false || !winter);
      S.root.classList.toggle('agw-no-icicles', S.cfg.icicles === false || !winter);
      S.root.style.setProperty('--agw-bg-opacity', String(C('backgroundOpacity', 0.22)));
      S.root.style.setProperty('--agw-bg-blur', C('backgroundBlur', 0) + 'px');
      S.root.style.setProperty('--agw-bg-blend', C('backgroundBlend', 'screen'));
      if (S.cfg.piles === false || !winter) S.pile.fill(0);
      return 'ok';
    },
    ui: {
      update(state) {
        UI.state = state;
        if (state.cfg) S.cfg = Object.assign({}, state.cfg);
        S.weather = state.weather || null;
        syncControls(); renderThumbs(state); tickChip();
      },
      isOpen: () => UI.open,
    },
    useMedia(key) {
      if (M.current === key && S.media.firstChild) return 'shown';
      const e = M.cache.get(key);
      if (!e) return 'missing';
      M.current = key; showMediaEntry(e); return 'shown';
    },
    beginMedia() { M.buf = []; },
    addChunk(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); M.buf.push(u); },
    finishMedia(mime, kind, key) {
      const blob = new Blob(M.buf, { type: mime }); M.buf = [];
      const entry = { url: URL.createObjectURL(blob), type: kind };
      M.cache.set(key, entry); M.current = key; trimCache(); showMediaEntry(entry); return 'ok';
    },
    clearMedia() { M.current = null; for (const o of Array.from(S.media.children)) { o.classList.remove('in'); setTimeout(() => o.remove(), 1600); } },
    celebrate: (n) => celebrate(0, n || 5),
    _test: { S, Fog, FW, vortex, trySnowman, toast },
    status() { return { media: S.mediaStatus, parts: S.parts.length, kind: S.partKind, season: S.season, mode: S.mode.mode, phase: S.phase, agent: S.agent.working, snowmen: S.snowmen.length, w: S.w, h: S.h, uiOpen: UI.open }; },
    destroy() {
      cancelAnimationFrame(S.raf); clearTimeout(UI.sendTimer); clearTimeout(toastTimer);
      S.timers.forEach(clearInterval); S.timers = [];
      for (const [t, ev, fn, opt] of S.listeners) t.removeEventListener(ev, fn, opt);
      S.listeners = [];
      if (mo) mo.disconnect();
      Sound.destroy();
      if (S.root) S.root.remove();
      if (UI.wrap) UI.wrap.remove();
      UI.thumbUrls.forEach((u) => URL.revokeObjectURL(u));
      document.documentElement.classList.remove('agw-theme');
      if (W.__agyWinter === api) delete W.__agyWinter;
    },
  };

  build(); size(); attachInput(); buildUI(); watchAgent();
  if (M.current && M.cache.get(M.current)) showMediaEntry(M.cache.get(M.current));
  every(250, tickChip);
  every(60000, () => { if (S.root) { applyPhase(); if (C('season') === 'auto') applyEnv(); } });
  every(100, () => Fog.tick(performance.now()));
  W.__agyWinter = api;
  S.raf = requestAnimationFrame(loop);
})();
