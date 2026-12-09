"""Звук промо v2: голос Adam + синтезированный трейлерный саунд-дизайн и бит.
   python3 tools/promo/v2/mix.py  ->  tools/promo/out2/mix.wav
Музыка и эффекты синтезируются здесь же — никаких чужих аудиофайлов.
События (удары, свисты, тики, залпы) берутся из out2/sfx.json, их пишет render.mjs."""
import json, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

HERE = Path(__file__).parent
OUT = HERE.parent / 'out2'
SR = 48000
seg = json.loads((HERE.parent / 'seg.json').read_text())
S = [a for a, b in seg['seg']]; E = [b for a, b in seg['seg']]
TOTAL = seg['total']
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(3)
fxL = np.zeros(N); fxR = np.zeros(N); muL = np.zeros(N); muR = np.zeros(N)

def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def note(n): return 440.0 * 2 ** ((n - 69) / 12)
def put(bufL, bufR, sig, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or len(sig) == 0: return
    if i < 0: sig = sig[-i:]; i = 0
    s = sig[: N - i]; l = g * np.cos((pan + 1) * np.pi / 4) * 1.414; r = g * np.sin((pan + 1) * np.pi / 4) * 1.414
    bufL[i:i + len(s)] += s * l; bufR[i:i + len(s)] += s * r
fx = lambda sig, t, g=1.0, pan=0.0: put(fxL, fxR, sig, t, g, pan)
mu = lambda sig, t, g=1.0, pan=0.0: put(muL, muR, sig, t, g, pan)
IR = noise(1.8) * np.exp(-tt(1.8) * 3.2); IR = filt(IR, 'lowpass', 6000); IR /= np.abs(IR).sum() ** 0.5 * 6
def verb(x, wet=0.35): y = fftconvolve(x, IR)[: len(x) + len(IR) - 1]; out = np.zeros(len(y)); out[: len(x)] += x; return out + wet * y
def sweep(f0, f1, d, curve=2.0):
    t = tt(d); f = f0 * (f1 / f0) ** ((t / d) ** (1 / curve)); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def lp_sweep(x, f0, f1):
    y = np.zeros_like(x); a = 0.0; n = len(x)
    for i in range(n):
        fc = f0 * (f1 / f0) ** (i / n); k = 1 - np.exp(-2 * np.pi * fc / SR); a += k * (x[i] - a); y[i] = a
    return y

# ---------- эффекты ----------
def impact(big=False, soft=False):
    d = 2.6 if big else 1.8; t = tt(d)
    sub = sweep(90 if big else 75, 32, d, 3) * np.exp(-t * (1.6 if big else 2.6))
    body = filt(noise(d), 'lowpass', 380) * np.exp(-t * 4) * 1.6
    crack = filt(noise(d), 'bandpass', [1200, 6000]) * np.exp(-t * 26) * (0.9 if not soft else 0.4)
    x = (sub * 1.3 + body + crack) * (0.55 if soft else 1.0)
    return verb(x, 0.45 if big else 0.3)
def glitch():
    x = np.zeros(int(0.55 * SR))
    for k in range(9):
        i = int(rng.uniform(0, 0.45) * SR); n = int(rng.uniform(0.015, 0.06) * SR)
        f = rng.uniform(200, 2400); t = np.arange(n) / SR
        sq = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + filt(rng.standard_normal(n), 'bandpass', [800, 7000]) * 0.6
        sq = np.round(sq * 6) / 6
        x[i:i + n] += sq[: len(x) - i] * rng.uniform(0.4, 1)
    return x * 0.8 + impact(soft=True)[: len(x)] * 0.0
def stamp():
    t = tt(0.9); thud = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 9) * 1.2
    slap = filt(noise(0.9), 'bandpass', [400, 3500]) * np.exp(-t * 35) * 0.9
    return verb(thud + slap, 0.25)
def build(d):
    t = tt(d); nz = lp_sweep(noise(d), 200, 9000) * (t / d) ** 2.2
    tone = sweep(110, 880, d, 1.3) * (t / d) ** 2 * 0.35
    return nz * 0.9 + tone
def whoosh(d=0.8):
    t = tt(d); return lp_sweep(noise(d), 300, 6000) * np.sin(np.pi * t / d) ** 1.6
def whip():
    d = 0.32; t = tt(d); x = filt(noise(d), 'bandpass', [900, 7000]) * np.sin(np.pi * t / d) ** 2
    return x * 0.9 + sweep(2000, 300, d) * np.exp(-t * 8) * 0.12
def pop():
    t = tt(0.15); return np.sin(2 * np.pi * 1100 * t) * np.exp(-t * 45) * 0.6 + filt(noise(0.15), 'highpass', 3000) * np.exp(-t * 90) * 0.35
def tick():
    t = tt(0.6); wood = (np.sin(2 * np.pi * 1900 * t) + 0.6 * np.sin(2 * np.pi * 950 * t)) * np.exp(-t * 40)
    beat = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 7) * 1.3
    return verb(wood * 0.6 + beat, 0.25)
def launch():
    d = 1.7; t = tt(d); w = sweep(800, 2600, d, 1.0) * np.minimum(1, t * 5) * np.exp(-t * 1.1)
    return 0.13 * w + 0.06 * filt(noise(d), 'bandpass', [1500, 4500]) * np.exp(-t * 2)
def boom():
    d = 2.4; t = tt(d); low = filt(noise(d), 'lowpass', 150) * np.exp(-t * 2.2) * 3.4
    crack = filt(noise(d), 'bandpass', [900, 3800]) * np.exp(-t * 16) * 0.9
    return verb(low + crack, 0.35)
def crackle(d=1.5):
    x = np.zeros(int(d * SR))
    for _ in range(int(60 * d)):
        i = rng.integers(0, len(x) - 400); n = int(rng.integers(60, 300))
        x[i:i + n] += filt(rng.standard_normal(n), 'highpass', 4000) * rng.uniform(0.2, 0.9) * np.exp(-np.arange(n) / (n / 4))
    return x
def bell(n, d=2.0, amp=1.0):
    t = tt(d); f = note(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4) + 0.42 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5.5) + 0.22 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    return s * np.minimum(1, t / 0.002) * amp
def shimmer():
    x = np.zeros(int(3.2 * SR))
    for j, n in enumerate([84, 88, 91, 96, 100, 103]):
        b = bell(n, 2.6, 0.35); i = int(j * 0.06 * SR); x[i:i + len(b)] += b[: len(x) - i]
    return verb(x + filt(noise(3.2), 'highpass', 8000) * np.exp(-tt(3.2) * 2) * 0.15, 0.5)
def keyclick():
    t = tt(0.05); return filt(noise(0.05), 'highpass', 2500) * np.exp(-t * 120) * 0.6 + np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 160) * 0.2
def cymbal(d=3.2): t = tt(d); return filt(noise(d), 'highpass', 4500) * np.exp(-t * 1.3) * 0.7

# ---------- бит и музыка ----------
BPM = 100; beat = 60 / BPM; bar = 4 * beat
REVEAL = S[3] + 1.43
CH = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
def kick():
    t = tt(0.45); f = 45 + 110 * np.exp(-t * 28); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 1.1 + filt(noise(0.45), 'highpass', 3000) * np.exp(-t * 200) * 0.25
def clap():
    x = np.zeros(int(0.35 * SR))
    for k, dl in enumerate([0, 0.011, 0.023]):
        i = int(dl * SR); n = len(x) - i; x[i:] += filt(rng.standard_normal(n), 'bandpass', [900, 2800]) * np.exp(-np.arange(n) / SR * (60 if k < 2 else 18))
    return verb(x * 0.7, 0.3)
def hat(): t = tt(0.05); return filt(noise(0.05), 'highpass', 8000) * np.exp(-t * 90)
def pad(ch, d):
    t = tt(d); x = sum(np.sin(2 * np.pi * note(n) * t) + 0.35 * np.sin(2 * np.pi * note(n + 12) * t * 1.004) + 0.25 * np.sin(2 * np.pi * note(n - 12) * t * 0.997) for n in ch)
    return filt(x, 'lowpass', 2200) * np.minimum(1, t / 0.3) * np.minimum(1, np.maximum(0, (d - t) / 0.4)) * 0.05
def bass(n, d): t = tt(d); return (np.sin(2 * np.pi * note(n) * t) + 0.3 * np.sin(4 * np.pi * note(n) * t)) * np.minimum(1, t / 0.01) * np.exp(-t * 1.6) * 0.42

def section(t0, t1, full):
    k = 0; t = t0
    while t < t1 - 0.05:
        ch = CH[k % 4]
        mu(pad(ch, bar + 0.4), t, 1.0)
        for b in range(4):
            tb = t + b * beat
            if tb >= t1: break
            if full or b in (0, 2): mu(kick(), tb, 0.9)
            if b in (1, 3): mu(clap(), tb, 0.5 if full else 0.35, 0.1)
            mu(bass(ch[0] - 24, beat * 0.95), tb, 1.0)
            for h in range(2): mu(hat(), tb + h * beat / 2, 0.14 if h else 0.08, 0.35)
        arp = [ch[0] + 24, ch[1] + 24, ch[2] + 24, ch[1] + 24, ch[0] + 36, ch[2] + 24, ch[1] + 24, ch[2] + 12]
        for j, n in enumerate(arp):
            if t + j * beat / 2 < t1: mu(bell(n, 1.4, 0.09), t + j * beat / 2, 1.0, -0.5 if j % 2 else 0.5)
        t += bar; k += 1
section(REVEAL, 19.0, False)
section(S[10], TOTAL, True)
# провал перед полночью: гул + сердцебиение
d = S[10] - 19.0; tdr = tt(d)
drone = (np.sin(2 * np.pi * 55 * tdr) + 0.5 * np.sin(2 * np.pi * 82.4 * tdr)) * np.minimum(1, tdr / 0.8) * 0.12
mu(drone, 19.0, 1.0)
for hb in np.arange(19.4, S[10] - 0.3, 0.75):
    t = tt(0.5); mu(np.sin(2 * np.pi * 50 * t) * np.exp(-t * 10) * 0.8, hb, 1.0); mu(np.sin(2 * np.pi * 50 * t) * np.exp(-t * 10) * 0.5, hb + 0.22, 1.0)
fx(build(S[10] - 21.0), 21.0, 0.5)
# фон «скучно» до превращения
tb0 = tt(REVEAL); fx(filt(noise(REVEAL), 'lowpass', 220) * 0.05 * np.minimum(1, tb0 / 0.5), 0, 1.0)

# ---------- события из рендера ----------
for e in json.loads((OUT / 'sfx.json').read_text()):
    ty, t = e['type'], e['t']
    if ty == 'glitch': fx(glitch(), t, 0.8); fx(impact(soft=True), t, 0.7)
    elif ty == 'impact': fx(impact(big=bool(e.get('big')), soft=bool(e.get('soft'))), t, 1.0 if e.get('big') else (0.55 if e.get('soft') else 0.9))
    elif ty == 'stamp': fx(stamp(), t, 0.8)
    elif ty == 'build': fx(build(e['dur']), t, 0.55)
    elif ty == 'whoosh': fx(whoosh(0.9), t - 0.3, 0.6)
    elif ty == 'whip': fx(whip(), t - 0.12, 0.5, float(rng.uniform(-0.5, 0.5)))
    elif ty == 'pop': fx(pop(), t, 0.35, 0.2)
    elif ty == 'tick': fx(tick(), t, 0.9)
    elif ty == 'drop': fx(impact(soft=True), t, 0.5)
    elif ty == 'cymbal': fx(cymbal(), t, 0.6)
    elif ty == 'launch': fx(launch(), t, 0.45, float(rng.uniform(-0.6, 0.6)))
    elif ty == 'boom': fx(boom(), t + rng.uniform(0.1, 0.25), 0.3, float(rng.uniform(-0.5, 0.5)))
    elif ty == 'crackle': fx(crackle(), t + e.get('delay', 1.0), 0.16, float(rng.uniform(-0.4, 0.4)))
    elif ty == 'shimmer': fx(shimmer(), t, 0.5)
    elif ty == 'type': fx(keyclick(), t, 0.35, float(rng.uniform(-0.2, 0.2)))

# ---------- голос и сведение ----------
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(HERE.parent / 'out' / 'voice.mp3'), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
voice = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768
voice = filt(voice, 'highpass', 80); voice = voice / (np.abs(voice).max() + 1e-9) * 0.95
v = np.zeros(N); v[: len(voice)] = voice[:N]
envv = np.convolve(np.abs(v), np.ones(int(0.1 * SR)) / int(0.1 * SR), mode='same')
duck = 1 - 0.5 * np.clip(envv / 0.07, 0, 1)
duck = np.convolve(duck, np.ones(int(0.06 * SR)) / int(0.06 * SR), mode='same')
tm = np.arange(N) / SR
fade = np.clip((TOTAL - tm) / 1.4, 0, 1)
mg = duck * fade * 0.3
fd = (1 - 0.5 * np.clip(envv / 0.07, 0, 1)) * fade * 0.75
fd = np.convolve(fd, np.ones(int(0.05 * SR)) / int(0.05 * SR), mode='same')
L = v + fxL * fd + muL * mg
Rr = v + fxR * fd + muR * mg
peak = max(np.abs(L).max(), np.abs(Rr).max())
L, Rr = np.tanh(L / peak * 1.3) / np.tanh(1.3) * 0.95, np.tanh(Rr / peak * 1.3) / np.tanh(1.3) * 0.95
n = int(TOTAL * SR)
pcm = (np.stack([L[:n], Rr[:n]], axis=1) * 32767).astype(np.int16)
with wave.open(str(OUT / 'mix.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

def rms(x, a, b): s = x[int(a * SR):int(b * SR)]; return 20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9)
print('mix.wav', round(n / SR, 2), 's')
for a, b, name in [(6.6, 11.5, 'снег и гирлянда'), (12, 18.8, 'сияние и карусель'), (24.2, 26.6, 'салют'), (27, 32, 'заставка')]:
    print(f'{name:18s} голос {rms(v, a, b):6.1f} · музыка {rms(muL * mg, a, b):6.1f} · эффекты {rms(fxL * fd, a, b):6.1f} dB')
