// A short animation that shows why you lost. Each scene lasts config.loseSceneSeconds.
// `t` is always the time in seconds since the loss. The sounds in lose-sounds.js use the same times.
import { findPose } from "./car.js";
import { rowToY } from "./road.js";

const INK = "#22223b";
const WHITE = "#ffffff";

// ---------- Small helpers ----------

// 0 before `from`, 1 after `to`, and in between it grows evenly.
const between = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const hill = (share) => Math.sin(share * Math.PI); // 0, then 1 in the middle, then 0 again
const mix = (from, to, share) => from + (to - from) * share;

const colors = {};
const paint = (k, hex) => (colors[hex] ??= k.Color.fromHex(hex));

// An outline is a bigger dark shape behind, because KAPLAY's own outline is slow.
function oval(k, x, y, radiusX, radiusY, color, { outline = 0, angle = 0, opacity = 1 } = {}) {
  if (outline) k.drawEllipse({ pos: k.vec2(x, y), radiusX: radiusX + outline, radiusY: radiusY + outline, angle, resolution: 0.6, color: paint(k, INK), opacity });
  k.drawEllipse({ pos: k.vec2(x, y), radiusX, radiusY, angle, resolution: 0.6, color: paint(k, color), opacity });
}

function shape(k, points, color, opacity = 1) {
  k.drawPolygon({ pts: points.map(([x, y]) => k.vec2(x, y)), color: paint(k, color), opacity });
}

function line(k, x1, y1, x2, y2, width, color, opacity = 1) {
  k.drawLine({ p1: k.vec2(x1, y1), p2: k.vec2(x2, y2), width, color: paint(k, color), opacity });
}

function box(k, x, y, width, height, color, angle = 0) {
  k.drawRect({ pos: k.vec2(x, y), width: width + 3, height: height + 3, radius: 2, anchor: "center", angle, color: paint(k, INK) });
  k.drawRect({ pos: k.vec2(x, y), width, height, radius: 1.5, anchor: "center", angle, color: paint(k, color) });
}

// Draws `draw` around its own middle point, moved, turned and resized.
function at(k, x, y, { angle = 0, scaleX = 1, scaleY = scaleX }, draw) {
  k.pushTransform();
  k.pushTranslate(x, y);
  k.pushRotate(angle);
  k.pushScale(scaleX, scaleY);
  draw();
  k.popTransform();
}

// A comic word, such as "MEONG!". It pops up at `from` and is gone at `to`.
function word(k, text, x, y, size, color, t, from, to, angle = -8) {
  if (t < from || t > to) return;
  const pop = Math.min(1.15, (t - from) / 0.1) - Math.max(0, Math.min(0.15, t - from - 0.12));
  const middleX = Math.min(Math.max(x, 48), 132); // keep long words on the screen
  at(k, middleX, y, { angle, scaleX: Math.max(0.05, pop) }, () => {
    for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 2.5]]) {
      k.drawText({ text, size, font: "game", pos: k.vec2(dx, dy), anchor: "center", color: paint(k, INK) });
    }
    k.drawText({ text, size, font: "game", pos: k.vec2(0, 0), anchor: "center", color: paint(k, color) });
  });
}

// ---------- What happens to the van ----------

const SWIPES = [0.6, 0.85, 1.1];

// car.js calls this. It changes the van's pose, so the van takes part in the scene.
export function moveVan(pose, reason, t) {
  if (reason === "cat") {
    pose.angle = 0;
    // Each scratch pushes the van to the other side.
    SWIPES.forEach((swipe, i) => {
      if (t > swipe) pose.x += Math.sin((t - swipe) * 45) * Math.exp(-(t - swipe) * 14) * 7 * (i % 2 ? -1 : 1);
    });
  } else if (reason === "chicken") {
    pose.angle *= 1 - between(t, 0.3, 0.6);
    const squash = t > 0.75 ? Math.sin((t - 0.75) * 24) * Math.exp(-(t - 0.75) * 8) * 0.3 : 0; // the chicken lands
    pose.scaleX += squash;
    pose.scaleY -= squash;
  } else if (reason === "hole" || reason === "mud") {
    const fall = between(t, 0.1, reason === "hole" ? 0.9 : 0.65);
    pose.angle = fall * fall * 540;
    pose.scaleX = pose.scaleY = 1 - fall;
    pose.lift = 0;
  } else if (reason === "roadworks") {
    pose.y += hill(between(t, 0, 0.3)) * 8; // bounces back
    pose.angle *= 1 - between(t, 0.5, 0.85);
    if (t > 0.85) pose.scaleY -= Math.sin((t - 0.85) * 26) * Math.exp(-(t - 0.85) * 9) * 0.25;
  } else if (reason === "cloud") {
    if (t > 0.4) pose.scaleX = pose.scaleY = 0; // swallowed
  } else if (reason === "flies") {
    const rise = between(t, 0.35, 1.7);
    pose.lift = rise * rise * 330 + hill(between(t, 0.1, 0.35)) * 5;
    pose.angle = Math.sin(t * 9) * 7;
  }
}

// chaser.js calls this. The cloud jumps over the van, then sinks back while it chews.
export function cloudLunge(view) {
  if (view.loseReason !== "cloud") return 0;
  const t = view.secondsSinceLoss;
  return hill(between(t, 0.05, 0.6) * 0.5) * 46 - between(t, 0.6, 0.9) * 8;
}

// ---------- The scenes ----------

const SCENES = {
  cat: drawCatScene, chicken: drawChickenScene, hole: drawHoleScene, mud: drawMudScene,
  roadworks: drawRoadworksScene, cloud: drawCloudScene, flies: drawFliesScene,
};

export function drawLoseScene(k, state, config, view) {
  if (!view.loseReason) return;
  const pose = findPose(k, state, config, view);
  const place = { x: config.laneX[state.side], y: rowToY(state.rowIndex, view.cameraRow, config) }; // where it happened
  SCENES[view.loseReason](k, view.secondsSinceLoss, pose, place, config);
}

// The cat jumps on the roof, scratches three times, and is very pleased with itself.
function drawCatScene(k, t, pose, { x, y }) {
  const jump = between(t, 0.08, 0.45);
  const catX = mix(x, pose.x, jump);
  const catY = mix(y, y - 29, jump) - hill(jump) * 40; // on the front, so the scratches stay visible
  const swipe = SWIPES.findIndex((time) => t > time - 0.12 && t < time + 0.1);
  const isProud = t > 1.4;

  at(k, catX, catY, { scaleX: 1.25, angle: isProud ? 0 : Math.sin(t * 40) * 3 }, () => drawAngryCat(k, t, swipe, isProud));
  SWIPES.forEach((time, i) => drawClawMarks(k, pose.x, y + 7, t - time, i % 2 ? -1 : 1));
  word(k, "MEONG!", x, y - 78, 19, "#ffb066", t, 0.05, 0.75);
  word(k, "Hmph.", x, y - 74, 12, WHITE, t, 1.45, 9, 5);
}

function drawAngryCat(k, t, swipe, isProud) {
  const orange = "#f4933a", dark = "#b85a14";
  const tail = Math.sin(t * (isProud ? 4 : 22)) * 6;
  // An angry cat makes its tail thick and its back fur sharp.
  line(k, 10, 4, 21, -8 + tail, isProud ? 7 : 11, INK);
  line(k, 10, 4, 21, -8 + tail, isProud ? 4 : 8, orange);
  if (!isProud) for (const spike of [-9, -3, 3, 9]) shape(k, [[spike - 4, -6], [spike + 4, -6], [spike * 1.5, -21]], INK);
  oval(k, 0, 3, 12, 11, orange, { outline: 1.5 });
  oval(k, 0, 7, 6, 6, "#ffd9ae");

  // The paw that scratches is high and big. Left and right take turns.
  for (const side of [-1, 1]) {
    const isUp = swipe >= 0 && (swipe % 2 ? 1 : -1) === side;
    const pawX = side * (isUp ? 15 : 8);
    const pawY = isUp ? -14 : 13;
    if (isUp) for (const claw of [-3, 0, 3]) shape(k, [[pawX + claw - 1.5, pawY - 4], [pawX + claw + 1.5, pawY - 4], [pawX + claw, pawY - 11]], WHITE);
    oval(k, pawX, pawY, isUp ? 6 : 4.5, isUp ? 6 : 3.5, orange, { outline: 1.3 });
  }

  for (const side of [-1, 1]) {
    shape(k, [[side * 3, -15], [side * 12, -13], [side * 11, -27]], INK);
    shape(k, [[side * 5, -16], [side * 10, -15], [side * 9.8, -23]], "#ff9fb0");
  }
  oval(k, 0, -10, 12, 9.5, orange, { outline: 1.5 });
  for (const stripe of [-3.5, 0, 3.5]) line(k, stripe, -19, stripe, -15, 1.6, dark);
  for (const side of [-1, 1]) {
    if (isProud) {
      line(k, side * 7.5, -11, side * 5, -12.5, 1.5, INK); // closed, happy eyes
      line(k, side * 5, -12.5, side * 2.5, -11, 1.5, INK);
    } else {
      oval(k, side * 5, -11, 3.4, 3.4, "#fff27a", { outline: 0.8 });
      oval(k, side * 5, -11, 1, 2.8, INK);
      line(k, side * 9, -16.5, side * 2, -13.5, 2.2, INK);
    }
    for (const whisker of [-1.5, 1.5]) line(k, side * 8, -7 + whisker * 0.4, side * 16, -7 + whisker * 1.6, 0.9, INK);
  }
  if (isProud) line(k, -2.5, -5, 2.5, -5, 1.4, INK);
  else {
    oval(k, 0, -4.5, 4, 3, INK);
    for (const side of [-1, 1]) shape(k, [[side * 3, -7], [side * 1, -7], [side * 2, -3.5]], WHITE);
  }
}

// Three long lines, drawn quickly from one corner to the other. The marks stay on the van.
function drawClawMarks(k, x, y, sinceSwipe, direction) {
  if (sinceSwipe < 0) return;
  const length = between(sinceSwipe, 0, 0.09);
  const flash = 1 - between(sinceSwipe, 0.1, 0.3);
  for (const offset of [-8, 0, 8]) {
    const startX = x - direction * 16 + offset, startY = y - 18;
    const endX = startX + direction * 30 * length, endY = startY + 34 * length;
    line(k, startX, startY, endX, endY, 2 + flash * 4, INK);
    line(k, startX, startY, endX, endY, 0.8 + flash * 2.5, flash > 0 ? WHITE : "#ff8066");
  }
}

// The chicken flies up in panic, lands on the roof, and lays an egg on the windscreen.
function drawChickenScene(k, t, pose, { x, y }) {
  const flight = between(t, 0, 0.75);
  const isSitting = flight === 1;
  const wiggle = t > 0.95 && t < 1.15 ? Math.sin(t * 70) * 3 : 0;
  const chickenY = mix(y, y + 17, flight) - hill(flight) * 105; // on the back, so the windscreen stays visible

  drawEgg(k, t, pose.x, y);
  drawFeathers(k, t, x, y);
  at(k, pose.x + wiggle, chickenY, { angle: isSitting ? 0 : flight * 720, scaleX: 1.1 }, () => drawSceneChicken(k, t, isSitting));
  word(k, "KOK KOK!", x, y - 62, 17, "#ffd166", t, 0.05, 0.7);
  word(k, "Plok!", x, y - 52, 17, WHITE, t, 1.42, 9, 6);
}

function drawSceneChicken(k, t, isSitting) {
  const flap = isSitting ? 0 : Math.sin(t * 50) * 9;
  const isPushing = t > 0.95 && t < 1.15;
  for (const side of [-1, 1]) oval(k, side * 13, 2 - flap * 0.5, 7, 4 + Math.abs(flap) * 0.3, "#e3dcd3", { outline: 1.3, angle: side * (20 - flap * 4) });
  oval(k, 0, 3, 12, 11, WHITE, { outline: 1.5 });
  for (const [combX, combY] of [[-4, -16], [0, -18], [4, -16]]) oval(k, combX, combY, 3, 3.6, "#e63946", { outline: 1.2 });
  oval(k, 0, -8, 8, 8, WHITE, { outline: 1.5 });
  oval(k, 0, -4, 7, 5, WHITE);
  shape(k, [[-4, -7], [4, -7], [0, 0.5]], INK);
  shape(k, [[-2.8, -6.2], [2.8, -6.2], [0, -1]], "#f77f00");
  for (const side of [-1, 1]) {
    if (isPushing) {
      line(k, side * 6, -11.5, side * 2.5, -9.5, 1.5, INK); // eyes shut tight
    } else {
      oval(k, side * 4, -10, 2.8, 2.8, WHITE, { outline: 0.9 });
      oval(k, side * 4, -10, 1.2, 1.2, INK);
    }
    if (t > 1.15) oval(k, side * 6, -6, 2, 1.3, "#ff9fb0"); // a bit shy after the egg
  }
}

// The egg pops out, flies a small arc, and becomes a fried egg on the windscreen.
function drawEgg(k, t, x, y) {
  const fly = between(t, 1.12, 1.42);
  if (fly === 0) return;
  if (fly < 1) {
    oval(k, x + 16 * hill(fly), mix(y + 20, y - 14, fly) - hill(fly) * 14, 4, 5.2, "#fff3d6", { outline: 1.3, angle: fly * 300 });
    return;
  }
  const splat = 1 + Math.sin((t - 1.42) * 26) * Math.exp(-(t - 1.42) * 9) * 0.35;
  at(k, x, y - 14, { scaleX: splat, scaleY: 1 / splat }, () => {
    for (const color of [INK, WHITE]) {
      const extra = color === INK ? 1.5 : 0;
      oval(k, 0, 0, 14 + extra, 8 + extra, color);
      oval(k, -9, 3, 6 + extra, 5 + extra, color);
      oval(k, 9, -3, 7 + extra, 5 + extra, color);
    }
    oval(k, 1, -0.5, 5, 4.5, "#ffb703");
    oval(k, -0.5, -2, 1.6, 1.2, "#ffe08a");
  });
}

function drawFeathers(k, t, x, y) {
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4; // spreads them evenly in all directions
    const distance = 14 + (i % 4) * 11;
    const out = 1 - Math.exp(-t * 5);
    const swing = Math.sin(t * 5 + i) * 5;
    oval(k, x + Math.cos(angle) * distance * out + swing, y - 14 + Math.sin(angle) * distance * out + t * 20, 5, 2, WHITE, {
      outline: 0.9, angle: angle * 57 + swing * 8, opacity: 1 - between(t, 1.2, 1.8),
    });
  }
}

function drawHoleScene(k, t, pose, { x, y }) {
  drawDust(k, t - 0.95, x, y, "#cfc4b8");
  drawLooseWheel(k, t, x, y);
  word(k, "Wuuu...", x, y - 40, 14, WHITE, t, 0.15, 0.85);
  word(k, "GUBRAK!", x, y - 46, 18, "#ff8066", t, 0.95, 9);
}

function drawMudScene(k, t, pose, { x, y }, config) {
  drawDust(k, t - 0.65, x, y, "#b07a45");
  drawLooseWheel(k, t, x, y);
  // Drops of mud fly at you, stick to the screen and slowly slide down.
  const splash = between(t, 0.65, 0.85);
  if (splash > 0) {
    [[38, 0.32, 13], [140, 0.4, 16], [92, 0.24, 9], [24, 0.6, 10], [160, 0.66, 12]].forEach(([dropX, share, size]) => {
      const slide = Math.max(0, t - 0.85) * size * 0.9;
      const dropY = config.screenHeight * share;
      const nowX = mix(x, dropX, splash), nowY = mix(y, dropY, splash) + slide;
      line(k, nowX, nowY - slide, nowX, nowY, size * 0.9, "#8c5a3f");
      oval(k, nowX, nowY, size * splash, size * splash * 1.1, "#8c5a3f");
      oval(k, nowX - size * 0.3, nowY - size * 0.3, size * 0.25 * splash, size * 0.2 * splash, "#c79a6b");
    });
  }
  word(k, "BYUR!", x, y - 46, 20, "#e0b27c", t, 0.65, 9);
}

// One wheel jumps out of the hole and rolls to a stop. It says: the rest is still down there.
function drawLooseWheel(k, t, x, y) {
  const jump = between(t, 1.15, 1.5);
  if (jump === 0) return;
  const direction = x < 90 ? 1 : -1; // towards the middle of the road
  const smallBounce = t > 1.5 ? Math.abs(Math.sin((t - 1.5) * 20)) * Math.exp(-(t - 1.5) * 8) * 9 : 0;
  at(k, x + direction * 34 * jump, y + 2 - hill(jump) * 38 - smallBounce, { angle: t * 500 * Math.exp(-Math.max(0, t - 1.5) * 4) }, () => {
    oval(k, 0, 0, 8, 8, INK);
    oval(k, 0, 0, 4, 4, "#cfd8dc");
    line(k, -4, 0, 4, 0, 1.4, INK);
    line(k, 0, -4, 0, 4, 1.4, INK);
  });
}

function drawDust(k, t, x, y, color) {
  if (t < 0 || t > 0.9) return;
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const distance = 10 + (1 - Math.exp(-t * 6)) * (18 + (i % 3) * 7);
    oval(k, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * 0.7 - t * 14, 5 + t * 9, 5 + t * 9, color, { opacity: 0.85 * (1 - t / 0.9) });
  }
}

// The boards fly away, and the cone lands on the van like a party hat.
function drawRoadworksScene(k, t, pose, { x, y }) {
  const fly = 1 - Math.exp(-t * 3);
  [[-1, -30, 40], [1, -10, -60], [-1, 22, 90]].forEach(([side, endY, turn], i) => {
    const boardY = y + endY * fly - hill(between(t, 0, 0.7)) * 26;
    at(k, x + side * (6 + 38 * fly), boardY, { angle: turn * fly * 3 }, () => {
      box(k, 0, 0, 24, 7, WHITE);
      for (const stripe of [-7, 1, 9 - i]) shape(k, [[stripe, -3.5], [stripe + 4, -3.5], [stripe + 1, 3.5], [stripe - 3, 3.5]], "#e63946");
    });
  });

  const fall = between(t, 0.05, 0.85);
  const wobble = t > 0.85 ? Math.sin((t - 0.85) * 18) * Math.exp(-(t - 0.85) * 3) * 16 : 0;
  at(k, mix(x, pose.x, fall), mix(y, pose.y - 24, fall) - hill(fall) * 95, { angle: fall < 1 ? fall * 720 : wobble, scaleX: 1.25 }, () => {
    box(k, 0, 9, 20, 4, "#ff6b1a");
    shape(k, [[-3.6, -13], [3.6, -13], [9, 8], [-9, 8]], INK);
    shape(k, [[-2.2, -11.5], [2.2, -11.5], [7.2, 7], [-7.2, 7]], "#ff6b1a");
    shape(k, [[-3.6, -6], [3.6, -6], [5, -0.5], [-5, -0.5]], WHITE);
  });
  word(k, "PRANG!", x, y - 58, 18, "#ff8066", t, 0, 0.6);
  word(k, "Tok!", x, y - 60, 17, "#ffd166", t, 0.85, 9, 6);
}

// The van is gone. The cloud chews on it and burps.
function drawCloudScene(k, t, pose, { y }, config) {
  const middle = config.screenWidth / 2;
  const mouthY = y + 14 + 27 - 38; // where the cloud's mouth is after it jumped
  if (t > 0.5 && t < 1.28) {
    const chew = Math.abs(Math.sin((t - 0.5) * Math.PI / 0.2));
    oval(k, middle, mouthY, 22, 14, "#a9cf3f"); // hides the open mouth
    for (const side of [-1, 1]) oval(k, middle + side * 20, mouthY, 9 + chew * 5, 8 + chew * 4, "#bfe052");
    for (let i = -2; i < 2; i++) line(k, middle + i * 5, mouthY + (i % 2 ? 2 : -2) * chew, middle + (i + 1) * 5, mouthY + (i % 2 ? -2 : 2) * chew, 2.6, INK);
    word(k, "Nyam nyam", middle, mouthY - 58, 16, "#d3ee7a", t, 0.55, 1.25);
  }
  if (t < 1.3) return;

  // Burp: green gas, and a wheel that the cloud did not like.
  const burp = between(t, 1.3, 1.9);
  for (let i = 0; i < 6; i++) {
    const side = (i - 2.5) * 9;
    oval(k, middle + side * (0.5 + burp), mouthY - 14 - burp * (30 + (i % 3) * 9), 5 + burp * 8, 5 + burp * 8, "#d3ee7a", { opacity: 0.8 * (1 - burp * 0.8) });
  }
  oval(k, middle + 50 * burp, mouthY - 10 - hill(burp) * 48, 7, 7, INK);
  oval(k, middle + 50 * burp, mouthY - 10 - hill(burp) * 48, 3.5, 3.5, "#cfd8dc");
  word(k, "EEEURP!", middle, mouthY - 64, 20, "#b7e34b", t, 1.3, 9);
}

// Four strong flies hold the van and carry it to the sky.
function drawFliesScene(k, t, pose, { x, y }) {
  const vanY = pose.y - pose.lift;
  const arrive = between(t, 0, 0.3);
  for (const [sideX, sideY] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const flyX = pose.x + sideX * mix(70, 23, arrive) + Math.sin(t * 13 + sideY) * 2;
    const flyY = vanY - 14 + sideY * 15 + Math.cos(t * 15 + sideX) * 2;
    if (arrive === 1) line(k, flyX, flyY, pose.x + sideX * 11, vanY + sideY * 13, 1.6, INK);
    drawStrongFly(k, t, flyX, flyY);
  }
  word(k, "Ngiiing!", x, y - 56, 16, "#dff3ff", t, 0.05, 0.75);
  word(k, "Dadah!", x, y - 20, 17, "#b9a7e8", t, 1.3, 9, 5);
}

function drawStrongFly(k, t, x, y) {
  const flap = 3 + Math.abs(Math.sin(t * 60)) * 5;
  for (const side of [-1, 1]) oval(k, x + side * 7, y - 3, 7, flap, "#dff3ff", { outline: 0.9, angle: side * -25, opacity: 0.9 });
  oval(k, x, y + 3, 5.5, 7, "#2f3150", { outline: 1 });
  for (const side of [-1, 1]) {
    oval(k, x + side * 3.4, y - 4, 3.4, 3.4, "#e63946", { outline: 0.8 });
    oval(k, x + side * 3.4, y - 5, 1.1, 1.1, WHITE);
  }
}
