// Draws the danger behind the car: the basi cloud while delivering, flies while picking up.
import { drawOval } from "./car.js";
import { cloudLunge } from "./lose-scene.js";

const COLOR = {
  ink: "#22223b", white: "#ffffff", red: "#e63946", tongue: "#ff7b89", cheek: "#e8a33d",
  gooBack: "#4f6f1c", gooMiddle: "#7fa82a", gooFront: "#a9cf3f", gooLight: "#d3ee7a",
  hazeBack: "#4d4466", hazeFront: "#6d618a", hazeDeep: "#5d5278", gooDeep: "#93b933", flyBody: "#2f3150", flyBand: "#6fd08c", wing: "#dff3ff",
};

const PUFFS = 7; // puffs across the screen in each layer
const PUFF_RADIUS = 17;
const BUBBLES = 6;
const FLIES = 13;

// Making a Color for every shape would be slow, so each one is made once and kept.
const paints = {};
function paint(k, name) {
  return (paints[name] ??= k.Color.fromHex(COLOR[name]));
}

// `view.gap` is a smoothed copy of state.gap, so the chaser glides instead of jumping.
export function drawChaser(k, state, config, view) {
  // At the biggest gap the chaser would be below the screen, where you could not see it.
  // So we squeeze the distance: biggest gap = just visible, zero = touching the car.
  const carY = config.screenHeight * config.carScreenShare;
  const farthestY = config.screenHeight - 16;
  const nearestY = carY + 14;
  const share = Math.max(0, view.gap / config.chaser.maxGap);
  const y = nearestY + (farthestY - nearestY) * share - cloudLunge(view);

  // 0 = far away and calm, 1 = almost touching the car.
  const excitement = Math.min(1, Math.max(0, 1 - share));
  const lookX = config.laneX[state.side];

  if (state.phase === "deliver") drawCloud(k, config, y, excitement, lookX);
  else drawSwarm(k, config, y, excitement, lookX);
}

// A row of round puffs with a filled area below. Several rows on top of each other look soft and deep.
// `y` is where the middle of the puffs is.
function drawPuffRow(k, config, y, color, shift, speed) {
  if (y - PUFF_RADIUS * 1.5 > config.screenHeight) return; // below the screen: nothing to see
  const spacing = config.screenWidth / (PUFFS - 1);
  k.drawRect({ pos: k.vec2(0, y), width: config.screenWidth, height: Math.max(1, config.screenHeight - y + 10), color });
  for (let i = 0; i < PUFFS; i++) {
    const wobble = Math.sin(k.time() * speed + i * 1.7 + shift) * 2.5;
    const size = PUFF_RADIUS + ((i * 5 + shift) % 3) - 1; // different sizes look less like a machine
    drawOval(k, { pos: k.vec2((i + (shift % 2) * 0.5) * spacing, y + wobble), radius: size, color });
  }
}

// ---------- The basi cloud ----------

function drawCloud(k, config, y, excitement, lookX) {
  const speed = 2.5 + excitement; // it boils a little faster when it is close
  drawPuffRow(k, config, y + 8, paint(k, "gooBack"), 0, speed);
  drawPuffRow(k, config, y + 13, paint(k, "gooMiddle"), 1, speed);
  drawPuffRow(k, config, y + 20, paint(k, "gooFront"), 2, speed);
  drawPuffRow(k, config, y + 66, paint(k, "gooDeep"), 3, speed);
  drawBubbles(k, config, y);
  drawCloudFace(k, config.screenWidth / 2, y + 11, excitement, lookX);
}

// Each bubble rises, grows, and then starts again at the bottom.
function drawBubbles(k, config, y) {
  for (let i = 0; i < BUBBLES; i++) {
    const life = (k.time() * (0.35 + (i % 3) * 0.1) + i * 0.37) % 1;
    const side = i % 2 === 0 ? 0 : config.screenWidth - 52; // the middle is kept free for the face
    const x = side + 8 + ((i * 17) % 40);
    const position = k.vec2(x + Math.sin(life * 9 + i) * 2, y + 52 - life * 46);
    const radius = 1.5 + life * 4;
    drawOval(k, { pos: position, radius, color: paint(k, "gooLight"), opacity: 0.85 * Math.min(1, (1 - life) * 5) });
    drawOval(k, { pos: position.add(-radius * 0.3, -radius * 0.3), radius: radius * 0.3, color: paint(k, "white") });
  }
}

// Far away it is sleepy. When it gets close, the eyes open and the mouth gets hungry.
function drawCloudFace(k, x, y, excitement, lookX) {
  const ink = paint(k, "ink");
  const jump = Math.sin(k.time() * 14) * excitement * 1.6; // it shakes with joy
  const eyeY = y - 3 + jump;
  const eyeSize = 6.5 + excitement * 2.5;
  const look = Math.sign(lookX - x) * 2;

  for (const side of [-1, 1]) {
    const eyeX = x + side * 13;
    drawOval(k, { pos: k.vec2(eyeX, eyeY), radius: eyeSize, color: paint(k, "white"), outline: { width: 1.5, color: ink } });
    drawOval(k, { pos: k.vec2(eyeX + look, eyeY - 1.5), radius: 2.6 + excitement * 0.8, color: ink });
    drawOval(k, { pos: k.vec2(eyeX + look - 1, eyeY - 2.7), radius: 1, color: paint(k, "white") });
    // The brows are flat when calm and turn into a cheeky "V" when close.
    k.drawLine({
      p1: k.vec2(eyeX - side * 7, eyeY - eyeSize + excitement * 3), p2: k.vec2(eyeX + side * 7, eyeY - eyeSize - excitement * 2),
      width: 2.8, color: paint(k, "gooBack"),
    });
    drawOval(k, { pos: k.vec2(x + side * 25, y + 9), radiusX: 4, radiusY: 2.4, color: paint(k, "cheek"), opacity: 0.7 });
  }

  const mouthY = y + 12 + jump + excitement * 4;
  const mouthWidth = 6 + excitement * 7;
  const mouthHeight = 2.5 + excitement * 7;
  drawOval(k, { pos: k.vec2(x, mouthY), radiusX: mouthWidth, radiusY: mouthHeight, color: ink });
  if (excitement < 0.3) return; // the mouth is still too small to see inside
  drawOval(k, { pos: k.vec2(x, mouthY + mouthHeight * 0.5), radiusX: mouthWidth * 0.6, radiusY: mouthHeight * 0.4, color: paint(k, "tongue") });
  for (const side of [-1, 1]) {
    k.drawRect({ pos: k.vec2(x + side * 3, mouthY - mouthHeight * 0.55), width: 4.5, height: mouthHeight * 0.4, anchor: "center", color: paint(k, "white") });
  }
}

// ---------- The flies ----------

function drawSwarm(k, config, y, excitement, lookX) {
  drawPuffRow(k, config, y + 8, paint(k, "hazeBack"), 0, 2);
  drawPuffRow(k, config, y + 17, paint(k, "hazeFront"), 1, 2);
  drawPuffRow(k, config, y + 66, paint(k, "hazeDeep"), 2, 2);
  for (let i = 0; i < FLIES; i++) drawFly(k, config, y, i);
  drawLeader(k, config.screenWidth / 2, y + 13, excitement, lookX);
}

function drawFly(k, config, y, i) {
  const time = k.time();
  // Different speeds for each fly, so the group does not move like one object.
  // Even spacing first, then the movement. Every third fly is in the same line.
  const x = ((i + 0.5) / FLIES) * config.screenWidth + Math.sin(time * (4 + (i % 4)) + i) * 7;
  const flyY = y + 7 + (i % 3) * 21 + Math.cos(time * (5 + (i % 3)) + i * 2) * 5;
  const flap = 2 + Math.abs(Math.sin(time * 40 + i)) * 2.5;
  for (const side of [-1, 1]) {
    drawOval(k, { pos: k.vec2(x + side * 4.5, flyY), radiusX: 4.5, radiusY: flap, angle: side * 25, color: paint(k, "wing"), opacity: 0.85 });
  }
  drawOval(k, { pos: k.vec2(x, flyY), radiusX: 3.6, radiusY: 5, color: paint(k, "ink") });
  drawOval(k, { pos: k.vec2(x, flyY - 4.2), radiusX: 3.6, radiusY: 2.2, color: paint(k, "red") });
}

// One big fly in the middle, so the swarm has a face like the cloud has.
function drawLeader(k, middleX, y, excitement, lookX) {
  const time = k.time();
  const ink = paint(k, "ink");
  const outline = { width: 1.5, color: ink };
  const x = middleX + Math.sin(time * 3) * 7;
  const flyY = y + Math.cos(time * 5) * 2;
  const flap = 6 + Math.abs(Math.sin(time * 32)) * 4;
  const look = Math.sign(lookX - middleX) * 1.6;

  for (const side of [-1, 1]) {
    drawOval(k, { pos: k.vec2(x + side * 16, flyY + 4), radiusX: 12, radiusY: flap, angle: side * 20, color: paint(k, "wing"), opacity: 0.9, outline });
  }
  drawOval(k, { pos: k.vec2(x, flyY + 13), radiusX: 9, radiusY: 12, color: paint(k, "flyBody"), outline });
  k.drawRect({ pos: k.vec2(x, flyY + 17), width: 15, height: 3, anchor: "center", color: paint(k, "flyBand") });
  drawOval(k, { pos: k.vec2(x, flyY + 2), radius: 9.5, color: paint(k, "flyBody"), outline });
  const eyeSize = 5.5 + excitement * 1.5;
  for (const side of [-1, 1]) {
    drawOval(k, { pos: k.vec2(x + side * 6.5, flyY - 1), radius: eyeSize, color: paint(k, "red"), outline });
    drawOval(k, { pos: k.vec2(x + side * 6.5 + look, flyY - 2), radius: 2.2, color: paint(k, "white") });
  }
  drawOval(k, { pos: k.vec2(x, flyY + 7), radiusX: 3 + excitement * 2, radiusY: 1.2 + excitement * 2.4, color: paint(k, "tongue"), outline: { width: 1, color: ink } });
}
