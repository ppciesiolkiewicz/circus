"""Fingerville soundboard: a door slam, synthesised.
    python3 scripts/fingerville_door_slam.py   (needs numpy, scipy, ffmpeg)
A solid, dead wooden thump, not a drum: an excitation pushed through many dense,
fast-dying wood modes (so nothing rings hollow), a dull latch clack, a small
bounce in the frame, and a modest room."""
import os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
sr = 44100
rng = np.random.default_rng(9)
dur = 1.8
n = int(sr * dur)
t = np.arange(n) / sr
at = lambda sec: int(sec * sr)
bp = lambda lo, hi, x, o=2: sosfilt(butter(o, [lo, hi], btype="band", fs=sr, output="sos"), x)
lp = lambda f, x, o=2: sosfilt(butter(o, f, btype="low", fs=sr, output="sos"), x)
dry = np.zeros(n)

def wood_hit(start, amp, size=1.0):
    """Dense bank of short wood resonances driven by a soft (low-passed) impulse."""
    s = at(start); k = min(n - s, at(.35)); tt = t[:k]
    exc = lp(3500 / size, rng.standard_normal(at(.012)), 2) * np.hanning(at(.012))
    hit = np.zeros(k)
    # ~60 modes, mostly 90-900 Hz, each dying in 30-90 ms: thick and dead, no ringing tone
    for _ in range(60):
        f = np.exp(rng.uniform(np.log(160), np.log(1600))) / size
        d = rng.uniform(25, 70) * (f / 300) ** .3
        r = np.exp(-d / sr); th = 2 * np.pi * f / sr
        y = lfilter([1 - r], [1, -2 * r * np.cos(th), r * r], np.r_[exc, np.zeros(k - len(exc))])
        hit += y * rng.uniform(.4, 1) / (f / 200) ** .5
    hit = hit / (np.max(np.abs(hit)) + 1e-9)
    # body weight: a quick low push under it (very short, so it doesn't boom like a drum)
    hit += np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 40) * .25
    dry[s:s + k] += hit * amp

# whoosh of the door swinging
L = at(.25)
dry[:L] += bp(150, 600, rng.standard_normal(L)) * np.linspace(0, 1, L) ** 3 * .12

wood_hit(.25, 1.0)                        # the slam
# latch clack: dull, mid, very short
s = at(.252); k = at(.03)
dry[s:s + k] += bp(1200, 4500, rng.standard_normal(k)) * np.exp(-t[:k] * 160) * .7
wood_hit(.315, .28, .8)                   # door bounces once in the frame
wood_hit(.36, .1, .7)

# modest room: short, dark
irn = at(.9)
ir = lp(1500, rng.standard_normal(irn)) * np.exp(-np.arange(irn) / sr * 7)
ir[:at(.012)] = 0
wet = fftconvolve(dry, ir)[:n]
out = dry / np.max(np.abs(dry)) + wet / (np.max(np.abs(wet)) + 1e-9) * .22
out = lp(7000, out)
out = sosfilt(butter(2, 130, btype="high", fs=sr, output="sos"), out)   # less boom
out = np.tanh(out / np.max(np.abs(out)) * 1.6) / np.tanh(1.6) * .95
fade = at(.3); out[-fade:] *= np.linspace(1, 0, fade)

wav = "/tmp/door-slam.wav"
w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
mp3 = os.path.join(os.path.dirname(__file__), "..", "public", "fingerville", "sounds", "door-slam.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "160k", mp3], check=True)
print("->", mp3)
