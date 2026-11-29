// Screen: camera, ml5 handPose, gestures → sound, and the controls.
import { DEFAULTS, BAR_CHOICES, HOLD_MS, GESTURES, FADERS, CONTROLS, NOTES } from "./data.js";
import { shapeOf, commandOf } from "./hands.js";
import { Engine } from "./audio.js";

const $ = (s) => document.querySelector(s);
const KEY = "pc-looper";
const S = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { ...DEFAULTS }; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

const COLORS = { thumb: "#e39a2f", index: "#3fa9c4", middle: "#c06fd3", ring: "#7b8bd9", pinky: "#6fd39a" };
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
const TIPS = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const DRONE_LEVEL = 0.55;  // drone volume (no fader for it)
const ZONE_W = 0.8;        // the box: middle 80% of the frame across…
const ZONE_H = 0.5;        // …and the middle half up and down: a short move covers 0–100%

const engine = new Engine(S);
const video = $("#video"), canvas = $("#stage"), g = canvas.getContext("2d");
let started = false, model = null;
let view = { hands: [], shapes: [] };               // last detection, mirrored
let pend = null;                                    // gesture being held
// Fader values, saved between visits.
S.faders = { ...Object.fromEntries(Object.entries(CONTROLS).map(([k, c]) => [k, c.def])), ...(S.faders || {}) };
let faders = { L: null, R: null };                  // { finger, control, since } per hand while one finger is up
let fired = null;                                   // { mark, text, at } of the last gesture that fired
let flash = { text: "", until: 0 };

// ---- controls ----------------------------------------------------------
function fillControls() {
  $("#bpm").value = $("#bpmSlider").value = S.bpm;
  $("#bpb").value = S.beatsPerBar;
  $("#root").innerHTML = NOTES.map((n) => `<option${n === S.root ? " selected" : ""}>${n}</option>`).join("");
  $("#metro").checked = S.metronome;
  $("#recdrone").checked = S.recordDrone;
  $("#camera").checked = S.showCamera;
  $("#model").value = S.model;
  $("#latency").value = S.latencyMs ?? "";
  $("#channel").value = S.channel;
  $("#gain").value = S.inputGain;
  $("#monitor").checked = S.monitor;
  $("#bars").innerHTML = BAR_CHOICES.map((n) => `<button type="button" data-bars="${n}">${n}</button>`).join("");
  markBars();
  $("#gestures").innerHTML = GESTURES.map((x) => `<li><b>${x.label}</b> ${x.does}</li>`).join("");
  $("#handmap").innerHTML = ["L", "R"].map((side) => `<li class="fhead">${side === "L" ? "Left hand" : "Right hand"}</li>` +
    Object.entries(FADERS[side]).map(([f, id]) => `<li><i style="background:${COLORS[f]}"></i><b>${f}</b> ${id ? CONTROLS[id].name : "nothing yet"}</li>`).join("")).join("");
}

function markBars() {
  for (const b of document.querySelectorAll("#bars button")) b.classList.toggle("on", +b.dataset.bars === S.bars);
  $("#barsNow").textContent = `${S.bars} bar${S.bars > 1 ? "s" : ""}`;
}

function setBars(n) {
  S.bars = n;
  save();
  markBars();
  say(`Loop length: ${n} bar${n > 1 ? "s" : ""}`);
}

// Boxes only commit on Enter or leaving the box, so "1" on the way to "120"
// is never clamped. Empty or junk puts the old value back.
function readNum(el, min, max, old) {
  const v = Math.round(Number(el.value.replace(/[^\d]/g, "")));
  return el.value.trim() === "" || !Number.isFinite(v) ? old : Math.max(min, Math.min(max, v));
}

function setTempo(bpm, bpb) {
  if (!engine.setTempo(bpm, bpb)) {
    $("#bpm").value = $("#bpmSlider").value = engine.bpm;
    $("#bpb").value = engine.beatsPerBar;
    return say("Clear the loops to change the tempo");
  }
  S.bpm = bpm; S.beatsPerBar = bpb; save();
  $("#bpm").value = $("#bpmSlider").value = bpm;
  $("#bpb").value = bpb;
}

// Enter commits, Escape puts the old value back; keys don't reach the page shortcuts.
function boxKeys(el) {
  el.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") el.blur();
    if (e.key === "Escape") { el.dataset.cancel = "1"; el.blur(); }
  });
}

function toggleDrone() {
  if (!started) return;
  engine.drone.setOn(!engine.drone.on);
  $("#drone").classList.toggle("on", engine.drone.on);
  $("#drone").textContent = engine.drone.on ? "Drone on" : "Drone off";
  say(engine.drone.on ? "Drone on" : "Drone off");
}

function toggleRecord() {
  if (!started) return;
  if (engine.take) { engine.cancelTake(); say("Recording cancelled"); }
  else engine.record(S.bars);
}

function say(text) { flash = { text, until: performance.now() + 1400 }; }

function renderLoops() {
  const list = $("#loops");
  $("#tempoLock").hidden = !engine.loops.length;
  $("#bpm").disabled = $("#bpb").disabled = $("#bpmSlider").disabled = engine.loops.length > 0 || !!engine.take;
  if (!engine.loops.length) { list.innerHTML = `<li class="empty">No loops yet.</li>`; return; }
  list.innerHTML = engine.loops.map((l, i) => `
    <li data-id="${l.id}" class="${l.muted ? "muted" : ""}">
      <span class="n">${i + 1}</span>
      <span class="bars">${l.bars} bar${l.bars > 1 ? "s" : ""}</span>
      <span class="prog"><span></span></span>
      <button type="button" data-act="fx" class="${l.fx ? "on" : ""}" aria-pressed="${l.fx}" title="Echo and Space on this loop">FX</button>
      <button type="button" data-act="mute">${l.muted ? "Unmute" : "Mute"}</button>
      <button type="button" data-act="del" aria-label="Remove loop ${i + 1}">&times;</button>
    </li>`).join("");
}

function wire() {
  $("#start").onclick = start;
  for (const id of ["#bpm", "#bpb", "#latency"]) boxKeys($(id));
  $("#bpm").onfocus = $("#bpb").onfocus = $("#latency").onfocus = (e) => e.target.select();
  $("#bpm").onblur = () => {
    if ($("#bpm").dataset.cancel) { delete $("#bpm").dataset.cancel; $("#bpm").value = S.bpm; return; }
    setTempo(readNum($("#bpm"), 30, 240, S.bpm), S.beatsPerBar);
  };
  $("#bpb").onblur = () => {
    if ($("#bpb").dataset.cancel) { delete $("#bpb").dataset.cancel; $("#bpb").value = S.beatsPerBar; return; }
    setTempo(S.bpm, readNum($("#bpb"), 1, 12, S.beatsPerBar));
  };
  $("#bpmSlider").oninput = () => { $("#bpm").value = $("#bpmSlider").value; };
  $("#bpmSlider").onchange = () => setTempo(+$("#bpmSlider").value, S.beatsPerBar);
  $("#bars").onclick = (e) => { const b = e.target.closest("[data-bars]"); if (b) setBars(+b.dataset.bars); };
  $("#root").onchange = () => { S.root = $("#root").value; save(); if (started) engine.drone.setRoot(S.root, S.octave); };
  $("#metro").onchange = () => { S.metronome = engine.metronomeOn = $("#metro").checked; save(); };
  $("#recdrone").onchange = () => { S.recordDrone = $("#recdrone").checked; save(); if (started) engine.setRecordDrone(S.recordDrone); };
  $("#camera").onchange = () => { S.showCamera = $("#camera").checked; save(); };
  $("#model").onchange = () => {
    S.model = $("#model").value; save();
    if (started) say("Reload the page to use the new hand model");
    else loadModel();
  };
  $("#latency").onblur = () => {
    if ($("#latency").dataset.cancel) { delete $("#latency").dataset.cancel; $("#latency").value = S.latencyMs ?? ""; return; }
    const v = $("#latency").value.trim();
    S.latencyMs = v === "" ? null : readNum($("#latency"), 0, 500, S.latencyMs ?? 0);
    $("#latency").value = S.latencyMs ?? "";
    save();
    if (started && S.latencyMs != null) engine.latencyMs = S.latencyMs;
  };
  $("#input").onchange = () => switchInput($("#input").value);
  $("#channel").onchange = () => {
    S.channel = $("#channel").value; save();
    if (started) checkChannels(engine.setInput(inputStream, S.channel));
  };
  $("#gain").oninput = () => { S.inputGain = +$("#gain").value; save(); if (started) engine.setInputGain(S.inputGain); };
  $("#monitor").onchange = () => { S.monitor = $("#monitor").checked; save(); if (started) engine.setMonitor(S.monitor); };
  navigator.mediaDevices?.addEventListener?.("devicechange", () => { if (started) fillInputs(); });
  $("#drone").onclick = toggleDrone;
  $("#rec").onclick = toggleRecord;
  $("#undo").onclick = () => engine.undo();
  $("#clear").onclick = () => engine.clear();
  $("#loops").onclick = (e) => {
    const b = e.target.closest("button"), li = e.target.closest("li[data-id]");
    if (!b || !li) return;
    if (b.dataset.act === "mute") engine.toggleMute(+li.dataset.id);
    if (b.dataset.act === "fx") engine.toggleFx(+li.dataset.id);
    if (b.dataset.act === "del") engine.remove(+li.dataset.id);
  };
  addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea") || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (k === " ") { e.preventDefault(); toggleRecord(); }
    else if (k === "d") toggleDrone();
    else if (k === "z" || k === "backspace") engine.undo();
    else if (k === "m") { $("#metro").click(); }
    else if (k >= "1" && k <= "9" && BAR_CHOICES.includes(+k)) setBars(+k);
  });
  engine.onChange = renderLoops;
}

// ---- audio input -------------------------------------------------------
let inputStream = null;

// Raw input: no voice processing, two channels if the device has them
// (an interface like a Scarlet 2i2 then gives input 1 and input 2 apart).
async function openInput(id) {
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } };
  if (id) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: { ...audio, deviceId: { exact: id } } }); }
    catch { say("That input isn't connected. Using the default"); }
  }
  return navigator.mediaDevices.getUserMedia({ audio });
}

// Device names only show after the mic is allowed, so this runs after Start
// and whenever a device is plugged in or out.
async function fillInputs() {
  const sel = $("#input");
  let devs = [];
  try { devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput"); } catch {}
  const now = inputStream?.getAudioTracks()[0]?.getSettings().deviceId || S.inputId;
  sel.innerHTML = devs.length
    ? devs.map((d, i) => `<option value="${d.deviceId}">${esc(d.label || `Input ${i + 1}`)}</option>`).join("")
    : `<option value="">Default input</option>`;
  if (devs.some((d) => d.deviceId === now)) sel.value = now;
  sel.disabled = !started;
}

const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function checkChannels(n) {
  $("#channelNote").hidden = !(S.channel !== "both" && n < 2);
}

async function switchInput(id) {
  let next;
  try { next = await openInput(id); }
  catch (e) { say(`Input didn't open: ${e.message}`); return fillInputs(); }
  inputStream?.getTracks().forEach((t) => t.stop());
  inputStream = next;
  S.inputId = next.getAudioTracks()[0]?.getSettings().deviceId || id;
  save();
  checkChannels(engine.setInput(next, S.channel));
  fillInputs();
}

// ---- start -------------------------------------------------------------
function status(text, bad = false) {
  const el = $("#status");
  el.textContent = text;
  el.classList.toggle("bad", bad);
}

async function start() {
  $("#start").disabled = true;
  status("Asking for the camera and the mic…");
  let cam = null, mic = null;
  try { cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } }); }
  catch (e) {
    // No camera, no hands: don't start the looper.
    status(`No camera: ${e.message}. Allow it in the browser, then press Start again.`, true);
    $("#start").disabled = false;
    return;
  }
  try { mic = await openInput(S.inputId); }
  catch (e) { status(`No mic: ${e.message}. Allow it in the browser and reload.`, true); $("#start").disabled = false; return; }

  try {
    await engine.init(mic, { root: S.root, octave: S.octave, recordDrone: S.recordDrone, latencyMs: S.latencyMs, channel: S.channel, inputGain: S.inputGain, monitor: S.monitor });
    inputStream = mic;
    checkChannels(engine.setInput(mic, S.channel));
  } catch (e) {
    status(`Sound didn't start: ${e.message}`, true);
    $("#start").disabled = false;
    return;
  }
  engine.metronomeOn = S.metronome;
  $("#latency").placeholder = `auto ${engine.latencyMs}`;
  started = true;
  applyControls();
  document.body.classList.add("live");
  $("#start").hidden = true;
  renderLoops();
  fillInputs();

  video.srcObject = cam;
  await video.play();
  video.width = video.videoWidth;
  video.height = video.videoHeight;

  model.detectStart(video, onHands);
  status("Ready. Show your hands.");
}

// ---- hand model --------------------------------------------------------
// Loads as soon as the page opens; Start stays off until it's ready, so the
// looper never runs without hands. The weights come from Kaggle / Google
// Storage, and a download there can stall for good, so a load that takes
// too long is started again (the first one to finish wins).
const RETRY_S = 30;
let loadId = 0;

function setStart(text, disabled) {
  const b = $("#start");
  b.textContent = text;
  b.disabled = disabled;
}

function loadModel() {
  const id = ++loadId, type = S.model, t0 = performance.now();
  model = null;
  if (!window.ml5) {
    setStart("Hand model can't load", true);
    return status("The hand-tracking library didn't load (no internet?). Reload the page to try again.", true);
  }
  let tries = 0;
  const attempt = () => {
    tries++;
    let made;
    try { made = ml5.handPose({ maxHands: 2, modelType: type, flipped: false }); }
    catch (e) { return failed(e); }
    // ml5 1.3+ returns a Promise of the model; older versions return the model with a `ready` Promise.
    const p = typeof made.then === "function" ? made : made.ready.then(() => made);
    p.then((m) => {
      if (id !== loadId || model) return;
      model = m;
      clearInterval(tick);
      setStart("Start camera, mic & sound", false);
      status(`Hand model ready (${Math.round((performance.now() - t0) / 1000)} s). Use headphones, or the click and drone go into the mic.`);
    }, failed);
  };
  const failed = (e) => {
    if (id !== loadId || model) return;
    status(`Hand model didn't load: ${e.message}. Trying again…`, true);
    setTimeout(() => { if (id === loadId && !model) attempt(); }, 3000);
  };
  setStart("Loading hand model…", true);
  status("Loading the hand model…");
  const tick = setInterval(() => {
    if (id !== loadId || model) return clearInterval(tick);
    const sec = Math.round((performance.now() - t0) / 1000);
    status(`Loading the hand model… ${sec} s${tries > 1 ? `, try ${tries}` : ""}${sec >= 15 ? ". The download is slow." : ""}`);
    if (sec % RETRY_S === 0) attempt();
  }, 1000);
  attempt();
}

// ---- hands → sound -----------------------------------------------------
function onHands(results) {
  const W = video.videoWidth, H = video.videoHeight;
  // Mirror so the screen works like a mirror: your right hand is on the right.
  const hands = results
    .filter((h) => (h.confidence ?? 1) > 0.5)
    .map((h) => h.keypoints.map((p) => ({ x: W - p.x, y: p.y })))
    .sort((a, b) => a[0].x - b[0].x);
  const shapes = hands.map(shapeOf);
  view = { hands, shapes };

  const now = performance.now();
  updateFaders(hands, shapes, W, H, now);
  applyControls();

  hold(commandOf(shapes, GESTURES), performance.now());
}

// ---- single-finger faders ----------------------------------------------
const FADER_WAIT_MS = 200;   // one finger up this long before it moves a fader

function updateFaders(hands, shapes, W, H, now) {
  const z = zoneOf(W, H), sides = sidesOf(hands, W);
  const next = { L: null, R: null };
  hands.forEach((kp, i) => {
    const sh = shapes[i], other = shapes[1 - i];
    if (sh.count !== 1 || other?.name === "fist") return;   // fist + 1 finger is the bars gesture
    const finger = Object.keys(sh.up).find((f) => sh.up[f]);
    const tip = kp[TIPS[finger]];
    if (kp.some((p) => p.y < tip.y - 2)) return;              // the raised finger must be the highest point
    const side = sides[i], control = FADERS[side][finger];
    if (!control) return;
    const was = faders[side];
    const f = was && was.control === control ? was : { finger, control, since: now };
    f.tip = tip;
    next[side] = f;
    f.out = tip.x < z.x0 || tip.x > z.x1;                        // beside the box: shown, not moving
    if (now - f.since < FADER_WAIT_MS || f.out) return;
    const target = Math.max(0, Math.min(1, (z.y1 - tip.y) / (z.y1 - z.y0)));
    S.faders[control] += (target - S.faders[control]) * 0.35;
    if (Math.abs(target - S.faders[control]) < 0.005) S.faders[control] = target;
    f.on = true;
  });
  if ((faders.L?.on && !next.L) || (faders.R?.on && !next.R)) save();   // a fader was let go
  faders = next;
}

// What the speakers get from the faders.
function applyControls() {
  if (!started) return;
  const f = S.faders, d = engine.drone;
  d.setLevel(DRONE_LEVEL);
  d.setLowpass(f.lpf);
  d.setHighpass(f.hpf);
  d.setBandpass(f.bpf);
  d.setOvertones(f.overtones);
  d.setRepeats(f.repeats);
  d.setFx({ sub: f.sub, fifth: f.fifth, delay: f.delay, reverb: f.reverb, shimmer: f.shimmer });
}

// ---- the zone ----------------------------------------------------------
function zoneOf(W, H) {
  const mx = W * (1 - ZONE_W) / 2, my = H * (1 - ZONE_H) / 2;
  return { x0: mx, y0: my, x1: W - mx, y1: H - my };
}
const inside = (z, p) => p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1;

// Hands are sorted left to right. One hand alone counts as the side it's on.
function sidesOf(hands, W) {
  if (hands.length >= 2) return ["L", "R"];
  if (hands.length === 1) return [hands[0][0].x < W / 2 ? "L" : "R"];
  return [];
}



// A gesture fires once after HOLD_MS. A flicker of a frame or two doesn't
// reset the hold; dropping the shape for a moment lets it fire again.
function hold(cmd, now) {
  const key = cmd ? cmd.key || cmd.id : null;
  if (key && pend && pend.key === key) pend.seen = now;
  else if (key && (!pend || now - pend.seen > 150)) pend = { key, cmd, since: now, seen: now, fired: false };
  else if (!key && pend && now - pend.seen > 250) pend = null;
  if (pend && !pend.fired && key === pend.key && now - pend.since >= HOLD_MS) {
    pend.fired = true;
    const c = pend.cmd;
    fired = { ...gestureLook(c), at: now };
    if (c.id === "record") toggleRecord();
    else if (c.id === "bars") setBars(c.bars);
    else if (c.id === "undo") { say(engine.take ? "Recording cancelled" : engine.loops.length ? "Last loop removed" : "No loops to remove"); engine.undo(); }
    else if (c.id === "drone") toggleDrone();
  }
}

// ---- drawing -----------------------------------------------------------

// Level bars on the stage: what the hands have set right now.
const BARS = ["L", "R"].flatMap((side) => Object.entries(FADERS[side]).filter(([, id]) => id).map(([finger, id]) => ({
  id, side, finger, name: CONTROLS[id].name, color: COLORS[finger],
  get: () => S.faders[id],
})));
function renderBars() {
  const box = $("#levels");
  if (!box.firstChild) {
    box.innerHTML = BARS.map((b, i) => `${i === 0 || BARS[i - 1].side !== b.side ? `<p>${b.side === "L" ? "Left hand" : "Right hand"}</p>` : ""}<div class="lv" data-id="${b.id}" title="${b.finger}"><span>${b.name}</span><i style="--c:${b.color}"><b></b></i><em></em></div>`).join("");
  }
  for (const b of BARS) {
    const v = b.get(), row = box.querySelector(`[data-id="${b.id}"]`);
    row.querySelector("b").style.width = `${v * 100}%`;
    row.querySelector("em").textContent = Math.round(v * 100);
    row.classList.toggle("on", v > 0.01);
    row.classList.toggle("live", faders[b.side]?.control === b.id);
  }
}

function drawFader(f, z, u, side) {
  const v = S.faders[f.control], col = COLORS[f.finger];
  const x = f.tip.x + (side === "L" ? -48 : 48) * u, top = z.y0, bot = z.y1;
  const wait = !f.on || f.out;
  g.save();
  g.globalAlpha = wait ? 0.4 : 1;
  g.lineCap = "round";
  g.lineWidth = 10 * u;
  g.strokeStyle = "rgba(255,255,255,.2)";
  g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
  const y = bot - v * (bot - top);
  g.strokeStyle = col;
  g.beginPath(); g.moveTo(x, bot); g.lineTo(x, y); g.stroke();
  g.fillStyle = col;
  g.beginPath(); g.arc(x, y, 12 * u, 0, Math.PI * 2); g.fill();
  g.font = `700 ${26 * u}px Archivo, sans-serif`;
  g.fillStyle = "#fff";
  g.textAlign = side === "L" ? "right" : "left";
  g.textBaseline = "middle";
  g.shadowColor = "#000"; g.shadowBlur = 6 * u;
  g.fillText(`${CONTROLS[f.control].name} ${Math.round(v * 100)}%`, x + (side === "L" ? -22 : 22) * u, y);
  g.restore();
}

// What a gesture looks like in the ring: a short mark inside, its name below.
function gestureLook(c) {
  if (c.id === "bars") return { mark: String(c.bars), text: `${c.bars} bar${c.bars > 1 ? "s" : ""}` };
  const marks = { record: "●", undo: "↶", drone: "∿" };
  const names = { record: "Record", undo: "Undo", drone: "Drone" };
  return { mark: marks[c.id] || "", text: names[c.id] || GESTURES.find((x) => x.id === c.id)?.label || c.id };
}

function drawRing(x, y, u, p, look, alpha, done) {
  const r = 70 * u;
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#4fc3a1";
  const col = look.mark === "●" ? "#e0494b" : done ? accent : "#fff";
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = "rgba(0,0,0,.45)";
  g.beginPath(); g.arc(x, y, r + 10 * u, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12 * u;
  g.lineCap = "round";
  g.strokeStyle = "rgba(255,255,255,.2)";
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = col;
  g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
  if (done) { g.fillStyle = col; g.globalAlpha = alpha * 0.35; g.beginPath(); g.arc(x, y, r - 6 * u, 0, Math.PI * 2); g.fill(); g.globalAlpha = alpha; }
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 ${56 * u}px Archivo, sans-serif`;
  g.fillText(look.mark, x, y + 2 * u);
  g.font = `600 ${30 * u}px Archivo, sans-serif`;
  g.shadowColor = "#000"; g.shadowBlur = 8 * u;
  g.fillText(look.text, x, y + r + 44 * u);
  g.restore();
}

function draw() {
  requestAnimationFrame(draw);
  const W = video.videoWidth || 1280, H = video.videoHeight || 720;
  if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
  const css = getComputedStyle(document.body);
  g.fillStyle = css.getPropertyValue("--floor");
  g.fillRect(0, 0, W, H);
  if (S.showCamera && video.readyState >= 2) {
    g.save();
    g.globalAlpha = 0.5;
    g.translate(W, 0);
    g.scale(-1, 1);
    g.drawImage(video, 0, 0, W, H);
    g.restore();
  }
  const u = W / 1280; // line widths scale with the frame

  const { hands, shapes } = view;
  hands.forEach((kp, i) => {
    g.strokeStyle = "rgba(255,255,255,.55)";
    g.lineWidth = 3 * u;
    for (const chain of BONES) {
      g.beginPath();
      chain.forEach((j, n) => (n ? g.lineTo(kp[j].x, kp[j].y) : g.moveTo(kp[j].x, kp[j].y)));
      g.stroke();
    }
    for (const [f, j] of Object.entries(TIPS)) {
      g.fillStyle = COLORS[f];
      g.beginPath();
      g.arc(kp[j].x, kp[j].y, 9 * u, 0, Math.PI * 2);
      g.fill();
    }
    const s = shapes[i];
    if (s) {
      g.font = `600 ${22 * u}px Archivo, sans-serif`;
      g.fillStyle = "#fff";
      g.textAlign = "center";
      g.fillText(s.name === "other" ? `${s.count}` : `${s.name} · ${s.count}`, kp[0].x, kp[0].y + 40 * u);
    }
  });

  // The zone: faders read height inside it.
  const z = zoneOf(W, H);
  g.save();
  g.setLineDash([14 * u, 10 * u]);
  g.lineWidth = 2 * u;
  g.strokeStyle = faders.L || faders.R ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.18)";
  g.strokeRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
  g.restore();

  // Active faders: a gauge beside the raised finger.
  for (const side of ["L", "R"]) {
    const f = faders[side];
    if (f && f.tip) drawFader(f, z, u, side);
  }

  // Gesture ring in the middle: fills while held, then flashes when it fires.
  const tnow = performance.now();
  if (pend && !pend.fired) drawRing(W / 2, H / 2, u, Math.min(1, (tnow - pend.since) / HOLD_MS), gestureLook(pend.cmd), 1, false);
  else if (fired && tnow - fired.at < 700) {
    const k = (tnow - fired.at) / 700;
    drawRing(W / 2, H / 2, u * (1 + k * 0.25), 1, fired, 1 - k * k, true);
  }

  hud();
}

function hud() {
  if (!started) return;
  const t = engine.now(), pos = engine.position(t), take = engine.take;
  $("#pos").textContent = `Bar ${pos.bar} · ${pos.beat}/${engine.beatsPerBar}`;
  const dots = $("#beats");
  if (dots.children.length !== engine.beatsPerBar) dots.innerHTML = "<i></i>".repeat(engine.beatsPerBar);
  [...dots.children].forEach((d, i) => d.classList.toggle("on", i === pos.beat - 1));

  const recState = take ? "cancel" : "record";
  const rb = $("#rec");
  if (rb.dataset.state !== recState) {
    rb.dataset.state = recState;
    rb.innerHTML = take ? `<span class="ico" aria-hidden="true">✕</span>Cancel` : `<span class="ico" aria-hidden="true">●</span>Record`;
    rb.classList.toggle("cancel", !!take);
  }

  const big = $("#big"), stage = $("#stagewrap");
  stage.classList.toggle("armed", !!take && t < take.start);
  stage.classList.toggle("rec", !!take && t >= take.start);
  if (take && t < take.start) {
    big.textContent = `${Math.ceil((take.start - t) / engine.beatDur - 1e-3)}`;
    big.dataset.kind = "count";
  } else if (take) {
    const done = (t - take.start) / engine.barDur;
    big.textContent = `REC ${Math.min(take.bars, Math.floor(done) + 1)}/${take.bars}`;
    big.dataset.kind = "rec";
  } else if (performance.now() < flash.until) {
    big.textContent = flash.text;
    big.dataset.kind = "say";
  } else {
    big.textContent = "";
    big.dataset.kind = "";
  }

  renderBars();
  if (started) {
    const lv = engine.inputLevel();
    const m = $("#meter span");
    m.style.width = `${Math.min(1, lv) * 100}%`;
    m.classList.toggle("clip", lv >= 0.98);
  }
  for (const li of document.querySelectorAll("#loops li[data-id]")) {
    const l = engine.loops.find((x) => x.id === +li.dataset.id);
    if (l) li.querySelector(".prog span").style.width = `${engine.loopProgress(l, t) * 100}%`;
  }
}

fillControls();
wire();
loadModel();
requestAnimationFrame(draw);
