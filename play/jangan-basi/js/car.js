// Draws the delivery van, seen from above. Its front points up the screen.
import { rowToY } from "./road.js";
import { moveVan } from "./lose-scene.js";

const COLOR = {
  ink: "#22223b", body: "#ffffff", shade: "#d5dcec", stripe: "#2d9d4b", glass: "#6ec6f5",
  lamp: "#ffe066", brake: "#e63946", box: "#ffb703", boxLight: "#ffd45c", plate: "#fff8e7",
  tray: "#cfd8dc", trayLight: "#f1f5f7", trayDark: "#8c9aa5", smoke: "#8d8fa3",
  goo: "#7fa82a", gooLight: "#b9dc4b",
};

const LIFT = 6; // how high the van jumps in the middle of a hop
const STRETCH = 0.16; // how much longer the van gets in the air
const LEAN = 16; // degrees it turns into a lane change
const SQUASH = 0.22; // how flat it gets when it lands
const CRASH_ANGLE = 22;
const TRAYS = { min: 2, max: 4, step: 2.6 }; // the pickup stack grows during the phase

// Blobs of basi goo on a caught van: x, y, radius.
const GOO = [[-9, -14, 6], [6, -17, 5], [11, -5, 6], [-11, 1, 6], [2, 3, 8], [9, 12, 7], [-7, 14, 7]];

// Making a Color for every shape would be slow, so each one is made once and kept.
const paints = {};
function paint(k, name) {
  return (paints[name] ??= k.Color.fromHex(COLOR[name]));
}

// ---------- Cheap shapes, also used by chaser.js and effects.js ----------

// KAPLAY gives every circle 45 points, and its outlines are slow to make. On a cheap phone
// that costs a lot. So small ovals get fewer points, and an outline is a bigger shape behind.
export function drawOval(k, { pos, radius, radiusX = radius, radiusY = radius, angle, color, opacity, outline }) {
  const size = Math.max(radiusX, radiusY);
  if (size <= 0) return;
  const resolution = size < 3 ? 0.25 : size < 7 ? 0.4 : size < 12 ? 0.55 : 0.7; // 1 = all 45 points
  if (outline) {
    const extra = outline.width / 2;
    k.drawEllipse({ pos, radiusX: radiusX + extra, radiusY: radiusY + extra, angle, resolution, color: outline.color, opacity });
    radiusX -= extra;
    radiusY -= extra;
  }
  k.drawEllipse({ pos, radiusX, radiusY, angle, resolution, color, opacity });
}

// A box around its middle, with an outline made in the same way.
export function drawBox(k, { pos, width, height, radius, color, outline }) {
  const edge = outline.width;
  k.drawRect({ pos, width: width + edge, height: height + edge, radius: radius + edge / 2, anchor: "center", color: outline.color });
  k.drawRect({ pos, width: width - edge, height: height - edge, radius: Math.max(0, radius - edge / 2), anchor: "center", color });
}

// ---------- Drawing the van ----------

// `view.fromX` is where the van was before the last tap.
export function drawCar(k, state, config, view) {
  const pose = findPose(k, state, config, view);
  if (pose.scaleX <= 0.05) return; // deep in a hole, or eaten
  const crashed = state.lost === "crash";
  const caught = state.lost === "caught";
  const lightsOn = !crashed && (view.weather === "fog" || view.weather === "storm");

  k.pushTransform();
  k.pushTranslate(pose.x, pose.y);

  // The shadow stays on the road while the van jumps. The space between them shows the height.
  k.drawRect({
    pos: k.vec2(3, 4 + pose.lift * 0.6), width: 31, height: 40, radius: 8, anchor: "center",
    angle: pose.angle, color: paint(k, "ink"), opacity: 0.32,
  });

  k.pushTranslate(0, -pose.lift);
  k.pushRotate(pose.angle);
  k.pushScale(pose.scaleX, pose.scaleY);
  if (lightsOn) drawBeams(k);
  drawWheels(k, crashed);
  drawBody(k, lightsOn);
  if (state.phase === "pickup") drawTrays(k, state, pose.angle);
  else drawFoodBox(k, crashed);
  if (crashed) drawDents(k);
  if (caught && state.phase === "deliver") drawGoo(k);
  drawEyes(k, state, view);
  k.popTransform();

  const isInHole = view.loseReason === "hole" || view.loseReason === "mud";
  if (crashed && !isInHole) drawDizzy(k, pose, view.secondsSinceLoss);
}

// ---------- Movement ----------

// Where the van is and how it is bent. This only changes the look, never the rules.
export function findPose(k, state, config, view) {
  // 0 = the hop just started, 1 = the van has arrived.
  const progress = Math.min(view.secondsSinceTap / config.hopSeconds, 1);
  const targetX = config.laneX[state.side];
  const inAir = Math.sin(progress * Math.PI); // 0 on the ground, 1 at the top

  // After landing the van wobbles like jelly, less and less.
  const sinceLanding = Math.max(0, view.secondsSinceTap - config.hopSeconds);
  const wobble = Math.sin(sinceLanding * 28) * Math.exp(-sinceLanding * 11) * SQUASH;
  // The engine shakes the van a little, so it never looks frozen.
  const engine = state.lost ? 0 : Math.sin(k.time() * 22) * 0.008;

  let angle = (1 - progress) * Math.sign(targetX - view.fromX) * LEAN;
  if (state.lost === "crash") {
    const time = view.secondsSinceLoss;
    angle = CRASH_ANGLE + Math.sin(time * 22) * Math.exp(-time * 5) * 18;
  }
  const pose = {
    x: view.fromX + (targetX - view.fromX) * progress,
    y: rowToY(state.rowIndex, view.cameraRow, config),
    lift: inAir * LIFT,
    angle,
    scaleX: 1 - inAir * STRETCH * 0.5 + wobble + engine,
    scaleY: 1 + inAir * STRETCH - wobble - engine,
  };
  if (view.loseReason) moveVan(pose, view.loseReason, view.secondsSinceLoss);
  return pose;
}

// ---------- The van ----------

// Three lengths of light on top of each other look like light that fades with distance.
// It is weak on purpose: potholes and chickens must stay easy to see through it.
function drawBeams(k) {
  for (const [length, spread] of [[66, 30], [48, 24], [28, 18]]) {
    const end = -18 - length;
    k.drawPolygon({
      pts: [
        k.vec2(-10, -18), k.vec2(10, -18), k.vec2(spread, end),
        k.vec2(spread * 0.5, end - 5), k.vec2(-spread * 0.5, end - 5), k.vec2(-spread, end),
      ],
      color: paint(k, "lamp"), opacity: 0.12,
    });
  }
}

function drawWheels(k, crashed) {
  for (const x of [-13, 13]) {
    for (const y of [-10, 11]) {
      const isLoose = crashed && x > 0 && y < 0; // one wheel comes off in a crash
      k.drawRect({
        pos: k.vec2(x + (isLoose ? 7 : 0), y - (isLoose ? 3 : 0)), width: 6, height: 10, radius: 2.5,
        anchor: "center", angle: isLoose ? 40 : 0, color: paint(k, "ink"),
      });
    }
  }
}

function drawBody(k, lightsOn) {
  const outline = { width: 1.8, color: paint(k, "ink") };
  for (const x of [-15, 15]) { // mirrors, which look like small ears
    drawOval(k, { pos: k.vec2(x, -9), radiusX: 3, radiusY: 2.2, color: paint(k, "stripe"), outline });
  }
  drawBox(k, { pos: k.vec2(0, 0), width: 27, height: 39, radius: 8, color: paint(k, "body"), outline });
  k.drawRect({ pos: k.vec2(0, 16), width: 21, height: 4, anchor: "center", color: paint(k, "shade") });
  for (const x of [-11.6, 11.6]) {
    k.drawRect({ pos: k.vec2(x, 4), width: 2.2, height: 21, anchor: "center", color: paint(k, "stripe") });
  }
  for (const x of [-8, 8]) {
    if (lightsOn) drawOval(k, { pos: k.vec2(x, -18), radius: 6, color: paint(k, "lamp"), opacity: 0.45 });
    drawOval(k, { pos: k.vec2(x, -17.3), radiusX: 3, radiusY: 1.8, color: paint(k, "lamp") });
    k.drawRect({ pos: k.vec2(x, 18), width: 5, height: 2.4, anchor: "center", color: paint(k, "brake") });
  }
  // The windscreen is the van's face, so it is big.
  drawBox(k, { pos: k.vec2(0, -9.5), width: 21, height: 10, radius: 4, color: paint(k, "glass"), outline });
}

// The logo is a bowl of rice with a leaf.
function drawFoodBox(k, crashed) {
  const outline = { width: 1.6, color: paint(k, "ink") };
  k.pushTransform();
  k.pushTranslate(crashed ? 3 : 0, 6);
  k.pushRotate(crashed ? -16 : 0);
  drawBox(k, { pos: k.vec2(0, 0), width: 19, height: 17, radius: 3, color: paint(k, "box"), outline });
  k.drawRect({ pos: k.vec2(0, -6.2), width: 15, height: 2, anchor: "center", color: paint(k, "boxLight") });
  drawOval(k, { pos: k.vec2(0, 0.6), radius: 6, color: paint(k, "plate") });
  drawOval(k, { pos: k.vec2(2.2, -2.6), radiusX: 2.8, radiusY: 1.4, angle: -35, color: paint(k, "stripe") });
  drawOval(k, { pos: k.vec2(0, 1.2), radius: 3.3, color: paint(k, "body"), outline: { width: 0.7, color: paint(k, "trayDark") } });
  k.drawRect({ pos: k.vec2(-4.5, 1.2), width: 9, height: 3.6, color: paint(k, "brake") });
  k.popTransform();
}

// Dirty ompreng on the roof. Each tray is a little higher, and the stack swings in turns.
function drawTrays(k, state, angle) {
  const outline = { width: 1.4, color: paint(k, "ink") };
  const share = state.target > 0 ? state.phasePortions / state.target : 0;
  const count = TRAYS.min + Math.round(share * (TRAYS.max - TRAYS.min));
  let x = 0;
  let y = 9;
  for (let i = 0; i < count; i++) {
    x = (i % 2 === 0 ? -0.7 : 0.7) - angle * 0.06 * i;
    y = 9 - i * TRAYS.step;
    drawBox(k, { pos: k.vec2(x, y), width: 21, height: 15, radius: 3, color: paint(k, "tray"), outline });
  }
  // Only the top tray shows its sections, with some food left in them.
  k.drawRect({ pos: k.vec2(x, y - 5.6), width: 16, height: 1.4, anchor: "center", color: paint(k, "trayLight") });
  k.drawRect({ pos: k.vec2(x - 4.5, y - 1.8), width: 8, height: 4.6, anchor: "center", color: paint(k, "trayDark") });
  k.drawRect({ pos: k.vec2(x + 4.8, y - 1.8), width: 7, height: 4.6, anchor: "center", color: paint(k, "trayDark") });
  k.drawRect({ pos: k.vec2(x, y + 3.9), width: 17, height: 4, anchor: "center", color: paint(k, "trayDark") });
  drawOval(k, { pos: k.vec2(x + 5, y - 1.8), radius: 1.5, color: paint(k, "stripe") });
  drawOval(k, { pos: k.vec2(x - 3, y + 3.8), radius: 1.4, color: paint(k, "box") });
}

// ---------- The face ----------

function drawEyes(k, state, view) {
  const ink = paint(k, "ink");
  // Blinking quickly every few seconds makes the van feel alive.
  const isBlinking = !state.lost && k.time() % 2.6 < 0.12;
  for (const x of [-5, 5]) {
    if (state.lost === "crash") {
      k.drawLine({ p1: k.vec2(x - 2.8, -12.3), p2: k.vec2(x + 2.8, -6.7), width: 1.8, color: ink });
      k.drawLine({ p1: k.vec2(x + 2.8, -12.3), p2: k.vec2(x - 2.8, -6.7), width: 1.8, color: ink });
    } else if (isBlinking) {
      k.drawLine({ p1: k.vec2(x - 3, -9.5), p2: k.vec2(x + 3, -9.5), width: 1.6, color: ink });
    } else {
      // The eyes look up the road. When the chaser is close they open wide.
      const isScared = state.lost === "caught" || view.gap < 1.8;
      drawOval(k, { pos: k.vec2(x, -9.5), radius: isScared ? 4.2 : 3.6, color: paint(k, "body") });
      drawOval(k, { pos: k.vec2(x, isScared ? -9.5 : -10.6), radius: isScared ? 1.4 : 2, color: ink });
    }
  }
}

// ---------- After losing ----------

function drawDents(k) {
  const ink = paint(k, "ink");
  // A dark bite out of the front corner, then cracks in the paint.
  k.drawTriangle({ p1: k.vec2(3, -21), p2: k.vec2(15, -21), p3: k.vec2(11, -12), color: ink });
  k.drawTriangle({ p1: k.vec2(6, -20), p2: k.vec2(13, -18), p3: k.vec2(10, -14.5), color: paint(k, "trayDark") });
  k.drawLine({ p1: k.vec2(-13, 1), p2: k.vec2(-8, 4), width: 1.4, color: ink });
  k.drawLine({ p1: k.vec2(-8, 4), p2: k.vec2(-11, 8), width: 1.4, color: ink });
}

function drawGoo(k) {
  GOO.forEach(([x, y, radius], i) => {
    const pulse = Math.sin(k.time() * 4 + i * 2) * 0.5;
    drawOval(k, { pos: k.vec2(x, y), radius: radius + pulse, color: paint(k, "goo") });
  });
  GOO.forEach(([x, y, radius]) => {
    drawOval(k, { pos: k.vec2(x - 1, y - 1.5), radius: radius * 0.5, color: paint(k, "gooLight") });
  });
}

// Smoke from the engine, and dots that circle above the roof like in a cartoon.
function drawDizzy(k, pose, time) {
  for (let i = 0; i < 3; i++) {
    const life = (time * 0.9 + i / 3) % 1;
    drawOval(k, {
      pos: k.vec2(pose.x + 8 + i * 2 + life * 8, pose.y - 14 - life * 12), radius: 3 + life * 5,
      color: paint(k, "smoke"), opacity: 0.6 * (1 - life),
    });
  }
  for (let i = 0; i < 4; i++) {
    const turn = time * 5 + (i * Math.PI) / 2;
    drawOval(k, {
      pos: k.vec2(pose.x + Math.cos(turn) * 19, pose.y - 4 + Math.sin(turn) * 7), radius: 2.8,
      color: paint(k, "lamp"), outline: { width: 1, color: paint(k, "ink") },
    });
  }
}
