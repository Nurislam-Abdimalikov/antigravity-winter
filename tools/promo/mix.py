"""Звук промо-ролика: голос + синтезированная музыка и эффекты (без чужих аудиофайлов).
   python3 tools/promo/mix.py  ->  tools/promo/out/mix.wav
События (удар, вжух, тики, залпы салюта…) берутся из out/sfx.json — их записал render.mjs."""
import json, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

OUT = Path(__file__).parent / 'out'
SR = 48000
seg = json.loads((Path(__file__).parent / 'seg.json').read_text())
TOTAL = seg['total']
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N)

def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0: return
    s = sig[: max(0, N - i)]
    l, r = gain * np.cos((pan + 1) * np.pi / 4) * 1.414, gain * np.sin((pan + 1) * np.pi / 4) * 1.414
    L[i:i + len(s)] += s * l; R[i:i + len(s)] += s * r

def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def filt(x, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)
def env(d, a=0.005, decay=0.3):
    t = tt(d); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / decay)
def note(n): return 440.0 * 2 ** ((n - 69) / 12)

# ---------- эффекты ----------
def slam():
    t = tt(1.2); f = 45 + 80 * np.exp(-t * 9)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    hit = filt(noise(1.2), 'lowpass', 2500) * np.exp(-t * 22)
    return 0.9 * body + 0.5 * hit
def whoosh(d=0.7):
    t = tt(d); x = noise(d); y = np.zeros_like(x); a = 0.0
    fc = 300 * (12 ** (t / d))
    for i in range(len(x)):
        k = 1 - np.exp(-2 * np.pi * fc[i] / SR); a += k * (x[i] - a); y[i] = a
    return y * np.sin(np.pi * t / d) ** 1.5 * 0.9
def pop():
    t = tt(0.12); return np.sin(2 * np.pi * 900 * t) * np.exp(-t * 45) * 0.6 + filt(noise(0.12), 'highpass', 3000) * np.exp(-t * 90) * 0.3
def tick():
    t = tt(0.5)
    wood = (np.sin(2 * np.pi * 1850 * t) + 0.6 * np.sin(2 * np.pi * 920 * t)) * np.exp(-t * 38)
    thump = np.sin(2 * np.pi * 58 * t) * np.exp(-t * 9)
    return 0.55 * wood + 0.9 * thump
def launch():
    t = tt(1.7); f = 900 + 1700 * (t / 1.7) ** 1.3
    w = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t * 6) * np.exp(-t * 1.1)
    return 0.12 * w + 0.05 * filt(noise(1.7), 'bandpass', [1500, 4000]) * np.exp(-t * 2)
def boom():
    t = tt(2.2)
    low = filt(noise(2.2), 'lowpass', 160) * np.exp(-t * 2.3) * 3.2
    crack = filt(noise(2.2), 'bandpass', [900, 3500]) * np.exp(-t * 18) * 0.8
    return low + crack
def crackle(d=1.4):
    x = np.zeros(int(d * SR))
    for _ in range(int(55 * d)):
        i = rng.integers(0, len(x) - 400); n = rng.integers(60, 300)
        x[i:i + n] += filt(rng.standard_normal(n), 'highpass', 4000) * rng.uniform(0.2, 0.8) * np.exp(-np.arange(n) / (n / 4))
    return x
def bell(n, d=2.2, amp=1.0):
    t = tt(d); f = note(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.45 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    return s * np.minimum(1, t / 0.002) * amp
def cymbal(d=3.0):
    t = tt(d); return filt(noise(d), 'highpass', 5000) * np.exp(-t * 1.6) * 0.5
def riser(d):
    t = tt(d); x = noise(d); fc = 400 * (16 ** (t / d)); y = np.zeros_like(x); a = 0.0
    for i in range(len(x)):
        k = 1 - np.exp(-2 * np.pi * fc[i] / SR); a += k * (x[i] - a); y[i] = a
    return y * (t / d) ** 2 * 0.9

# ---------- музыка: тихая праздничная подложка ----------
BPM = 100; beat = 60 / BPM; bar = beat * 4
CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]   # C · Am · F · G
M_START = seg['seg'][3][0] + 0.5
music_L = np.zeros(N); music_R = np.zeros(N)
def madd(sig, t, g, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    s = sig[: N - i]; l = g * np.cos((pan + 1) * np.pi / 4) * 1.414; r = g * np.sin((pan + 1) * np.pi / 4) * 1.414
    music_L[i:i + len(s)] += s * l; music_R[i:i + len(s)] += s * r
k = 0; t0 = M_START
while t0 < TOTAL:
    ch = CHORDS[k % 4]
    tp = tt(bar + 0.6)
    pad = sum(np.sin(2 * np.pi * note(n) * tp) + 0.4 * np.sin(2 * np.pi * note(n + 12) * tp * 1.003) for n in ch)
    pad *= np.minimum(1, tp / 0.35) * np.minimum(1, np.maximum(0, (bar + 0.6 - tp) / 0.6))
    madd(filt(pad, 'lowpass', 1800) * 0.06, t0, 1.0)
    bass = np.sin(2 * np.pi * note(ch[0] - 24) * tt(beat * 1.9)) * np.exp(-tt(beat * 1.9) * 1.5)
    madd(bass * 0.32, t0, 1.0); madd(bass * 0.25, t0 + 2 * beat, 1.0)
    arp = [ch[0] + 24, ch[1] + 24, ch[2] + 24, ch[1] + 24, ch[0] + 36, ch[2] + 24, ch[1] + 24, ch[2] + 12]
    for j, n in enumerate(arp):
        madd(bell(n, 1.6, 0.09), t0 + j * beat / 2, 1.0, pan=(-0.5 if j % 2 else 0.5))
        sh = filt(noise(0.04), 'highpass', 7000) * np.exp(-tt(0.04) * 80)
        madd(sh * (0.05 if j % 2 else 0.03), t0 + j * beat / 2, 1.0, pan=0.3)
    t0 += bar; k += 1

# голос
mp3 = OUT / 'voice.mp3'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp3), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
voice = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768
voice = filt(voice, 'highpass', 70)
voice = voice / (np.abs(voice).max() + 1e-9) * 0.92
v = np.zeros(N); v[: len(voice)] = voice[:N]

# приглушение музыки под голос и в момент отсчёта
envv = np.convolve(np.abs(v), np.ones(int(0.12 * SR)) / int(0.12 * SR), mode='same')
duck = 1 - 0.55 * np.clip(envv / 0.08, 0, 1)
duck = np.convolve(duck, np.ones(int(0.08 * SR)) / int(0.08 * SR), mode='same')
gate = np.ones(N); tm = np.arange(N) / SR
s8, s10 = seg['seg'][8][0], seg['seg'][10][0]
gate[(tm >= s8)] = np.clip(1 - (tm[(tm >= s8)] - s8) / 0.8, 0.08, 1)
gate[(tm >= s10)] = 1.0
fade_in = np.clip((tm - M_START) / 0.25, 0, 1)
fade_out = np.clip((TOTAL - tm) / 1.2, 0, 1)
mg = duck * gate * fade_in * fade_out * 0.5

# эффекты по событиям
events = json.loads((OUT / 'sfx.json').read_text())
S = {'slam': slam(), 'pop': pop(), 'tick': tick(), 'launch': launch(), 'boom': boom(), 'crackle': crackle(), 'whoosh': whoosh()}
for e in events:
    ty, t = e['type'], e['t']
    if ty == 'slam': add(S['slam'], t, 0.8)
    elif ty == 'whoosh': add(whoosh(0.6 if t > 10 else 0.9), t - 0.25, 0.55 if t > 10 else 0.8)
    elif ty == 'pop': add(S['pop'], t, 0.35, pan=0.2)
    elif ty == 'tick': add(S['tick'], t, 0.7)
    elif ty == 'launch': add(launch(), t, 0.5, pan=float(rng.uniform(-0.6, 0.6)))
    elif ty == 'boom': add(boom(), t + rng.uniform(0.12, 0.3), 0.32 if t < s10 + 0.5 else 0.22, pan=float(rng.uniform(-0.5, 0.5)))
    elif ty == 'crackle': add(crackle(), t + e.get('delay', 1.0), 0.18, pan=float(rng.uniform(-0.4, 0.4)))
    elif ty == 'riser-end': add(cymbal(), t, 0.55)
    elif ty == 'end':
        for j, n in enumerate([84, 88, 91, 96]): add(bell(n, 2.5, 0.22), t + 0.07 * j, 1.0, pan=(-0.4 + 0.27 * j))
add(riser(s10 - (s10 - 2.6) ), s10 - 2.6, 0.28)

mixL = L + v * 1.0 + music_L * mg
mixR = R + v * 1.0 + music_R * mg
peak = max(np.abs(mixL).max(), np.abs(mixR).max())
mixL, mixR = mixL / peak * 0.95, mixR / peak * 0.95
n = int(TOTAL * SR)
pcm = (np.stack([mixL[:n], mixR[:n]], axis=1) * 32767).astype(np.int16)
with wave.open(str(OUT / 'mix.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('mix.wav', round(n / SR, 2), 's')

if __name__ == '__main__':
    def rms(x, a, b): s = x[int(a * SR):int(b * SR)]; return 20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9)
    for a, b, name in [(5, 11.5, 'фразы про снег'), (12, 18.8, 'сияние и фоны'), (24, 26.6, 'салют'), (27, 32, 'заставка')]:
        print(f'{name:16s} голос {rms(v, a, b):6.1f} dB · музыка {rms(music_L * mg, a, b):6.1f} dB · эффекты {rms(L, a, b):6.1f} dB')
