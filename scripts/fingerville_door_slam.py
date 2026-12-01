"""Fingerville soundboard: a door slam, synthesised.
    python3 scripts/fingerville_door_slam.py   (needs numpy, scipy, ffmpeg)
Heavy low boom of a big door + wall shake + things rattling and clattering
(picture frames, dishes) + a long hallway reverb."""
import os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
sr = 44100
rng = np.random.default_rng(5)
dur = 3.4
n = int(sr * dur)
t = np.arange(n) / sr
dry = np.zeros(n)
at = lambda sec: int(sec * sr)
bp = lambda lo, hi, x, o=2: sosfilt(butter(o, [lo, hi], btype="band", fs=sr, output="sos"), x)
lp = lambda f, x, o=2: sosfilt(butter(o, f, btype="low", fs=sr, output="sos"), x)

# 1. whoosh of the door swinging
L = at(.3)
dry[:L] += bp(120, 700, rng.standard_normal(L)) * np.linspace(0, 1, L) ** 3 * .35

hit = at(.3)
m = n - hit
tt = t[:m]
# 2. the slam: a deep boom (big panel moving air), soft-edged, not a sharp click
boom = np.sin(2 * np.pi * (48 + 30 * np.exp(-tt * 18)) * tt) * np.exp(-tt * 5.5) * 1.3
boom += lp(220, rng.standard_normal(m), 4) * np.exp(-tt * 9) * 2.2
body = sum(a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt * d)
           for f, d, a in [(86, 6, .7), (121, 7, .55), (167, 9, .45), (233, 11, .3), (318, 14, .2)])
smack = lp(1400, rng.standard_normal(m)) * np.exp(-tt * 60) * .8          # wood contact, low-passed
dry[hit:] += boom + body + smack

# 3. wall shake: low rumble that swells a little after the hit
shake = lp(90, rng.standard_normal(m), 4) * (1 - np.exp(-tt * 20)) * np.exp(-tt * 3.5) * 2.5
dry[hit:] += shake

# 4. clatter: picture frames, dishes and junk rattling, then a few things falling
def tap(start, f_lo, f_hi, amp, decay):
    s = hit + at(start); k = n - s
    if k <= 0: return
    x = bp(f_lo, f_hi, rng.standard_normal(k)) * np.exp(-t[:k] * decay) * amp
    # a little metallic ring on some taps
    if rng.random() < .5:
        f = rng.uniform(1800, 4200)
        x += np.sin(2 * np.pi * f * t[:k]) * np.exp(-t[:k] * rng.uniform(25, 60)) * amp * .35
    dry[s:] += x
for i in range(26):                       # rattle, densest right after the hit
    st = .02 + rng.exponential(.12)
    tap(st, 700, 3500, rng.uniform(.15, .45) * np.exp(-st * 2.5), rng.uniform(90, 220))
for st, amp in [(.42, .7), (.55, .45), (.71, .55), (.78, .3)]:   # something falls off a shelf
    tap(st, 300, 2500, amp, rng.uniform(25, 45))
    for j in range(3):
        tap(st + .03 + j * rng.uniform(.03, .07), 900, 4000, amp * .4 / (j + 1), 140)

# 5. hallway reverb: long, dark-ish tail with a little pre-delay
irn = at(2.2)
ir = rng.standard_normal(irn) * np.exp(-np.arange(irn) / sr * 2.6)
ir = lp(2800, ir)
ir[:at(.018)] = 0
ir[0] = 1.0
early = np.zeros(at(.09))
for d, g in [(.011, .5), (.023, .35), (.037, .3), (.052, .22), (.071, .15)]:
    early[at(d)] = g
wet = fftconvolve(dry, ir)[:n] + fftconvolve(dry, early)[:n]
wet /= np.max(np.abs(wet)) + 1e-9
out = dry / np.max(np.abs(dry)) * .8 + wet * .55
out = np.tanh(out / np.max(np.abs(out)) * 2.0) / np.tanh(2.0) * .95
fade = at(.4); out[-fade:] *= np.linspace(1, 0, fade)

wav = "/tmp/door-slam.wav"
w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
mp3 = os.path.join(os.path.dirname(__file__), "..", "public", "fingerville", "sounds", "door-slam.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "160k", mp3], check=True)
print("->", mp3)
