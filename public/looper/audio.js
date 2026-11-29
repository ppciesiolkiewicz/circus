// Sound: a bar clock, a click, a drone with five finger effects, and a looper
// that records from the mic on exact bar lines (an AudioWorklet counts frames).
import { NOTES } from "./data.js";

// Records frames [start, end) of its input, then posts them back. Frame-exact,
// so a loop starts on the bar line no matter how late the gesture came in.
const RECORDER = `
class PcRec extends AudioWorkletProcessor {
  constructor() {
    super();
    this.jobs = [];
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.cancel != null) { this.jobs = this.jobs.filter((j) => j.id !== m.cancel); return; }
      this.jobs.push({ ...m, buf: new Float32Array(m.end - m.start) });
    };
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    const f0 = currentFrame, n = ch ? ch.length : 128;
    for (let k = this.jobs.length - 1; k >= 0; k--) {
      const j = this.jobs[k];
      if (ch) {
        const s = Math.max(f0, j.start), e = Math.min(f0 + n, j.end);
        for (let f = s; f < e; f++) j.buf[f - j.start] = ch[f - f0];
      }
      if (f0 + n >= j.end) {
        this.port.postMessage({ id: j.id, buf: j.buf }, [j.buf.buffer]);
        this.jobs.splice(k, 1);
      }
    }
    return true;
  }
}
registerProcessor("pc-rec", PcRec);
`;

const SMOOTH = 0.08; // seconds, for every hand-driven parameter

export class Engine {
  constructor(opts) {
    this.bpm = opts.bpm;
    this.beatsPerBar = opts.beatsPerBar;
    this.metronomeOn = opts.metronome;
    this.loops = [];
    this.take = null;      // { id, start, end, bars } while armed or recording
    this.onChange = () => {};
    this.onError = () => {};
    this._takeId = 0;
  }

  async init(micStream, { root, octave, recordDrone, latencyMs, channel = "both", inputGain = 1, monitor = false }) {
    const ctx = (this.ctx = new AudioContext({ latencyHint: "interactive" }));
    await ctx.resume();
    const blobUrl = URL.createObjectURL(new Blob([RECORDER], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(blobUrl);

    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.loopBus = ctx.createGain();
    this.loopBus.connect(this.master);
    this.clickBus = ctx.createGain();
    this.clickBus.gain.value = 0.5;
    this.clickBus.connect(this.master);

    // Everything recorded goes through recBus → recorder (mono).
    this.recBus = ctx.createGain();
    this.recorder = new AudioWorkletNode(ctx, "pc-rec", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" });
    this.recorder.port.onmessage = (e) => this._takeDone(e.data);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    this.recBus.connect(this.recorder).connect(mute).connect(ctx.destination); // keeps the worklet running

    // Input chain: source → (one channel of it) → inGain → recBus, meter, monitor.
    this.inGain = ctx.createGain();
    this.inGain.gain.value = inputGain ?? 1;
    this.inGain.connect(this.recBus);
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 1024;
    this._meterBuf = new Float32Array(this.meter.fftSize);
    this.inGain.connect(this.meter);
    this.monitor = ctx.createGain();
    this.monitor.gain.value = monitor ? 1 : 0;
    this.inGain.connect(this.monitor).connect(this.master);
    this.setInput(micStream, channel);

    this.drone = new Drone(ctx, this.master);
    this.monitor.connect(this.drone.fxIn);
    this.droneTap = ctx.createGain();
    this.drone.out.connect(this.droneTap).connect(this.recBus);
    this.setRecordDrone(recordDrone);
    this.drone.setRoot(root, octave);
    this.drone.setBeat(60 / this.bpm);

    // Mic → speaker → ear → instrument → mic: shift the recording window by
    // both device latencies so a loop lands where it was played.
    const auto = Math.round(((ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000 + 10);
    this.latencyMs = latencyMs ?? auto;

    this.t0 = ctx.currentTime + 0.1;
    this.nextClick = this.t0;
    this._tick = setInterval(() => this._schedule(), 25);
  }

  // ---- clock -------------------------------------------------------------
  get beatDur() { return 60 / this.bpm; }
  get barDur() { return this.beatDur * this.beatsPerBar; }
  now() { return this.ctx ? this.ctx.currentTime : 0; }

  position(t = this.now()) {
    const beats = Math.max(0, (t - this.t0) / this.beatDur);
    const b = Math.floor(beats);
    return { bar: Math.floor(b / this.beatsPerBar) + 1, beat: (b % this.beatsPerBar) + 1, frac: beats - b };
  }

  nextBar(t = this.now()) {
    const n = Math.ceil((t - this.t0) / this.barDur + 1e-6);
    return this.t0 + Math.max(0, n) * this.barDur;
  }

  // Tempo is fixed while loops exist: they were recorded at it.
  setTempo(bpm, beatsPerBar) {
    if (this.loops.length || this.take) return false;
    this.bpm = bpm;
    this.beatsPerBar = beatsPerBar;
    if (this.ctx) {
      this.t0 = this.ctx.currentTime + 0.05;
      this.nextClick = this.t0;
      this.drone.setBeat(this.beatDur);
    }
    return true;
  }

  _schedule() {
    const ctx = this.ctx;
    while (this.nextClick < ctx.currentTime + 0.12) {
      const n = Math.round((this.nextClick - this.t0) / this.beatDur);
      if (this.metronomeOn) this._click(this.nextClick, n % this.beatsPerBar === 0);
      this.nextClick += this.beatDur;
    }
  }

  _click(t, accent) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = accent ? 1760 : 1100;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(accent ? 0.9 : 0.5, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(this.clickBus);
    o.start(t);
    o.stop(t + 0.06);
  }

  // Swap the recorded input. channel: "both" (mixed to mono), "1" or "2"
  // (one input of an audio interface, e.g. mic in 1, guitar in 2).
  // Returns how many channels the input has.
  setInput(stream, channel = "both") {
    if (this.mic) this.mic.disconnect();
    if (this._split) this._split.disconnect();
    this.mic = this._split = null;
    const track = stream && stream.getAudioTracks()[0];
    if (!track) return 0;
    this.mic = this.ctx.createMediaStreamSource(stream);
    const chans = track.getSettings().channelCount || this.mic.channelCount || 1;
    const pick = channel === "2" ? 1 : channel === "1" ? 0 : -1;
    if (pick >= 0 && chans >= 2) {
      this._split = this.ctx.createChannelSplitter(Math.max(2, chans));
      this.mic.connect(this._split);
      this._split.connect(this.inGain, pick);
    } else {
      this.mic.connect(this.inGain);
    }
    return chans;
  }

  setInputGain(v) { this.inGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  setMonitor(on) { this.monitor.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02); }

  // Input peak 0..1 (after the gain), for the level meter.
  inputLevel() {
    if (!this.meter) return 0;
    this.meter.getFloatTimeDomainData(this._meterBuf);
    let p = 0;
    for (const v of this._meterBuf) p = Math.max(p, Math.abs(v));
    return p;
  }

  setRecordDrone(on) {
    this.recordDrone = on;
    if (this.droneTap) this.droneTap.gain.value = on ? 1 : 0;
  }

  // ---- looper ------------------------------------------------------------
  // Arms a take: recording starts on the next bar line and runs `bars` bars.
  record(bars) {
    if (this.take) return null;
    const start = this.nextBar();
    const end = start + bars * this.barDur;
    const sr = this.ctx.sampleRate, lat = Math.round((this.latencyMs / 1000) * sr);
    const id = ++this._takeId;
    const startF = Math.round(start * sr) + lat;
    const frames = Math.round(bars * this.barDur * sr);
    this.take = { id, start, end, bars };
    this.recorder.port.postMessage({ id, start: startF, end: startF + frames });
    this.onChange();
    return this.take;
  }

  cancelTake() {
    if (!this.take) return;
    this.recorder.port.postMessage({ cancel: this.take.id });
    this.take = null;
    this.onChange();
  }

  _takeDone({ id, buf }) {
    const take = this.take;
    if (!take || take.id !== id) return;
    this.take = null;
    const ctx = this.ctx;
    // 3 ms fades at the seam so the loop point doesn't click.
    const fade = Math.min(Math.round(ctx.sampleRate * 0.003), buf.length >> 2);
    for (let i = 0; i < fade; i++) {
      buf[i] *= i / fade;
      buf[buf.length - 1 - i] *= i / fade;
    }
    const buffer = ctx.createBuffer(1, buf.length, ctx.sampleRate);
    buffer.copyToChannel(buf, 0);

    const gain = ctx.createGain();
    gain.connect(this.loopBus);
    const fxSend = ctx.createGain();       // this loop into Echo and Space; off per loop
    gain.connect(fxSend).connect(this.drone.fxIn);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    // The loop's bar 1 is the bar line where recording ended. The last frames
    // arrive a moment after that line, so join the loop at the right offset.
    const len = buffer.duration;
    const when = ctx.currentTime + 0.02;
    const offset = (((when - take.end) % len) + len) % len;
    src.start(when, offset);

    this.loops.push({ id, bars: take.bars, src, gain, fxSend, fx: true, start: take.end, len, muted: false });
    this.onChange();
  }

  loopProgress(loop, t = this.now()) {
    return ((((t - loop.start) % loop.len) + loop.len) % loop.len) / loop.len;
  }

  toggleMute(id) {
    const l = this.loops.find((x) => x.id === id);
    if (!l) return;
    l.muted = !l.muted;
    l.gain.gain.setTargetAtTime(l.muted ? 0 : 1, this.now(), 0.01);
    this.onChange();
  }

  toggleFx(id) {
    const l = this.loops.find((x) => x.id === id);
    if (!l) return;
    l.fx = !l.fx;
    l.fxSend.gain.setTargetAtTime(l.fx ? 1 : 0, this.now(), 0.02);
    this.onChange();
  }

  remove(id) {
    const i = this.loops.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [l] = this.loops.splice(i, 1);
    l.gain.gain.setTargetAtTime(0, this.now(), 0.01);
    l.src.stop(this.now() + 0.05);
    this.onChange();
  }

  undo() {
    if (this.take) return this.cancelTake();
    const last = this.loops[this.loops.length - 1];
    if (last) this.remove(last.id);
  }

  clear() {
    this.cancelTake();
    for (const l of [...this.loops]) this.remove(l.id);
  }
}

// A held chord: two detuned saws on the root, plus layers the fingers bring in.
class Drone {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.on = false;
    const t = ctx.currentTime;

    // Filters in a row: low-pass → high-pass → band-pass (dry/wet).
    // Each one sits wide open at its rest value, so they only colour the
    // drone when a fader moves them.
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 600;
    this.filter.Q.value = 4;
    this.hpf = ctx.createBiquadFilter();
    this.hpf.type = "highpass";
    this.hpf.frequency.value = 20;
    this.hpf.Q.value = 2;
    this.bpf = ctx.createBiquadFilter();
    this.bpf.type = "bandpass";
    this.bpf.frequency.value = 800;
    this.bpf.Q.value = 6;
    this.bpDry = ctx.createGain();
    this.bpWet = ctx.createGain();
    this.bpWet.gain.value = 0;

    this.level = ctx.createGain();
    this.level.gain.value = 0.5;
    this.gate = ctx.createGain();    // on/off
    this.gate.gain.value = 0;
    this.out = ctx.createGain();     // dry + effects, the drone as heard
    this.filter.connect(this.hpf);
    this.hpf.connect(this.bpDry).connect(this.level);
    this.hpf.connect(this.bpf).connect(this.bpWet).connect(this.level);
    this.level.connect(this.gate);
    this.gate.connect(this.out);
    this.out.connect(dest);

    const osc = (type, gainV, target = this.filter) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      g.gain.value = gainV;
      o.connect(g).connect(target);
      o.start(t);
      return { o, g };
    };
    this.v = {
      a: osc("sawtooth", 0.18),
      b: osc("sawtooth", 0.18),
      sub: osc("sine", 0),
      fifth: osc("sawtooth", 0),
      // Shimmer skips the filter: it should sparkle even when the drone is dark.
      sh1: osc("sine", 0, this.gate),
      sh2: osc("sine", 0, this.gate),
    };
    this.v.b.o.detune.value = 8;
    this.v.a.o.detune.value = -6;

    // Overtones: sines on harmonics 2–12, each swelling and fading on its own
    // slow, unrelated cycle, so the drone's colour keeps moving. They go
    // through the filters, so a low-pass sweep plays them like a vowel.
    this.overtones = 0;
    this.partials = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => ({
      n,
      ...osc("sine", 0),
      base: 0.08 / n ** 0.6,
      rate: 0.015 + Math.random() * 0.09,   // Hz: one swell every 10–60 s
      rate2: 0.05 + Math.random() * 0.2,
      phase: Math.random() * Math.PI * 2,
    }));
    this._move = setInterval(() => this._tickOvertones(), 150);

    // Echo: dotted eighth, fed back.
    this.delay = ctx.createDelay(4);
    this.fb = ctx.createGain();
    this.fb.gain.value = 0.45;
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0;
    // Echo and Space are shared: the drone, the loops and the monitored input
    // all send into fxIn. Their return goes to the speakers (fxOut), not into
    // the drone's own output, so a recording doesn't take in the loops' echo.
    this.fxIn = ctx.createGain();
    this.fxOut = ctx.createGain();
    this.fxOut.connect(dest);
    this.gate.connect(this.fxIn);
    this.fxIn.connect(this.delaySend).connect(this.delay);
    this.delay.connect(this.fb).connect(this.delay);
    this.delay.connect(this.fxOut);

    // Space: a long reverb from decaying noise.
    this.verb = ctx.createConvolver();
    this.verb.buffer = impulse(ctx, 4);
    this.verbSend = ctx.createGain();
    this.verbSend.gain.value = 0;
    this.fxIn.connect(this.verbSend).connect(this.verb).connect(this.fxOut);
  }

  setRoot(name, octave) {
    const midi = 12 * (octave + 1) + NOTES.indexOf(name);
    const f = 440 * 2 ** ((midi - 69) / 12);
    const t = this.ctx.currentTime;
    const set = (v, x) => v.o.frequency.setTargetAtTime(x, t, 0.05);
    set(this.v.a, f);
    set(this.v.b, f);
    set(this.v.sub, f / 2);
    set(this.v.fifth, f * 1.5);
    set(this.v.sh1, f * 4);
    set(this.v.sh2, f * 6);
    for (const p of this.partials) p.o.frequency.setTargetAtTime(f * p.n, t, 0.05);
  }

  _tickOvertones() {
    const t = this.ctx.currentTime, k = this.overtones;
    for (const p of this.partials) {
      const slow = 0.5 + 0.5 * Math.sin(2 * Math.PI * p.rate * t + p.phase);
      const fast = 0.75 + 0.25 * Math.sin(2 * Math.PI * p.rate2 * t + p.phase * 2);
      p.g.gain.setTargetAtTime(k * p.base * slow * slow * fast, t, 0.4);
    }
    // The two saws drift a few cents against each other: a slow beating.
    const d = Math.sin(2 * Math.PI * 0.03 * t) * 4 * (0.3 + k);
    this.v.a.o.detune.setTargetAtTime(-6 - d, t, 0.5);
    this.v.b.o.detune.setTargetAtTime(8 + d, t, 0.5);
  }

  setOvertones(v) { this.overtones = v; }

  setBeat(beatDur) {
    this.delay.delayTime.setTargetAtTime(beatDur * 0.75, this.ctx.currentTime, 0.05);
  }

  setOn(on) {
    this.on = on;
    this.gate.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 0.4 : 0.6);
  }

  // Low-pass 0..1 → 150 Hz … 8 kHz, on an exponential scale (ears hear it evenly).
  setLowpass(v) {
    this.filter.frequency.setTargetAtTime(150 * (8000 / 150) ** v, this.ctx.currentTime, SMOOTH);
  }

  // High-pass 0..1 → 20 Hz (off) … 3 kHz.
  setHighpass(v) {
    this.hpf.frequency.setTargetAtTime(20 * (3000 / 20) ** v, this.ctx.currentTime, SMOOTH);
  }

  // Band-pass 0..1: fades in over the first 10%, then sweeps its centre
  // 200 Hz … 4 kHz. 0 = off.
  setBandpass(v) {
    const t = this.ctx.currentTime, wet = Math.min(1, v / 0.1);
    this.bpWet.gain.setTargetAtTime(wet * 1.6, t, SMOOTH);   // a narrow band is quiet: make it up
    this.bpDry.gain.setTargetAtTime(1 - wet, t, SMOOTH);
    this.bpf.frequency.setTargetAtTime(200 * (4000 / 200) ** Math.max(0, (v - 0.1) / 0.9), t, SMOOTH);
  }

  // 0..1 → echo feedback 0 … 0.85 (more repeats, never runs away).
  setRepeats(v) {
    this.fb.gain.setTargetAtTime(0.85 * v, this.ctx.currentTime, SMOOTH);
  }

  setLevel(v) {
    this.level.gain.setTargetAtTime(v, this.ctx.currentTime, SMOOTH);
  }

  // fx: { sub, fifth, delay, reverb, shimmer } each 0..1
  setFx(fx) {
    const t = this.ctx.currentTime, s = (p, v) => p.setTargetAtTime(v, t, SMOOTH);
    s(this.v.sub.g.gain, 0.35 * fx.sub);
    s(this.v.fifth.g.gain, 0.14 * fx.fifth);
    s(this.delaySend.gain, 0.8 * fx.delay);
    s(this.verbSend.gain, 1.2 * fx.reverb);
    s(this.v.sh1.g.gain, 0.05 * fx.shimmer);
    s(this.v.sh2.g.gain, 0.03 * fx.shimmer);
  }
}

function impulse(ctx, seconds) {
  const n = Math.round(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  }
  return b;
}
