// Draws the road, the village beside it, the schools and the obstacles.
//
// How the drawing works:
//   - `paint` holds what every drawing function needs: KAPLAY, the colours of today, the shadow direction.
//   - A "shape" is a list of points made once, when the game loads. Drawing one shape is a single
//     draw call, even if it has 20 leaves. That keeps the game smooth on cheap phones.
//   - What stands beside the road depends only on the row's number, so it never flickers or changes.
import { themeFor } from "./theme.js";
import { showPicture } from "./picture.js";

// These colours are the same in every weather. Danger and schools must always look the same.
const COLOR = {
  ink: "#22223b", white: "#ffffff",
  stop: "#ffd166", stopEdge: "#f3a712", done: "#8bd17c", missed: "#a9abba",
  wall: "#fff3d6", red: "#e63946", roof: "#e4572e", roofDark: "#b93c1c", window: "#7cc6de", lamp: "#ffd98a", yard: "#dcc9a3",
  wood: "#8a5a34", woodLight: "#c99a5b", mud: "#a9835a", coconut: "#6b4226", mango: "#ffb52e", tarp: "#3a86c8",
  rim: "#d8cfc6", soil: "#8c5a3f", hole: "#14142a", muddyWater: "#b07a45",
  chickenShade: "#e3dcd3", beak: "#f77f00", cat: "#f4933a", catDark: "#b85a14", cone: "#ff6b1a",
  ompreng: "#dfe7ea", omprengLine: "#8f9bab",
};

const ROAD = { left: 33, right: 147, kerb: 4 }; // the grass outside is 29 wide on each side

// ---------- Shapes, made once ----------

const TURN = Math.PI * 2;

// Joins many small polygons into one shape, so all of them cost one draw call.
function join(polygons) {
  const pts = [];
  const indices = []; // which points make each triangle
  for (const polygon of polygons) {
    const first = pts.length;
    pts.push(...polygon);
    for (let i = 1; i < polygon.length - 1; i++) indices.push(first, first + i, first + i + 1);
  }
  return { pts, indices };
}

const box = (x, y, width, height) => [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];
const triangle = (x1, y1, x2, y2, x3, y3) => [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }];

// A thick line from one point to another.
function stroke(x1, y1, x2, y2, width) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const x = (-(y2 - y1) / length) * (width / 2);
  const y = ((x2 - x1) / length) * (width / 2);
  return [{ x: x1 + x, y: y1 + y }, { x: x2 + x, y: y2 + y }, { x: x2 - x, y: y2 - y }, { x: x1 - x, y: y1 - y }];
}

// A round shape whose edge goes in and out: a tree, a bush, a flower. About 1 unit big.
function blob(lumps, depth) {
  const pts = [{ x: 0, y: 0 }];
  const corners = lumps * 6;
  for (let i = 0; i <= corners; i++) {
    const angle = (i / corners) * TURN;
    const radius = 1 - depth + depth * Math.abs(Math.sin((angle * lumps) / 2));
    pts.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return { pts };
}

// Leaves around a middle point, seen from above. `width` is how wide each leaf is.
function leaves(count, width, turn = 0) {
  return join(Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TURN + turn;
    const at = (radius, bend) => ({ x: Math.cos(angle + bend) * radius, y: Math.sin(angle + bend) * radius });
    return [at(0, 0), at(0.4, -width), at(0.75, -width * 0.55), at(1, 0.1), at(0.72, width * 0.7), at(0.35, width)];
  }));
}

// One uneven ring for the holes, so they look broken and not like a neat button.
function brokenRing() {
  const sizes = [1, 0.93, 1, 0.94, 0.86, 0.97, 1, 0.9, 0.98, 1, 0.92, 0.84, 0.95, 1, 0.9, 0.99, 0.94, 0.87];
  const pts = sizes.map((size, i) => {
    const angle = (i / sizes.length) * TURN;
    return { x: Math.cos(angle) * size, y: Math.sin(angle) * size };
  });
  return { pts: [{ x: 0, y: 0 }, ...pts, pts[0]] };
}

// A small round spot. Eight corners are enough at this size.
const dot = (x, y, radiusX, radiusY = radiusX) => Array.from({ length: 8 }, (_, i) => (
  { x: x + Math.cos((i / 8) * TURN) * radiusX, y: y + Math.sin((i / 8) * TURN) * radiusY }
));

const blade = (x, y, height, lean) => triangle(x - 1.3, y, x + 1.3, y, x + lean, y - height);
const tuftAt = (x, y) => [blade(x - 2, y, 4.5, -2.5), blade(x, y, 6.5, 0), blade(x + 2, y, 4.5, 2.5)];

const FLOWER_SPOTS = [{ x: -6, y: -8 }, { x: 6, y: 1 }, { x: -3, y: 11 }];

const SHAPE = {
  crown: blob(8, 0.2),
  bush: blob(6, 0.25),
  flowers: join(FLOWER_SPOTS.flatMap(({ x, y }) => [0, 1, 2, 3, 4].map((petal) => {
    const angle = (petal / 5) * TURN + x;
    return dot(x + Math.cos(angle) * 2.6, y + Math.sin(angle) * 2.6, 2);
  }))),
  flowerMiddles: join(FLOWER_SPOTS.map(({ x, y }) => dot(x, y, 1.5))),
  mangoes: join([dot(7, 1, 2, 2.4), dot(-7, 3, 2, 2.4), dot(1, 6, 2, 2.4)]),
  coconuts: join([dot(-2.2, -3, 2.4), dot(2.4, -2.5, 2.4)]),
  stones: join([dot(-17, -9, 2.2, 1.7), dot(18, 9, 2.6, 2), dot(-21, 3, 1.5, 1.2)]),
  cheeks: join([dot(-10, 5, 2, 1.5), dot(10, 5, 2, 1.5)]),
  trayParts: join([box(-11, 0, 11, 5.5), box(2, 0, 9, 5.5), box(-11, -6, 6, 4.5), box(-3, -6, 6, 4.5), box(5, -6, 6, 4.5)]),
  puddle: blob(3, 0.22),
  palm: leaves(8, 0.24),
  palmTop: leaves(8, 0.13, 0.3),
  banana: leaves(6, 0.42),
  bananaTop: leaves(6, 0.1, 0.02),
  hole: brokenRing(),
  tufts: join([...tuftAt(-7, 3), ...tuftAt(5, -7), ...tuftAt(3, 13)]),
  rice: join([-13, -4, 5, 14].flatMap((y) => [-8, 0, 8].flatMap((x) => tuftAt(x, y + 2)))),
  fence: join([box(-1.5, -20, 1.5, 40), box(3, -20, 1.5, 40), ...[-17, -9, -1, 7, 15].map((y) => box(-3, y, 9, 3))]),
  specks: [
    join([box(-46, -12, 3, 1.5), box(-15, 8, 2, 2), box(22, -3, 3, 1.5), box(48, 14, 2, 1.5)]),
    join([box(-33, 13, 2, 2), box(-12, -14, 3, 1.5), box(41, -9, 2, 2), box(14, 11, 3, 1.5)]),
    join([box(-51, 3, 2, 2), box(-24, -5, 3, 1.5), box(30, 6, 2, 1.5), box(50, -16, 3, 1.5)]),
  ],
  kerbBlocks: join([box(ROAD.left - ROAD.kerb, -20, ROAD.kerb, 20), box(ROAD.right, -20, ROAD.kerb, 20)]),
  awning: join([box(-13, -12, 5, 17), box(-3, -12, 5, 17), box(7, -12, 5, 17)]),
  snacks: join([box(-9, 8, 4, 4), box(-2, 8, 4, 4), box(5, 8, 4, 4)]),
  cracks: join([
    stroke(12, -7, 22, -14, 2), stroke(17, -10, 18, -16, 1.5), stroke(-13, 7, -22, 13, 2),
    stroke(-14, -7, -21, -11, 1.5), stroke(14, 8, 21, 14, 1.5),
  ]),
  barrierLegs: join([box(-15, 0, 3, 13), box(12, 0, 3, 13)]),
  barrierStripes: join([-16, -5, 6].map((x) => [{ x: x + 4, y: -4.5 }, { x: x + 10, y: -4.5 }, { x: x + 6, y: 4.5 }, { x, y: 4.5 }])),
  cone: { pts: [{ x: -1.8, y: -14 }, { x: 1.8, y: -14 }, { x: 6, y: 5 }, { x: -6, y: 5 }] },
  coneBack: { pts: [{ x: -3, y: -15.5 }, { x: 3, y: -15.5 }, { x: 7.8, y: 5 }, { x: -7.8, y: 5 }] },
  coneBands: join([
    [{ x: -3.1, y: -8 }, { x: 3.1, y: -8 }, { x: 3.9, y: -4.5 }, { x: -3.9, y: -4.5 }],
    [{ x: -4.7, y: -1 }, { x: 4.7, y: -1 }, { x: 5.4, y: 2 }, { x: -5.4, y: 2 }],
  ]),
  comb: join([triangle(-4, 1, 0, 1, -4, -4), triangle(-2, 1, 3, 1, 0, -5), triangle(0, 1, 5, 1, 4, -4)]),
  chickenTail: join([triangle(-7, 2, -9, -5, -20, -9), triangle(-7, 4, -9, -2, -20, -2), triangle(-6, -2, -4, -7, -15, -14)]),
  chickenLegs: join([stroke(-3, 7, -3, 14, 2), stroke(-3, 14, 1, 14, 2), stroke(4, 7, 4, 14, 2), stroke(4, 14, 8, 14, 2)]),
  catEars: join([triangle(-6, -3, -1, -6, -6, -10), triangle(6, -3, 1, -6, 6, -10)]),
  catStripes: join([stroke(-3, -10, -2, -4, 2.2), stroke(3, -10, 3, -4, 2.2), stroke(9, -7, 7, -2, 2.2)]),
  catFace: join([
    stroke(-4, -1, -2.5, 0.3, 1.1), stroke(-2.5, 0.3, -1, -1, 1.1), stroke(1, -1, 2.5, 0.3, 1.1), stroke(2.5, 0.3, 4, -1, 1.1),
  ]),
  roof: { pts: [{ x: -11, y: -21 }, { x: 11, y: -21 }, { x: 16, y: -7 }, { x: -16, y: -7 }] },
  roofBack: { pts: [{ x: -12, y: -22.5 }, { x: 12, y: -22.5 }, { x: 17.8, y: -5.5 }, { x: -17.8, y: -5.5 }] },
  roofTiles: join([box(-12.2, -17.5, 24.4, 1.2), box(-13.7, -13, 27.4, 1.2), box(-15.2, -8.6, 30.4, 1.6)]),
  windows: join([box(-11.5, -2.5, 6, 6), box(5.5, -2.5, 6, 6)]),
  windowBars: join([box(-9, -2.5, 1, 6), box(8, -2.5, 1, 6), box(-11.5, 0, 6, 1), box(5.5, 0, 6, 1)]),
  happyFace: join([
    stroke(-11, 1.5, -8.5, -1.5, 1.7), stroke(-8.5, -1.5, -6, 1.5, 1.7), stroke(6, 1.5, 8.5, -1.5, 1.7), stroke(8.5, -1.5, 11, 1.5, 1.7),
    stroke(-4, 3, -2, 5.5, 1.7), stroke(-2, 5.5, 2, 5.5, 1.7), stroke(2, 5.5, 4, 3, 1.7),
  ]),
  gateBars: join([-14, -10.5, -7, 5.5, 9, 12.5].map((x) => box(x, 13, 1.7, 6)).concat([box(-15, 14.5, 10, 1.3), box(5, 14.5, 10, 1.3)])),
  gatePosts: join([box(-5.5, 11, 2.5, 9), box(3, 11, 2.5, 9)]),
  tick: join([stroke(-8, 0, -2, 6, 4), stroke(-3, 6, 9, -7, 4)]),
};

// ---------- Paint: colours and small drawing helpers ----------

// Turning "#79c267" into a KAPLAY colour takes work, so each colour is made only once.
const readyColors = new Map();
function colorOf(k, hex) {
  if (!readyColors.has(hex)) readyColors.set(hex, k.Color.fromHex(hex));
  return readyColors.get(hex);
}

function makePaint(k, state, view) {
  // Pickup is the afternoon of the same day. The light changes gently in the first second.
  const lateness = state.phase === "pickup" ? Math.min(1, view.secondsSincePhase) : 0;
  const theme = themeFor(view, lateness);
  return {
    k,
    isWet: view.weather === "rain" || view.weather === "storm",
    isLate: lateness > 0.5,
    lightName: `${view.weather}-${Math.round(lateness * 12)}`, // changes when the colours change
    // The sun moves, so shadows fall to the right in the morning, and longer to the left later.
    shadowX: 3 - 9 * lateness,
    wind: { windy: 9, storm: 11, rain: 4 }[view.weather] ?? 2.5, // how far leaves turn, in degrees
    color: (name) => colorOf(k, theme[name] ?? COLOR[name]),
  };
}

function drawShape({ k, color }, shape, x, y, name, { size = 1, sizeY = size, angle = 0, opacity = 1 } = {}) {
  k.drawPolygon({ ...shape, pos: k.vec2(x, y), scale: k.vec2(size, sizeY), angle, color: color(name), opacity });
}

// `outline` is the width of the ink line. We draw it as a bigger ink copy behind the shape,
// because KAPLAY's own outline on round shapes is about 10 times slower.
function drawBox({ k, color }, x, y, width, height, name, { outline = 0, outlineColor = "ink", radius = 0, opacity = 1 } = {}) {
  const pos = k.vec2(x, y);
  if (outline) {
    k.drawRect({ pos, width: width + outline, height: height + outline, anchor: "center", radius: radius + outline / 2, color: color(outlineColor) });
  }
  k.drawRect({ pos, width: width - outline, height: height - outline, anchor: "center", radius, color: color(name), opacity });
}

function drawOval({ k, color }, x, y, radiusX, radiusY, name, { outline = 0, angle = 0, opacity = 1 } = {}) {
  const pos = k.vec2(x, y);
  const half = outline / 2;
  const resolution = 0.6; // fewer corners than normal: still round at this size, and faster
  if (outline) k.drawEllipse({ pos, radiusX: radiusX + half, radiusY: radiusY + half, angle, resolution, color: color("ink") });
  k.drawEllipse({ pos, radiusX: radiusX - half, radiusY: radiusY - half, angle, resolution, color: color(name), opacity });
}

const drawShadow = (paint, x, y, radiusX, radiusY) => drawOval(paint, x + paint.shadowX, y, radiusX, radiusY, "ink", { opacity: 0.18 });

// ---------- The whole road ----------

// Where a row is on the screen. Rows further ahead are higher up, so y gets smaller.
export function rowToY(row, cameraRow, config) {
  return config.screenHeight * config.carScreenShare - (row - cameraRow) * config.rowHeight;
}

export function drawRoad(k, state, config, view) {
  const paint = makePaint(k, state, view);
  const { cameraRow } = view;

  // Only draw rows that are on the screen, plus a little extra at both ends.
  const rowsAhead = (config.screenHeight * config.carScreenShare) / config.rowHeight;
  const rowsBehind = config.screenHeight / config.rowHeight - rowsAhead;
  const last = Math.ceil(cameraRow + rowsAhead);
  const first = Math.floor(cameraRow - rowsBehind);

  markHappySchool(state);
  for (let i = last; i >= first; i--) {
    drawLand(paint, config, state, i, rowToY(i, cameraRow, config));
  }
  for (let i = last; i >= first; i--) {
    const y = rowToY(i, cameraRow, config);
    const { row, number } = findRow(state, i);
    // Skip what is fully outside the screen. A school may still show its tall flag from below.
    const lowest = config.screenHeight + (row?.school ? 42 : 24);
    if (y < -24 || y > lowest) continue;
    if (row?.school) drawSchool(paint, config, state, row, y, i);
    const isHit = view.loseReason && i === state.rowIndex && JUMPS_AWAY.includes(view.loseReason);
    if (row?.obstacle && !isHit) drawObstacle(paint, config.laneX[row.obstacle], y, number);
  }
}

// The ground, trees, fields and school building of one row, kept as a picture.
// They never move, so this is safe. The key changes when a school becomes happy.
// Slots are used in turn: when a row has left the screen, a new row takes over its slot.
const landSlots = Array.from({ length: 16 }, () => ({}));

function drawLand(paint, config, state, i, y) {
  const { number } = findRow(state, i);
  const height = config.rowHeight + 1; // 1 extra, so no thin line shows between two rows
  // A tree can reach a little into the next row, so each picture also draws its two neighbours.
  const near = [i + 1, i, i - 1].map((index) => findRow(state, index));
  const schools = near.map(({ row }) => (row?.school ? row.school.side + happyRows.has(row) : "none"));
  const isFontReady = Boolean(paint.k.getFont("game")?.loaded); // the "SD" sign needs the font
  const key = [paint.lightName, number, isFontReady, ...schools].join();
  const slot = landSlots[((number % 16) + 16) % 16];

  showPicture(paint.k, config, slot, key, { y: y - height / 2, width: config.screenWidth, height }, () => {
    const yOf = (index) => height / 2 + (index - 1) * config.rowHeight;
    drawGround(paint, config);
    near.forEach((each, index) => drawRowGround(paint, config, each.number, yOf(index)));
    near.forEach((each, index) => {
      for (const side of ["left", "right"]) {
        if (each.row?.school?.side !== side) drawRoadside(paint, config, side, each.number, yOf(index));
      }
      if (each.row?.school) drawSchoolBuilding(paint, schoolX(each.row.school, config), yOf(index), happyRows.has(each.row));
    });
  });
}

// Row 0 is the last row of the phase before, so rows at or below 0 come from the old road.
// `number` keeps counting across phases, so a row's tree or chicken never changes.
function findRow(state, i) {
  const row = i > 0 ? state.rows[i] : state.previousRows[state.previousRows.length - 1 + i];
  return { row, number: state.rowsBefore + i };
}

// Looks random, but the same row always gives the same answer. `salt` gives one row several answers.
function pick(number, salt, choices) {
  let mixed = Math.imul(number + 1013, 73856093) ^ Math.imul(salt + 7, 19349663);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) % choices;
}

function drawGround(paint, config) {
  const { screenWidth, screenHeight } = config;
  const middleY = screenHeight / 2;
  const stripe = (x, width, name, more) => drawBox(paint, x, middleY, width, screenHeight, name, more);

  // A bit wider than the screen, so no gap appears at the edge when the screen shakes.
  drawBox(paint, screenWidth / 2, middleY, screenWidth + 40, screenHeight + 40, "grass");
  stripe(screenWidth / 2, ROAD.right - ROAD.left + ROAD.kerb * 2, "kerb");
  stripe(screenWidth / 2, ROAD.right - ROAD.left, "road");
  // Paler tracks where wheels have polished the asphalt, and a shadow beside each kerb.
  for (const laneX of [config.laneX.left, config.laneX.right]) {
    for (const wheel of [-13, 13]) stripe(laneX + wheel, 8, "roadLight", { opacity: 0.45 });
  }
  stripe(ROAD.left + 1.5, 3, "roadDark");
  stripe(ROAD.right - 1.5, 3, "roadDark");
}

function drawRowGround(paint, config, number, y) {
  const middle = config.screenWidth / 2;
  drawShape(paint, SHAPE.kerbBlocks, 0, y, "kerbDark");
  drawShape(paint, SHAPE.specks[pick(number, 1, 3)], middle, y, "roadDark");
  if (number % 2 === 0) { // wide patches of darker grass, so the land is not one flat colour
    drawShape(paint, SHAPE.puddle, 8, y + 10, "grassDark", { size: 20, sizeY: 34, opacity: 0.3 });
    drawShape(paint, SHAPE.puddle, config.screenWidth - 6, y - 16, "grassDark", { size: 20, sizeY: 34, opacity: 0.3 });
  }
  drawBox(paint, middle, y, 3, 16, "line", { opacity: 0.75 });
  if (paint.isWet) drawRainwater(paint, number, y);
}

// Rainwater is thin, pale and shiny, and lies between the lanes or at the kerb.
// Danger is always in the middle of a lane with a thick dark edge, so the two look different.
function drawRainwater(paint, number, y) {
  if (number % 2 !== 0) return;
  const place = [ROAD.left + 8, 90, ROAD.right - 8][pick(number, 2, 3)];
  const waterY = y + 20; // between two rows, where obstacles never are
  drawShape(paint, SHAPE.puddle, place, waterY, "water", { size: 7, sizeY: 9, opacity: 0.4 });
  drawBox(paint, place - 2, waterY - 1, 1.5, 8, "white", { radius: 0.7, opacity: 0.45 });
}

// ---------- Beside the road ----------

// Rows are grouped in pieces of land, so rice fields and fences get long enough to look real.
const ROWS_PER_LAND = 4;
const LANDS = {
  rice: [drawRiceField],
  village: [drawFence, drawWarung, drawPalm, drawBushes],
  garden: [drawBanana, drawBushes, drawBanana, drawFlowers],
  trees: [drawTree, drawFlowers, drawPalm, drawTree],
};
const LAND_ORDER = ["rice", "village", "trees", "garden"];

function drawRoadside(paint, config, side, number, y) {
  const salt = side === "left" ? 10 : 20;
  const land = Math.floor(number / ROWS_PER_LAND);
  const rowInLand = number - land * ROWS_PER_LAND;
  // The right side is two steps further in the list, so both sides never look the same.
  const things = LANDS[LAND_ORDER[(((land + salt / 5) % 4) + 4) % 4]];
  const x = side === "left" ? 14 : config.screenWidth - 14;
  const drawThing = things[rowInLand % things.length];
  drawThing(paint, x, y, number + salt);
}

// Every plant is turned a little differently, more on windy days. It does not move, because it is in a picture.
const sway = (paint, number) => Math.sin(number * 1.7) * paint.wind;

function drawTree(paint, x, y, number) {
  const turn = sway(paint, number) * 0.5;
  drawShadow(paint, x, y + 9, 14, 9);
  drawBox(paint, x, y + 9, 5, 10, "wood");
  drawShape(paint, SHAPE.crown, x, y - 3, "leaf", { size: 14, angle: turn });
  drawShape(paint, SHAPE.crown, x - 1.5, y - 6, "leafLight", { size: 9.5, angle: turn + 20 });
  if (pick(number, 3, 2)) drawShape(paint, SHAPE.mangoes, x, y, "mango");
}

function drawPalm(paint, x, y, number) {
  const turn = sway(paint, number);
  drawShadow(paint, x, y + 9, 13, 8);
  drawBox(paint, x, y + 7, 4, 16, "wood", { radius: 1.5 });
  drawShape(paint, SHAPE.palm, x, y - 4, "leaf", { size: 17, sizeY: 15, angle: turn });
  drawShape(paint, SHAPE.palmTop, x, y - 5, "leafLight", { size: 14, sizeY: 12, angle: turn - 12 });
  drawShape(paint, SHAPE.coconuts, x, y, "coconut");
}

function drawBanana(paint, x, y, number) {
  const turn = sway(paint, number) + pick(number, 4, 60);
  drawShadow(paint, x, y + 6, 13, 8);
  drawShape(paint, SHAPE.banana, x, y - 1, "leafLight", { size: 15, angle: turn });
  drawShape(paint, SHAPE.bananaTop, x, y - 1, "leaf", { size: 13, angle: turn });
  drawOval(paint, x, y - 1, 2.5, 2.5, "leaf");
}

function drawTufts(paint, x, y, number) {
  drawShape(paint, SHAPE.tufts, x, y, "grassLight", { size: pick(number, 8, 2) ? 1 : -1, sizeY: 1 });
}

function drawBushes(paint, x, y, number) {
  const other = pick(number, 5, 2) ? 6 : -6;
  drawShadow(paint, x, y + 5, 12, 6);
  drawShape(paint, SHAPE.bush, x + other, y + 1, "leaf", { size: 8 });
  drawShape(paint, SHAPE.bush, x - other / 2, y - 2, "leaf", { size: 10 });
  drawShape(paint, SHAPE.bush, x - other / 2 - 1, y - 4, "leafLight", { size: 6.5 });
}

function drawFlowers(paint, x, y, number) {
  drawTufts(paint, x, y, number);
  const flip = pick(number, 7, 2) ? 1 : -1;
  drawShape(paint, SHAPE.flowers, x, y, "flower", { size: flip, sizeY: 1 });
  drawShape(paint, SHAPE.flowerMiddles, x, y, "stop", { size: flip, sizeY: 1 });
}

function drawRiceField(paint, x, y) {
  drawBox(paint, x, y, 30, 40, "mud"); // the low mud wall around the field
  drawBox(paint, x, y, 25, 36, "water", { radius: 2 });
  drawShape(paint, SHAPE.rice, x, y, "rice");
}

function drawFence(paint, x, y, number) {
  drawTufts(paint, x, y, number);
  const fenceX = x < 90 ? x + 9 : x - 11;
  drawShape(paint, SHAPE.fence, fenceX + paint.shadowX * 0.6, y + 1, "ink", { opacity: 0.15 });
  drawShape(paint, SHAPE.fence, fenceX, y, "woodLight");
  drawShape(paint, SHAPE.bush, x < 90 ? 6 : 174, y - 3, "leaf", { size: 8, angle: number });
}

// A small food stall with a striped cloth roof.
function drawWarung(paint, x, y) {
  drawShadow(paint, x, y + 13, 15, 5);
  drawBox(paint, x, y + 7, 24, 14, "wood");
  drawBox(paint, x, y + 5, 22, 5, paint.isLate ? "lamp" : "coconut");
  drawBox(paint, x, y + 12, 25, 3, "woodLight");
  drawShape(paint, SHAPE.snacks, x, y - 1, "mango");
  drawBox(paint, x, y - 4, 28, 17, "white", { radius: 1 });
  drawShape(paint, SHAPE.awning, x, y - 0.5, "tarp");
  drawBox(paint, x, y - 11.5, 28, 2, "ink", { opacity: 0.15 });
}

// ---------- Schools ----------

// Rows where the player really stopped. The rules forget this at the next phase, but the picture should not.
const happyRows = new WeakSet();

const schoolX = (school, config) => (school.side === "left" ? 16 : config.screenWidth - 16);

function markHappySchool(state) {
  const { row } = findRow(state, state.rowIndex);
  if (row?.school && row.school.side === state.side) happyRows.add(row);
}

function drawSchool(paint, config, state, row, y, i) {
  const { school } = row;
  const passed = i <= state.rowIndex;
  const isHappy = passed && happyRows.has(row);

  drawStopZone(paint, config, state, school, y, passed, isHappy);
  drawFlag(paint, school.side === "left" ? 28 : config.screenWidth - 28, y, school.side === "left" ? -1 : 1);
}

// The coloured stop shows which lane to be in. It is easier to see than the building.
function drawStopZone(paint, config, state, school, y, passed, isHappy) {
  const { k, color } = paint;
  const x = config.laneX[school.side];
  if (passed) {
    drawBox(paint, x, y, 48, 36, isHappy ? "done" : "missed", { radius: 5, opacity: isHappy ? 0.75 : 0.35 });
    if (isHappy) drawShape(paint, SHAPE.tick, x, y, "white");
    return;
  }

  // The path joins the zone to its school. The edge glows slowly, so the eye finds it early.
  const glow = 0.5 + 0.5 * Math.sin(k.time() * 5);
  const toSchool = school.side === "left" ? -1 : 1;
  drawBox(paint, x, y, 52 + glow * 3, 40 + glow * 3, "stop", { radius: 7, opacity: 0.35 });
  drawBox(paint, x + toSchool * 26, y, 8, 16, "stop");
  drawBox(paint, x, y, 48, 36, "stop", { radius: 5, outline: 2, outlineColor: "stopEdge" });

  const isPickup = state.phase === "pickup";
  if (isPickup) drawOmpreng(paint, x, y - 7);
  k.drawText({
    text: String(school.portions), size: isPickup ? 13 : 16, font: "game",
    pos: k.vec2(x, isPickup ? y + 9 : y), anchor: "center", color: color("ink"),
  });
}

function drawSchoolBuilding(paint, x, y, isHappy) {
  const { k, color } = paint;
  drawBox(paint, x, y + 6, 33, 30, "yard", { radius: 3 });
  drawShadow(paint, x, y + 9, 16, 5);
  drawBox(paint, x, y + 1, 28, 18, "wall", { outline: 1.5 });

  if (isHappy) {
    drawShape(paint, SHAPE.happyFace, x, y + 0.5, "ink");
    drawShape(paint, SHAPE.cheeks, x, y, "flower");
  } else {
    drawBox(paint, x, y + 7.5, 27, 4, "red"); // red below and white above, like the school uniform
    drawShape(paint, SHAPE.windows, x, y, paint.isLate ? "lamp" : "window");
    drawShape(paint, SHAPE.windowBars, x, y, "ink");
    drawBox(paint, x, y + 4, 7, 11, "wood", { radius: 1 });
  }

  drawShape(paint, SHAPE.roofBack, x, y, "ink");
  drawShape(paint, SHAPE.roof, x, y, "roof");
  drawShape(paint, SHAPE.roofTiles, x, y, "roofDark");
  drawBox(paint, x, y - 12, 13, 8, "white", { radius: 1.5, outline: 1 });
  k.drawText({ text: "SD", size: 6, font: "game", pos: k.vec2(x, y - 11.8), anchor: "center", color: color("red") });

  drawShape(paint, SHAPE.gateBars, x, y, "white");
  drawShape(paint, SHAPE.gatePosts, x, y, "red");
}

// The Indonesian flag, red above white. `direction` is the side it blows to: 1 is right, -1 is left.
function drawFlag(paint, x, y, direction) {
  const top = y - 38;
  drawBox(paint, x, top + 27, 2, 56, "ink", { radius: 1 });
  drawOval(paint, x, top - 2, 1.8, 1.8, "stop");
  drawShape(paint, wavingCloth(paint, direction, 0, 10.5, 1), x, top, "ink");
  drawShape(paint, wavingCloth(paint, direction, 0, 5, 0), x, top, "red");
  drawShape(paint, wavingCloth(paint, direction, 5, 5, 0), x, top, "white");
}

// Four narrow pieces that move up and down one after another look like cloth in the wind.
function wavingCloth(paint, direction, top, height, edge) {
  const time = paint.k.time() * (4 + paint.wind * 0.5);
  const wave = (step) => Math.sin(time - step * 1.3) * step * 0.4;
  const pieces = [0, 1, 2, 3].map((step) => {
    const from = step * 4 * direction;
    const to = ((step + 1) * 4 + (step === 3 ? edge : 0)) * direction;
    return [
      { x: from, y: top - edge + wave(step) }, { x: to, y: top - edge + wave(step + 1) },
      { x: to, y: top + height + edge * 0.5 + wave(step + 1) }, { x: from, y: top + height + edge * 0.5 + wave(step) },
    ];
  });
  return join(pieces);
}

// A metal food tray with sections, seen from above.
function drawOmpreng(paint, x, y) {
  drawBox(paint, x, y, 28, 16, "ompreng", { radius: 3, outline: 1.5 });
  drawShape(paint, SHAPE.trayParts, x, y, "omprengLine");
}

// ---------- Obstacles ----------

// Holes are the most common. Each has a thick pale or dark edge, so it stands out in every weather.
const OBSTACLES = { hole: drawPothole, chicken: drawChicken, mud: drawMuddyHole, roadworks: drawRoadworks, cat: drawCat };
const OBSTACLE_ORDER = ["hole", "chicken", "mud", "roadworks", "chicken", "hole", "cat", "mud"];

// The name of the obstacle that the van drives into. lose-scene.js needs it.
export function obstacleAt(roadRow) {
  return OBSTACLE_ORDER[pick(roadRow, 6, OBSTACLE_ORDER.length)];
}

// These jump away when you hit them. Then lose-scene.js draws them, and not the road.
const JUMPS_AWAY = ["cat", "chicken", "roadworks"];

function drawObstacle(paint, x, y, number) {
  OBSTACLES[obstacleAt(number)](paint, x, y, number);
}

function drawPothole(paint, x, y) {
  drawHoleEdge(paint, x, y);
  drawShape(paint, SHAPE.hole, x, y + 2, "hole", { size: 15.5, sizeY: 9 });
  drawShape(paint, SHAPE.stones, x, y, "rim");
}

function drawHoleEdge(paint, x, y) {
  drawShape(paint, SHAPE.cracks, x, y, "hole");
  drawShape(paint, SHAPE.hole, x, y, "hole", { size: 22.5, sizeY: 15.5 });
  drawShape(paint, SHAPE.hole, x, y, "rim", { size: 21, sizeY: 14 });
  drawShape(paint, SHAPE.hole, x, y, "soil", { size: 17.5, sizeY: 11 });
}

// People really put a stick with a red cloth in deep holes, to warn drivers.
function drawMuddyHole(paint, x, y, number) {
  drawHoleEdge(paint, x, y);
  drawShape(paint, SHAPE.hole, x, y + 1.5, "hole", { size: 16, sizeY: 9.5 });
  drawShape(paint, SHAPE.hole, x, y + 2.5, "muddyWater", { size: 14, sizeY: 7 });
  drawBox(paint, x + 5, y + 5, 7, 1.3, "white", { radius: 0.6, opacity: 0.6 });
  drawBox(paint, x - 3, y - 7, 4, 23, "ink", { radius: 1 });
  drawBox(paint, x - 3, y - 7, 2, 21, "woodLight");
  const flap = Math.sin(paint.k.time() * 5 + number) * 2;
  drawShape(paint, { pts: triangle(-4, -21, -4, -6, 15, -13.3 + flap) }, x, y, "ink");
  drawShape(paint, { pts: triangle(-2.7, -18.8, -2.7, -8.2, 11.5, -13.3 + flap) }, x, y, "red");
}

function drawRoadworks(paint, x, y) {
  drawShadow(paint, x, y + 12, 21, 4);
  drawShape(paint, SHAPE.barrierLegs, x, y, "ink");
  drawBox(paint, x, y - 3, 42, 10, "white", { radius: 1.5, outline: 1.5 });
  drawShape(paint, SHAPE.barrierStripes, x, y - 3, "red");
  drawBox(paint, x, y + 14, 17, 4, "cone", { radius: 1.5, outline: 1.5 });
  drawShape(paint, SHAPE.coneBack, x, y + 7, "ink");
  drawShape(paint, SHAPE.cone, x, y + 7, "cone");
  drawShape(paint, SHAPE.coneBands, x, y + 7, "white");
}

function drawChicken(paint, x, y, number) {
  const time = paint.k.time() * 9 + number;
  const bodyY = y + Math.sin(time) * 1.3; // a small bounce makes it look alive
  const headY = bodyY - 9 + Math.sin(time * 0.5) * 1.2;
  drawShadow(paint, x, y + 14, 14, 4);
  drawShape(paint, SHAPE.chickenLegs, x, y, "beak");
  drawShape(paint, SHAPE.chickenTail, x, bodyY, "ink", { size: 1.12 });
  drawShape(paint, SHAPE.chickenTail, x, bodyY, "red", { size: 0.98 });
  drawOval(paint, x, bodyY + 1, 13.5, 10.5, "white", { outline: 1.5 });
  drawShape(paint, SHAPE.comb, x + 8, headY - 6, "ink", { size: 1.4 });
  drawShape(paint, SHAPE.comb, x + 8, headY - 6, "red");
  drawOval(paint, x + 8, headY, 7.5, 7.5, "white", { outline: 1.5 });
  drawOval(paint, x + 6, headY + 7, 6, 4, "white"); // hides the line between head and body
  drawOval(paint, x - 4, bodyY + 2, 6.5, 4.5, "chickenShade", { angle: Math.sin(time) * 14, outline: 1.2 });
  drawShape(paint, { pts: triangle(14, -3, 14, 3, 21, 0.5) }, x, headY, "beak");
  drawOval(paint, x + 14, headY + 5, 1.8, 2.6, "red");
  drawOval(paint, x + 10.5, headY - 1, 1.6, 2, "ink");
}

function drawCat(paint, x, y, number) {
  const { k, color } = paint;
  const breath = Math.sin(k.time() * 2.5 + number) * 0.6;
  drawShadow(paint, x, y + 9, 20, 6);
  drawOval(paint, x + 2, y + 1, 18, 11.5 + breath, "cat", { outline: 1.5 });
  drawShape(paint, SHAPE.catStripes, x + 3, y + 0.5 - breath, "catDark");
  drawBox(paint, x + 6, y + 10, 24, 6, "cat", { radius: 3, outline: 1.5 }); // the tail lies in front
  drawBox(paint, x + 15, y + 10, 5, 5, "white", { radius: 2.5 });
  drawShape(paint, SHAPE.catEars, x - 10, y + 3, "ink", { size: 1.25 });
  drawShape(paint, SHAPE.catEars, x - 10, y + 3, "cat");
  drawOval(paint, x - 10, y + 4, 9, 7.5, "cat", { outline: 1.5 });
  drawOval(paint, x - 10, y + 7.5, 4, 2.8, "white");
  drawShape(paint, SHAPE.catFace, x - 10, y + 3, "ink");
  drawOval(paint, x - 10, y + 6, 1.2, 0.9, "red");

  // Two sleepy letters float up again and again.
  for (const start of [0, 0.5]) {
    const age = (k.time() * 0.5 + start) % 1;
    k.drawText({ text: "z", size: 7 + age * 4, font: "game", pos: k.vec2(x - 4 + age * 9, y - 8 - age * 12), anchor: "center", color: color("white"), opacity: 1 - age });
  }
}
