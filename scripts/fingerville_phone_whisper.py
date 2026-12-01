"""Fingerville soundboard: the voice on the other end of the phone.
    python3 scripts/fingerville_phone_whisper.py [whisper|talk-1|talk-2|talk-3|panic]   (needs numpy, scipy, ffmpeg)
    whisper: muffled breathy voice; talk-1/2/3: short lines of a fast, squeaky cartoon phone voice; panic: higher, more panicked
Muffled phone-whisper chatter: breathy noise through moving vowel formants,
syllable envelopes, a little pitched voice underneath, telephone band 300-3400 Hz."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
import sys
MODE = sys.argv[1] if len(sys.argv) > 1 else "whisper"   # whisper | talk-1 | talk-2 | talk-3 | panic
TALK = MODE.startswith("talk") or MODE == "panic"
TWO = MODE == "panic"
SHORT = {"talk-1": 23, "talk-2": 31, "talk-3": 47}   # three short lines, same voice
sr = 44100
rng = np.random.default_rng(71 if TWO else SHORT.get(MODE, 23) if TALK else 11)
dur = 3.4 if TWO else 1.7 if MODE == "talk-1" else 2.7 if MODE in SHORT else 4.2
n = int(sr * dur)
t = np.arange(n) / sr

# syllable timeline: talking in quick bursts with little pauses
env = np.zeros(n)
pos, sylls = 0.15, []
phrase = 0
while pos < dur - .3:
    fast = rng.random() < (.5 if TALK else .35)                      # quick excited runs
    L = rng.uniform(.05, .09) if fast else rng.uniform(.09, .24)
    sylls.append((pos, L, phrase))
    if rng.random() < .16:
        pos += L + (rng.uniform(.08, .15) if MODE in SHORT else rng.uniform(.22, .5)); phrase += 1
    else:
        pos += L + rng.uniform(.01, .05)
VOWELS = [(730, 1090, 2440), (270, 2290, 3010), (300, 870, 2240), (530, 1840, 2480), (570, 840, 2410), (660, 1720, 2410)]
f1 = np.full(n, 500.); f2 = np.full(n, 1500.); f3 = np.full(n, 2500.)
f0 = np.full(n, 330.)
loud = [rng.choice([.35, .55, .8, 1.0, 1.0]) for _ in sylls]
for i, (s, L, ph) in enumerate(sylls):
    a, b = int(s * sr), int((s + L) * sr)
    k = np.arange(b - a) / (b - a)
    env[a:b] = np.maximum(env[a:b], np.sin(np.pi * k) ** .6 * loud[i])
    # intonation: each syllable glides; last one of a phrase swoops up (a question) or drops
    last = i + 1 == len(sylls) or sylls[i + 1][2] != ph
    start = rng.uniform(*((300, 470) if TWO else (230, 380) if TALK else (280, 420))) * (1.2 if loud[i] == 1.0 else 1)
    end = start * (rng.choice([1.6, .65]) if last else rng.uniform(*((.75, 1.35) if TALK else (.85, 1.2))))
    f0[a:b] = np.linspace(start, end, b - a)
    v = VOWELS[rng.integers(len(VOWELS))]
    f1[a:b], f2[a:b], f3[a:b] = (f * 1.3 for f in v)
# smooth formant motion
def smooth(x, ms=25):
    w = int(sr * ms / 1000); return np.convolve(x, np.ones(w) / w, mode="same")
f1, f2, f3 = smooth(f1), smooth(f2), smooth(f3)

# sources: breath noise (whisper) + quiet glottal buzz with a nervous, rising pitch
noise = rng.standard_normal(n)
f0 = smooth(f0, 15) * (1 + .03 * np.sin(2 * np.pi * 6 * t))   # plus a nervous wobble
phase = np.cumsum(f0 / sr)
buzz = (phase % 1.0) * 2 - 1
src = noise * .12 + buzz * 1.0 if TALK else noise * .8 + buzz * .45

# time-varying formant resonators, processed in 10 ms blocks
def resonate(x, fc, bw=120):
    out = np.zeros_like(x); zi = np.zeros(2); B = 441
    for i in range(0, len(x), B):
        f = fc[i]; r = np.exp(-np.pi * bw / sr); th = 2 * np.pi * f / sr
        a = [1, -2 * r * np.cos(th), r * r]; b = [1 - r]
        out[i:i + B], zi = lfilter(b, a, x[i:i + B], zi=zi)
    return out
voice = resonate(src, f1, 110) + .7 * resonate(src, f2, 150) + .35 * resonate(src, f3, 200)
voice *= smooth(env, 8)

# telephone: band-pass, a bit of crunch, faint line hiss
sos = butter(4, [300, 3000] if TALK else [380, 1900], btype="band", fs=sr, output="sos")
voice = sosfilt(sos, voice)
voice /= np.max(np.abs(voice)) + 1e-9
voice = np.tanh(voice * (3 if TALK else 1.6)) / np.tanh(3 if TALK else 1.6)
if not TALK:
    voice = sosfilt(butter(2, 1500, btype="low", fs=sr, output="sos"), voice)
hiss = sosfilt(butter(2, [600, 1800], btype="band", fs=sr, output="sos"), rng.standard_normal(n)) * .03
out = voice * .85 + hiss
fade = int(.05 * sr); out[:fade] *= np.linspace(0, 1, fade); out[-fade:] *= np.linspace(1, 0, fade)
out = out / np.max(np.abs(out)) * .9
import wave
import os, subprocess
wav = f"/tmp/phone-{MODE}.wav"
w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print("syllables", len(sylls))
mp3 = os.path.join(os.path.dirname(__file__), "..", "public", "fingerville", "sounds", f"phone-{'talk-panic' if MODE == 'panic' else MODE}.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-b:a", "128k", mp3], check=True)
print("->", mp3)
