// Pure hand maths on ml5 handPose results (MediaPipe's 21 keypoints).
// No DOM, no audio: node can import this file.
//
//  0 wrist · thumb 1–4 · index 5–8 · middle 9–12 · ring 13–16 · pinky 17–20

export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const PIP = { index: 6, middle: 10, ring: 14, pinky: 18 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Wrist to middle knuckle: a size that scales with distance from the camera.
export function handSize(kp) {
  return dist(kp[0], kp[9]) || 1;
}

// Which fingers are straight. Works at any hand angle because it compares
// distances from the wrist, not up/down on screen.
export function fingersUp(kp) {
  const s = handSize(kp);
  const up = {};
  for (const f of ["index", "middle", "ring", "pinky"]) {
    up[f] = dist(kp[0], kp[TIP[f]]) > dist(kp[0], kp[PIP[f]]) * 1.15;
  }
  // Thumb: out when its tip is well away from the palm (middle knuckle)
  // and further from the pinky knuckle than its own middle joint is.
  up.thumb = dist(kp[4], kp[9]) > s * 0.6 && dist(kp[4], kp[17]) > dist(kp[3], kp[17]);
  return up;
}

// fist | open | point | peace | rock | other, plus how many fingers are up.
export function shapeOf(kp) {
  const up = fingersUp(kp);
  const count = FINGERS.filter((f) => up[f]).length;
  const four = [up.index, up.middle, up.ring, up.pinky].map(Number).join("");
  let name = "other";
  if (count === 0) name = "fist";
  else if (count === 5) name = "open";
  else if (four === "1000") name = "point";
  else if (four === "1100") name = "peace";
  else if (four === "1001") name = "rock";
  return { name, count, up };
}

// Hand height 0 (bottom of frame) … 1 (top), from the middle knuckle.
export function height01(kp, frameH) {
  return clamp01(1 - kp[9].y / frameH);
}

// The two-hand command the hands are showing now, or null.
// shapes: [{name,count}, {name,count}] in any order.
export function commandOf(shapes, gestures) {
  if (shapes.length < 2) return null;
  const [a, b] = shapes;
  for (const g of gestures) {
    if (g.both && a.name === g.both && b.name === g.both) return { id: g.id };
    if (g.bars) {
      const n = a.count === 0 ? b.count : b.count === 0 ? a.count : 0;
      if (n >= 1) return { id: g.id, bars: n, key: `${g.id}:${n}` };
    }
  }
  return null;
}
