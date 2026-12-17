"""Original 30 s soundtrack for the Dhaka Tech Agency commercial (120 BPM, A minor).
Synthesised from scratch with numpy: no samples, no third-party audio.
Cuts land on beats: 5.0, 11.0, 19.5 and 24.5 s.  Writes build/music.wav."""
import numpy as np, wave, os

SR, DUR, BPM = 44100, 30.0, 120
BEAT = 60 / BPM
N = int(SR * DUR)
t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(4)

def note(n):  # MIDI -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 + pan))

def env(n, a, d, s=0.0, r=0.0, hold=None):
    tt = np.arange(n) / SR
    e = np.minimum(1, tt / max(a, 1e-4))
    e = np.where(tt > a, s + (1 - s) * np.exp(-(tt - a) / max(d, 1e-4)), e)
    if r and hold is not None:
        e *= np.clip(1 - (tt - hold) / r, 0, 1)
    return e

def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 4), len(x))

def highpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 - 1 / np.sqrt(1 + (f / fc) ** 4)), len(x))

# chords (2 s per chord = 1 bar): Am  F  C  G
CHORDS = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]
ROOTS = [45, 41, 48, 43]
chord_at = lambda s: CHORDS[int(s // 2) % 4]
root_at = lambda s: ROOTS[int(s // 2) % 4]

# ---- pad: detuned saw stack, low-passed, swelling
pad = np.zeros(N)
for bar in range(15):
    s0 = bar * 2.0; n = int(2.6 * SR); tt = np.arange(n) / SR
    for m in chord_at(s0):
        for det in (-0.12, 0.0, 0.11):
            f = note(m + det)
            saw = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 7))
            e = np.minimum(1, tt / 0.6) * np.clip(1 - (tt - 2.0) / 0.6, 0, 1)
            i = int(s0 * SR); seg = (saw * e)[: N - i]; pad[i:i + len(seg)] += seg
pad = lowpass(pad, 1400) * 0.022
swell = np.interp(t, [0, 4.5, 5, 23.5, 24.4, 24.5, 26, 30], [0.5, 1.0, 0.7, 0.75, 1.0, 0.6, 1.0, 0.9])
L += pad * swell; R += np.roll(pad, 300) * swell

# ---- intro bells (0-5) and outro bells (24.5-30)
def bell(f, dur=1.6):
    n = int(dur * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 6)) * np.exp(-tt * 2.6)
for i, m in enumerate([69, 72, 76, 81, 79, 76, 72, 74, 76]):
    add(bell(note(m + 12)), 0.4 + i * 0.5, pan=0.5 * np.sin(i), gain=0.08)
for i, m in enumerate([76, 79, 81, 84, 83, 81, 79, 76, 72, 74, 76]):
    add(bell(note(m + 12)), 25.0 + i * 0.5, pan=0.5 * np.sin(i * 1.7), gain=0.065)

# ---- pluck arpeggio (16ths), 5 -> 24.5
def pluck(f, dur=0.3):
    n = int(dur * SR); tt = np.arange(n) / SR
    sq = np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sin(2 * np.pi * f * tt)
    return lowpass(sq * np.exp(-tt * 14), 3200)
step = BEAT / 4; s = 5.0; k = 0
while s < 24.45:
    ch = chord_at(s); m = ch[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + 12
    if s >= 11.0 or k % 2 == 0:
        add(pluck(note(m)), s, pan=0.35 if k % 2 else -0.35, gain=0.055 if s < 11 else 0.07)
    s += step; k += 1

# ---- sub bass (8ths), 5 -> 24.5
s = 5.0; k = 0
while s < 24.45:
    f = note(root_at(s) - 12); n = int(BEAT / 2 * SR); tt = np.arange(n) / SR
    b = np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)
    add(b * np.minimum(1, tt / 0.005) * np.exp(-tt * 5), s, gain=0.16 if k % 2 == 0 else 0.11)
    s += BEAT / 2; k += 1

# ---- drums
def kick():
    n = int(0.45 * SR); tt = np.arange(n) / SR
    f = 45 + 110 * np.exp(-tt * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7.5)
def clap():
    n = int(0.25 * SR); tt = np.arange(n) / SR
    return highpass(rng.standard_normal(n), 900) * np.exp(-tt * 22)
def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR); tt = np.arange(n) / SR
    return highpass(rng.standard_normal(n), 7000) * np.exp(-tt * (18 if open_ else 80))
b = 5.0
while b < 23.45:
    add(kick(), b, gain=0.55)
    beat_no = round((b - 5.0) / BEAT)
    if b >= 11.0 and beat_no % 2 == 1: add(clap(), b, gain=0.16)
    if b >= 11.0: add(hat(), b + BEAT / 2, pan=0.3, gain=0.09)
    if b >= 19.5:
        add(hat(), b + BEAT / 4, pan=-0.3, gain=0.05); add(hat(), b + 3 * BEAT / 4, pan=-0.3, gain=0.05)
    b += BEAT

# ---- whooshes into each cut, big riser + impact at the logo
def whoosh(dur, up=True):
    n = int(dur * SR); tt = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 600)
    e = (tt / dur) ** 2 if up else np.exp(-tt * 6)
    sweep = np.sin(2 * np.pi * np.cumsum(300 + 2500 * (tt / dur) ** 2) / SR) * 0.15
    return lowpass(noise, 5000) * e + sweep * e
for at in (5.0, 11.0, 19.5):
    add(whoosh(0.55), at - 0.55, gain=0.12)
add(whoosh(1.9), 22.6, gain=0.2)
n = int(3.5 * SR); tt = np.arange(n) / SR
boom = np.sin(2 * np.pi * np.cumsum(38 + 80 * np.exp(-tt * 9)) / SR) * np.exp(-tt * 1.6)
crash = lowpass(highpass(rng.standard_normal(n), 3000), 12000) * np.exp(-tt * 2.2) * 0.35
add(boom + crash, 24.5, gain=0.6)

# ---- reverb (exponential noise tail) and master
def reverb(x, secs=2.2, mix=0.22):
    ir = rng.standard_normal(int(secs * SR)) * np.exp(-np.arange(int(secs * SR)) / SR * 3.2)
    ir = lowpass(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2))
    m = len(x) + len(ir); M = 1 << (m - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, M) * np.fft.rfft(ir, M), M)[: len(x)]
    return x + y * mix
L, R = reverb(L), reverb(R)
fade = np.clip((DUR - t) / 1.2, 0, 1) * np.clip(t / 0.15, 0, 1)
L *= fade; R *= fade
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = np.tanh(L / peak * 1.25) * 0.89, np.tanh(R / peak * 1.25) * 0.89

os.makedirs('build', exist_ok=True)
with wave.open('build/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.stack([L, R], 1) * 32767).astype('<i2').tobytes())
print('wrote build/music.wav')
