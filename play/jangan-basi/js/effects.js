// Short animations that react to events, such as dust when the car hops.
//
// An effect only remembers what happened, where, and its age. Every particle's place is
// worked out from its number and that age, so nothing jitters and there is little to update.
import { rowToY } from "./road.js";
import { drawBox, drawOval } from "./car.js";

const COLOR = {
  ink: "#22223b", white: "#ffffff", dust: "#d8cfc4", water: "#cfe8ff", gold: "#ffd166", orange: "#f77f00",
  red: "#e63946", green: "#2d9d4b", blue: "#4cc9f0", goo: "#7fa82a", gooLight: "#c4e556",
  haze: "#6d618a", metal: "#cfd8dc", metalDark: "#8c9aa5", sad: "#c3c5da",
};
const CONFETTI = ["gold", "red", "green", "blue", "white"];

const MAX_EFFECTS = 8; // fast tapping cannot make more than this, so cheap phones stay smooth

// How many seconds each effect lives.
const LIFE = {
  "hop": 0.32, "school-reached": 0.85, "school-missed": 0.6, "crash": 0.7, "caught": 0.9,
  "pickup-start": 1.2, "day-start": 1.2,
};

// Particles go sideways and down more than up. The next rows must stay easy to see.
const HIGHEST = 24;

// Which drawing belongs to each event and layer. "ground" is under the car, "air" is over it.
const DRAWINGS = {
  ground: { "hop": drawHop, "school-reached": drawRing, "crash": drawDebris },
  air: {
    "school-reached": drawSchoolReached, "school-missed": drawSadPuffs, "crash": drawImpact,
    "caught": drawSplat, "pickup-start": drawConfetti, "day-start": drawConfetti,
  },
};

// Making a Color for every particle would be slow, so each one is made once and kept.
const paints = {};
function paint(k, name) {
  return (paints[name] ??= k.Color.fromHex(COLOR[name]));
}

// ---------- Called by main.js ----------

export function startEffect(effects, event, { side, roadRow }) {
  if (!LIFE[event]) return;
  if (effects.length >= MAX_EFFECTS) effects.shift(); // the oldest one is almost invisible anyway
  effects.push({ event, side, roadRow, age: 0 });
}

export function updateEffects(effects, seconds) {
  // Going backwards, so that removing one does not make us skip the next.
  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i].age += seconds;
    if (effects[i].age >= LIFE[effects[i].event]) effects.splice(i, 1);
  }
}

export function drawEffects(k, state, config, view, layer) {
  for (const effect of view.effects) {
    const draw = DRAWINGS[layer][effect.event];
    if (!draw) continue;
    const x = config.laneX[effect.side];
    const y = rowToY(effect.roadRow, state.rowsBefore + view.cameraRow, config);
    const life = effect.age / LIFE[effect.event]; // 0 = just started, 1 = finished
    draw(k, { x, y, life, effect, state, config, view });
  }
}

// ---------- Hop ----------

function drawHop(k, { x, y, life, view }) {
  const isWet = view.weather === "rain" || view.weather === "storm";
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const speed = 1 + (i >> 1) * 0.5;
    const position = k.vec2(x + side * (12 + easeOut(life) * 11 * speed), y + 17 - (i >> 1) * 4 - arc(life) * (isWet ? 7 : 2));
    drawOval(k, {
      pos: position, radius: isWet ? 2.6 * (1 - life * 0.5) : 2.5 + life * 3.5,
      color: paint(k, isWet ? "water" : "dust"), opacity: (1 - life) * 0.8,
    });
  }
}

// ---------- Schools ----------

function drawRing(k, { x, y, life }) {
  const size = 1 + easeOut(life) * 0.45;
  k.drawRect({
    pos: k.vec2(x, y), width: 46 * size, height: 36 * size, radius: 8, anchor: "center", fill: false,
    outline: { width: 4 * (1 - life), color: paint(k, "white") }, opacity: 1 - life,
  });
}

function drawSchoolReached(k, { x, y, life, effect, state, config }) {
  const schoolX = effect.side === "left" ? 16 : config.screenWidth - 16;
  drawStarBurst(k, x, y, life);

  // When delivering, food flies to the school. When picking up, trays fly to the car.
  const isPickup = effectIsFromPickup(state, effect);
  for (let i = 0; i < 4; i++) {
    const flight = (life - i * 0.11) / 0.5; // they leave one after another
    if (flight <= 0 || flight >= 1) continue;
    const share = isPickup ? 1 - flight : flight;
    const position = k.vec2(x + (schoolX - x) * share, y + 4 - arc(flight) * 26);
    drawParcel(k, position, isPickup, flight * 300 * (i % 2 === 0 ? 1 : -1));
  }

  // The school shines when the first parcel lands.
  const shine = (life - 0.45) / 0.55;
  if (!isPickup && shine > 0) drawStar(k, schoolX, y - 4, 9 * arc(shine), shine * 90, "gold");
}

// The last school of a phase starts the next phase at once. Its row then belongs to the
// old road, so there we need the opposite of the phase we are in now.
function effectIsFromPickup(state, effect) {
  const isFromOldRoad = effect.roadRow <= state.rowsBefore;
  return (state.phase === "pickup") !== isFromOldRoad;
}

function drawParcel(k, position, isTray, angle) {
  k.pushTransform();
  k.pushTranslate(position);
  k.pushRotate(isTray ? angle * 0.1 : angle * 0.2);
  drawBox(k, {
    pos: k.vec2(0, 0), width: isTray ? 17 : 13, height: 11, radius: 2.5,
    color: paint(k, isTray ? "metal" : "gold"), outline: { width: 1.5, color: paint(k, "ink") },
  });
  k.drawRect({ pos: k.vec2(0, 0), width: isTray ? 12 : 3, height: isTray ? 2 : 10, anchor: "center", color: paint(k, isTray ? "metalDark" : "red") });
  k.popTransform();
}

function drawStarBurst(k, x, y, life) {
  const count = 8;
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    const distance = 18 + easeOut(life) * (16 + (i % 3) * 5);
    const up = Math.max(-HIGHEST, Math.sin(angle) * distance);
    drawStar(k, x + Math.cos(angle) * distance, y + up + life * life * 14, 8.5 * (1 - life * life), life * 200 + i * 30, i % 2 ? "gold" : "white");
  }
}

function drawSadPuffs(k, { x, y, life }) {
  for (let i = 0; i < 3; i++) {
    drawOval(k, {
      pos: k.vec2(x + (i - 1) * (9 + life * 9), y + 16 + life * 8), radius: 6 - (i % 2) + life * 4,
      color: paint(k, "sad"), opacity: 0.9 * (1 - life),
    });
  }
  for (const side of [-1, 1]) { // two tears
    drawOval(k, { pos: k.vec2(x + side * (15 + life * 5), y - 9 + life * life * 30), radius: 3.6, color: paint(k, "blue"), opacity: Math.min(1, (1 - life) * 2) });
  }
}

// ---------- Losing ----------

function drawDebris(k, { x, y, life }) {
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4; // this angle spreads any number of pieces evenly
    const distance = 10 + easeOut(life) * (20 + (i % 3) * 7);
    k.drawRect({
      pos: k.vec2(x + Math.cos(angle) * distance, y + Math.max(-HIGHEST, Math.sin(angle) * distance)),
      width: 5 - (i % 3), height: 3.5, anchor: "center", angle: angle * 57 + life * 400,
      color: paint(k, i % 3 === 0 ? "metalDark" : i % 3 === 1 ? "white" : "gold"), opacity: Math.min(1, (1 - life) * 3),
    });
  }
}

function drawImpact(k, { x, y, life }) {
  // A big comic-book flash first, then small stars that fly away.
  if (life < 0.35) {
    const size = 14 + easeOut(life / 0.35) * 14;
    drawStar(k, x + 5, y - 9, size, 10, "red");
    drawStar(k, x + 5, y - 9, size * 0.75, 28, "gold");
    drawStar(k, x + 5, y - 9, size * 0.4, 10, "white");
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.05 + 0.3;
    const distance = 14 + easeOut(life) * 28;
    const up = Math.max(-HIGHEST, Math.sin(angle) * distance);
    drawStar(k, x + Math.cos(angle) * distance, y + up, 7 * (1 - life), life * 260, i % 2 ? "orange" : "gold");
  }
}

function drawSplat(k, { x, y, life, state }) {
  const isCloud = state.phase === "deliver"; // the flies leave dark puffs, not green ones
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4;
    const distance = 8 + easeOut(life) * (18 + (i % 4) * 6);
    const up = Math.max(-HIGHEST, Math.sin(angle) * distance) - arc(life) * 6;
    drawOval(k, {
      pos: k.vec2(x + Math.cos(angle) * distance * 1.2, y + up + life * life * 16), radius: (4 + (i % 3) * 2) * (1 - life * 0.7),
      color: paint(k, isCloud ? (i % 2 ? "goo" : "gooLight") : "haze"), opacity: Math.min(1, (1 - life) * 2),
    });
  }
}

// ---------- A new phase or day ----------

// Confetti jumps up from both sides of the road, so the lanes stay clear.
function drawConfetti(k, { y, life, config }) {
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const edge = side === 1 ? 4 : config.screenWidth - 4;
    const height = arc(Math.min(1, life * 1.15)) * (50 + ((i * 13) % 60));
    k.drawRect({
      pos: k.vec2(edge + side * easeOut(life) * ((i * 7) % 26), y + 30 - height + life * 26),
      // Changing the width looks like paper that turns in the air.
      width: 1.5 + Math.abs(Math.sin(life * 14 + i)) * 4, height: 6, anchor: "center", angle: i * 40 + life * 300 * side,
      color: paint(k, CONFETTI[i % CONFETTI.length]), opacity: Math.min(1, (1 - life) * 3),
    });
  }
}

// ---------- Small helpers ----------

// Fast at first, then slow.
function easeOut(share) {
  return 1 - (1 - share) ** 3;
}

// Up and down again: 0 at both ends and 1 in the middle.
function arc(share) {
  return Math.sin(share * Math.PI);
}

// The points of a star with size 1. The first point is the middle, because KAPLAY fills a
// polygon with triangles that all start at the first point.
let starPoints = null;
function makeStarPoints(k) {
  const points = [k.vec2(0, 0)];
  for (let i = 0; i <= 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? 1 : 0.48;
    points.push(k.vec2(Math.cos(angle) * radius, Math.sin(angle) * radius));
  }
  return points;
}

function drawStar(k, x, y, size, angle, color) {
  starPoints ??= makeStarPoints(k);
  k.pushTransform();
  k.pushTranslate(x, y);
  k.pushRotate(angle);
  k.pushScale(size, size);
  k.drawPolygon({ pts: starPoints, color: paint(k, color) });
  k.popTransform();
}
