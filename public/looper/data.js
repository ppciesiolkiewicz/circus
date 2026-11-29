// Everything a performer might want to change lives here.
// Hand maths is in hands.js, sound in audio.js, screen in app.js.

export const DEFAULTS = {
  bpm: 90,
  beatsPerBar: 4,
  bars: 4,            // loop length; fist + N fingers changes it live
  root: "D",          // drone root note
  octave: 2,
  metronome: true,
  recordDrone: false, // false: loops take the mic only; true: mic + drone
  latencyMs: null,    // null = estimate from the audio device on Start
  showCamera: true,
  model: "full",      // "lite" is faster on a slow laptop, a little less steady
  inputId: "",        // audio input device; "" = the system default
  channel: "both",    // "both" | "1" | "2": one input of an interface (mic in 1, guitar in 2)
  inputGain: 1,       // 0..4
  monitor: false,     // hear the input through the speakers (off if the interface monitors directly)
};

// Bar choices offered as buttons. Gestures can set 1–5.
export const BAR_CHOICES = [1, 2, 3, 4, 5, 8];

// Hold a gesture this long before it fires. Short enough for a show,
// long enough that passing through a shape on the way to another doesn't fire.
export const HOLD_MS = 500;

// Two-hand gestures. Each one fires once per hold; drop the shape to fire it again.
// `left` / `right` are hand shapes from hands.js: fist, open, point, peace, rock.
// `bars` is special: one fist, the other hand shows 1–5 fingers.
export const GESTURES = [
  { id: "record", both: "fist",  label: "Two fists",            does: "Record a loop. Starts on the next bar, runs for the set bars, then plays." },
  { id: "bars",   bars: true,    label: "Fist + 1–5 fingers",   does: "Set the loop length in bars (fist + 4 fingers = 4 bars)." },
  { id: "undo",   both: "rock",  label: "Two rock signs",       does: "Remove the last loop." },
  { id: "drone",  both: "peace", label: "Two peace signs",      does: "Drone on / off." },
];

// Single-finger faders: raise one finger (the highest point of the hand) and
// its height in the zone sets a control, top 100%, bottom 0%. Drop the shape
// and the value stays. Hands are sorted by side of the screen.
// null = a free finger.
export const FADERS = {
  L: { thumb: "hpf",     index: "lpf",       middle: "bpf",   ring: "sub",    pinky: "fifth" },
  R: { thumb: "shimmer", index: "overtones", middle: "delay", ring: "reverb", pinky: "repeats" },
};

// Every control a fader can set, with its starting value.
export const CONTROLS = {
  lpf:       { name: "Low-pass",   def: 0.5 },   // 100% = open
  hpf:       { name: "High-pass",  def: 0 },     // 0% = off
  bpf:       { name: "Band-pass",  def: 0 },     // 0% = off; then the centre sweeps up
  overtones: { name: "Overtones",  def: 0.4 },   // moving harmonics
  repeats: { name: "Repeats",      def: 0.5 },
  sub:     { name: "Sub octave",   def: 0 },
  fifth:   { name: "Fifth",        def: 0 },
  delay:   { name: "Echo",         def: 0 },
  reverb:  { name: "Space",        def: 0 },
  shimmer: { name: "Shimmer",      def: 0 },
};

export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
