"""Fingerville soundboard: rings of phone-ring.mp3, then the handset is picked up.
    python3 scripts/fingerville_ring_pickup.py [1|3]   (needs numpy, scipy, ffmpeg)
1 -> ring-pickup.mp3, 3 -> ring-3-pickup.mp3 (gaps grow a little: suspense)
Pickup = plastic handset clack lifting off the cradle, a little rattle of the
hook switch, then the line click."""
import os, subprocess, sys, wave
RINGS = int(sys.argv[1]) if len(sys.argv) > 1 else 1
import numpy as np
from scipy.signal import butter, sosfilt, lfilter
here = os.path.dirname(__file__)
snd = os.path.join(here, "..", "public", "fingerville", "sounds")
sr = 44100
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", os.path.join(snd, "phone-ring.mp3"), "-ac", "1", "-ar", str(sr), "/tmp/ring.wav"], check=True)
w = wave.open("/tmp/ring.wav"); ring = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
ring = ring[: int(1.5 * sr)].copy()                       # first ring only (0 - 1.41 s)
f = int(.08 * sr); ring[-f:] *= np.linspace(1, 0, f)
rng = np.random.default_rng(3)
bp = lambda lo, hi, x: sosfilt(butter(2, [lo, hi], btype="band", fs=sr, output="sos"), x)

def clack(k, amp, lo=600, hi=3500, decay=120, modes=(820, 1340, 2150)):
    t = np.arange(k) / sr
    x = bp(lo, hi, rng.standard_normal(k)) * np.exp(-t * decay)
    for m in modes:                                       # hard plastic resonances
        r = np.exp(-(decay * .6) / sr); th = 2 * np.pi * m / sr
        exc = np.zeros(k); exc[0] = 1
        x += lfilter([1 - r], [1, -2 * r * np.cos(th), r * r], exc) * 6
    return x / (np.max(np.abs(x)) + 1e-9) * amp

gap = int(.35 * sr)
pick = np.zeros(int(.9 * sr))
k = int(.12 * sr)
pick[0:k] += clack(k, .9)                                  # handset lifts off
for d, a in [(.03, .35), (.055, .2), (.075, .12)]:         # hook switch rattle
    s = int(d * sr); pick[s:s + k] += clack(k, a, 1500, 5000, 260, (2600, 3900))[: len(pick) - s]
s = int(.22 * sr); kk = int(.05 * sr)                      # line click
pick[s:s + kk] += clack(kk, .4, 1000, 4000, 300, (1800,))
# a hint of open line hiss after pickup
s = int(.24 * sr)
pick[s:] += bp(300, 3000, rng.standard_normal(len(pick) - s)) * .015 * np.linspace(1, .3, len(pick) - s)

parts = []
for i in range(RINGS):
    parts.append(ring)
    if i < RINGS - 1:
        parts.append(np.zeros(int((.7 + .25 * i) * sr)))   # 0.7 s, then 0.95 s: the wait gets longer
parts += [np.zeros(int((.55 if RINGS > 1 else .35) * sr)), pick]
out = np.concatenate(parts)
out = out / np.max(np.abs(out)) * .95
wav = "/tmp/ring-pickup.wav"
w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
mp3 = os.path.join(snd, "ring-pickup.mp3" if RINGS == 1 else f"ring-{RINGS}-pickup.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "160k", mp3], check=True)
print("->", mp3)
