"""Soft sound design for the Ameera Luxe promo: airy ambience, a whoosh on every transition and a shimmer
on the logo reveals. No musical instruments. Timeline mirrors scene.js. Writes build/sound.wav."""
import numpy as np, wave, os
SR = 48000
SECTIONS = [6, 8, 1]; DUR = [2.1, 1.75, 2.4]
T_INTRO, T_TAG, T_SEC, T_FEAT, T_END = 4.8, 3.2, 1.5, 3.6, 7.5
T_HOOK, T_GRID = 2.1, 3.4
t0 = T_INTRO + T_TAG; marks = [T_INTRO]
for n, d in zip(SECTIONS, DUR):
    marks.append(t0); t0 += T_SEC
    for _ in range(n): marks.append(t0); t0 += d
T_GRID0 = t0; T_FEAT0 = t0 + T_GRID; T_END0 = T_FEAT0 + T_FEAT; TOTAL = T_END0 + T_END; marks += [T_GRID0, T_FEAT0, T_END0]
# everything shifts by the hook; hook cuts get their own whooshes
marks = [m + T_HOOK for m in marks] + [0.05, 0.7, 1.4, T_HOOK]; T_END0 += T_HOOK; T_INTRO += T_HOOK; TOTAL += T_HOOK
N = int(SR * TOTAL); rng = np.random.default_rng(3)
L = np.zeros(N); R = np.zeros(N)
def lp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 4), len(x))
def bp(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * ((f > lo) & (f < hi)), len(x))
def add(sig, at, g, pan=0.0):
    i = int(at * SR); sig = sig[: N - i] * g
    L[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 - pan)); R[i:i + len(sig)] += sig * np.sqrt(0.5 * (1 + pan))
# ambience: slow, breathy air
t = np.arange(N) / SR
air = lp(rng.standard_normal(N), 900) * (0.55 + 0.45 * np.sin(2 * np.pi * t / 9.0) ** 2)
L += air * 0.05; R += np.roll(air, 2400) * 0.05
# whoosh: noise swept up then down
def whoosh(d=0.7):
    n = int(d * SR); x = rng.standard_normal(n); tt = np.arange(n) / n
    env = np.sin(np.pi * tt) ** 2; y = bp(x, 300, 6000) * env
    return lp(y, 4000)
for i, m in enumerate(marks):
    add(whoosh(0.75), max(0, m - 0.35), 0.16, pan=0.35 if i % 2 else -0.35)
# shimmer: high airy sparkle
def shimmer(d=2.2):
    n = int(d * SR); x = bp(rng.standard_normal(n), 5000, 14000); tt = np.arange(n) / SR
    grains = (rng.random(n) < 0.0009).astype(float); grains = np.convolve(grains, np.exp(-np.arange(1200) / 150), 'same')
    return x * np.exp(-tt * 1.6) * 0.5 + bp(grains * rng.standard_normal(n), 6000, 15000) * np.exp(-tt * 1.2) * 3
add(shimmer(), T_HOOK + 1.0, 0.12); add(shimmer(), T_END0 + 0.3, 0.12); add(shimmer(1.5), T_INTRO + T_TAG + 0.05, 0.07); add(shimmer(1.2), 0.0, 0.08)
fade = np.clip(t / 0.8, 0, 1) * np.clip((TOTAL - t) / 1.2, 0, 1); L *= fade; R *= fade
pk = max(np.abs(L).max(), np.abs(R).max()); L, R = L / pk * 0.5, R / pk * 0.5
os.makedirs('build', exist_ok=True)
with wave.open('build/sound.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.stack([L, R], 1) * 32767).astype('<i2').tobytes())
print('sound.wav %.1f s' % TOTAL)
