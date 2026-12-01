"""Fingerville soundboard: a door slam, synthesised.
    python3 scripts/fingerville_door_slam.py   (needs numpy, scipy, ffmpeg)
Thud (low body of the door) + wood knock (a few decaying modes) + latch click
+ a short frame rattle, in a small room."""
import os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
sr = 44100
rng = np.random.default_rng(5)
dur = 1.6
n = int(sr * dur)
t = np.arange(n) / sr
out = np.zeros(n)

def at(sec):
    return int(sec * sr)

# swoosh of the door swinging shut
sw = rng.standard_normal(at(.22)) * np.linspace(0, 1, at(.22)) ** 2
sw = sosfilt(butter(2, [200, 900], btype="band", fs=sr, output="sos"), sw) * .25
out[at(.0):at(.22)] += sw

hit = at(.22)
tt = t[:n - hit]
# thud: low sine drop + low-passed noise, fast decay
thud = np.sin(2 * np.pi * (70 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14)
thud += sosfilt(butter(2, 300, btype="low", fs=sr, output="sos"), rng.standard_normal(len(tt))) * np.exp(-tt * 30) * 1.8
# wood body: a few modes
for f, d, a in [(142, 9, .6), (231, 12, .45), (377, 16, .35), (598, 22, .25), (911, 30, .15)]:
    thud += a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt * d)
# latch click
click = sosfilt(butter(2, 2500, btype="high", fs=sr, output="sos"), rng.standard_normal(len(tt))) * np.exp(-tt * 400) * .7
out[hit:] += thud + click
# frame rattle: a few quick taps after the hit
for k, dt in enumerate([.045, .085, .118, .146]):
    s = hit + at(dt)
    m = len(tt) - at(dt)
    rt = t[:m]
    out[s:] += sosfilt(butter(2, [900, 4000], btype="band", fs=sr, output="sos"), rng.standard_normal(m)) * np.exp(-rt * 180) * (.35 / (k + 1))

# small room
ir_len = at(.5)
ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / sr * 9)
ir = sosfilt(butter(2, 3000, btype="low", fs=sr, output="sos"), ir)
wet = fftconvolve(out, ir)[:n]
out = out + wet / np.max(np.abs(wet)) * .25 * np.max(np.abs(out))
out = np.tanh(out / np.max(np.abs(out)) * 1.8) / np.tanh(1.8) * .95
fade = at(.2); out[-fade:] *= np.linspace(1, 0, fade)

wav = "/tmp/door-slam.wav"
w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
mp3 = os.path.join(os.path.dirname(__file__), "..", "public", "fingerville", "sounds", "door-slam.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "128k", mp3], check=True)
print("->", mp3)
