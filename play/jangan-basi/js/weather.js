// Draws the weather on top of the road: sun, rain, wind, fog and storms.
// It is only decoration, so everything here is see-through. The road must always stay easy to read.

// ---------- Numbers to play with ----------

// Opacity goes from 0 (invisible) to 1 (solid).
const FADE_IN_SECONDS = 1.2; // new weather, and the afternoon light, arrive slowly

const SUN = { clouds: 3, cloudSpeed: 7, cloudOpacity: 0.032, rays: 4, rayOpacity: 0.07, dust: 10 };
const RAIN = { drops: 48, speed: 430, slant: 0.2, opacity: 0.55, splashes: 14, shade: 0.08 };
const STORM = { drops: 50, speed: 560, slant: 0.38, opacity: 0.55, splashes: 12, shade: 0.17, sideLayers: 7, sideOpacity: 0.04 };
const WIND = { gusts: 6, gustPieces: 8, gustSpeed: 190, gustOpacity: 0.5, leaves: 14, leafSpeed: 75 };
const FOG = { veil: 0.07, topLayers: 13, topOpacity: 0.025, sideLayers: 10, sideOpacity: 0.05, banks: 5, bankOpacity: 0.03 };

// Lightning is one slow, soft glow. Fast or bright flashes can hurt people with photosensitive
// epilepsy, so keep `every` minus `randomDelay` above 5 seconds, and keep the opacity low.
const LIGHTNING = { every: 9, randomDelay: 2, riseSeconds: 0.5, fadeSeconds: 1.6, layers: 8, opacity: 0.025 };

const SPLASH_SECONDS = 0.55;
const SOFT_LAYERS = 5; // a soft edge is the same shape drawn again and again, a bit smaller each time

// Late-afternoon light for the pickup phase: a colour at the top, one at the bottom, and a strength.
const AFTERNOON = {
  sunny: { top: "#ffb020", bottom: "#ff8a2b", opacity: 0.13 },
  rain: { top: "#e08a4f", bottom: "#a5605c", opacity: 0.11 },
  windy: { top: "#ffa63d", bottom: "#ff7a3d", opacity: 0.12 },
  fog: { top: "#ffc48a", bottom: "#e89a7a", opacity: 0.14 },
  storm: { top: "#b8623f", bottom: "#5a3a5e", opacity: 0.14 },
};

const COLOR = {
  shadow: "#1d2b4a", sun: "#fff0b0", lateSun: "#ffd27a", drop: "#d3e6ff", splash: "#e6f1ff",
  gust: "#ffffff", mist: "#eef4f8", night: "#141a38", lightning: "#dfe4ff",
};
const LEAF_COLORS = ["#e9a23b", "#c8572f", "#7d9a35", "#f0c65a"];

// ---------- Start here ----------

export function drawWeather(k, state, config, view) {
  prepare(k);
  const isAfternoon = state.phase === "pickup";
  const fadeIn = smooth(view.secondsSincePhase / FADE_IN_SECONDS);
  const scene = {
    time: k.time(),
    width: config.screenWidth,
    height: config.screenHeight,
    // How far we have driven, in pixels. rowsBefore keeps this from jumping when a phase starts.
    road: (state.rowsBefore + view.cameraRow) * config.rowHeight,
    isAfternoon,
    // The weather only changes in the morning, so in the afternoon it is already at full strength.
    strength: isAfternoon ? 1 : fadeIn,
  };

  if (isAfternoon) drawAfternoonLight(k, scene, AFTERNOON[view.weather], fadeIn);
  if (view.weather === "sunny") drawSunny(k, scene);
  if (view.weather === "rain") drawRain(k, scene);
  if (view.weather === "windy") drawWindy(k, scene);
  if (view.weather === "fog") drawFog(k, scene);
  if (view.weather === "storm") drawStorm(k, scene);
}

function drawAfternoonLight(k, scene, light, fadeIn) {
  k.drawRect({
    pos: at(0, 0), width: scene.width, height: scene.height,
    gradient: light.colors, opacity: light.opacity * fadeIn,
  });
}

// ---------- Sunny ----------

function drawSunny(k, scene) {
  drawCloudShadows(k, scene);
  drawSunRays(k, scene);
  drawSunDust(k, scene);
}

function drawCloudShadows(k, scene) {
  const space = scene.height + 200; // clouds need room to leave the screen before they come back
  for (let i = 0; i < SUN.clouds; i++) {
    const travel = (i * space) / SUN.clouds + scene.time * SUN.cloudSpeed + scene.road * 0.8;
    const trip = Math.floor(travel / space);
    const x = scene.width * mix(0.05, 0.95, random(i, trip)) + Math.sin(scene.time * 0.15 + i * 2) * 14;
    const size = mix(0.8, 1.2, random(i, trip + 50));
    drawSoftCloud(k, x, wrap(travel, space) - 100, 62 * size, 40 * size, paint.shadow, SUN.cloudOpacity * scene.strength);
  }
}

// Wide beams from a top corner. The afternoon sun is on the other side, because the sun moves.
function drawSunRays(k, scene) {
  const sunX = scene.isAfternoon ? -10 : scene.width + 10;
  const direction = scene.isAfternoon ? 1 : -1;
  const color = scene.isAfternoon ? paint.lateSun : paint.sun;
  const length = scene.height * 1.1;
  for (let i = 0; i < SUN.rays; i++) {
    const angle = 0.12 + i * 0.27 + Math.sin(scene.time * 0.2 + i) * 0.03; // 0 points straight down
    const breathe = 0.65 + 0.35 * Math.sin(scene.time * 0.5 + i * 2.1);
    for (let layer = 1; layer <= 2; layer++) {
      const half = 0.035 * layer;
      k.drawTriangle({
        p1: at(sunX, 0),
        p2: at2(sunX + direction * Math.sin(angle - half) * length, Math.cos(angle - half) * length),
        p3: at3(sunX + direction * Math.sin(angle + half) * length, Math.cos(angle + half) * length),
        color, opacity: SUN.rayOpacity * breathe * scene.strength,
      });
    }
  }
}

// Tiny bright specks that float up through the light.
function drawSunDust(k, scene) {
  for (let i = 0; i < SUN.dust; i++) {
    const y = wrap(random(i, 1) * scene.height - scene.time * (4 + (i % 3) * 2) + scene.road * 0.9, scene.height);
    const x = random(i, 2) * scene.width + Math.sin(scene.time * 0.6 + i) * 8;
    const twinkle = 0.5 + 0.5 * Math.sin(scene.time * 1.4 + i * 1.9);
    k.drawCircle({ pos: at(x, y), radius: 0.8 + (i % 3) * 0.3, color: paint.sun, opacity: 0.65 * twinkle * scene.strength });
  }
}

// ---------- Rain and storm ----------

function drawRain(k, scene) {
  drawShade(k, scene, paint.shadow, RAIN.shade);
  drawSplashes(k, scene, RAIN);
  drawDrops(k, scene, RAIN);
}

function drawStorm(k, scene) {
  drawShade(k, scene, paint.night, STORM.shade);
  drawSideLayers(k, scene, paint.night, STORM.sideLayers, STORM.sideOpacity);
  drawSplashes(k, scene, STORM);
  drawDrops(k, scene, STORM);
  drawLightning(k, scene);
}

function drawShade(k, scene, color, opacity) {
  k.drawRect({ pos: at(0, 0), width: scene.width, height: scene.height, color, opacity: opacity * scene.strength });
}

function drawDrops(k, scene, rain) {
  const space = scene.height + 40;
  for (let i = 0; i < rain.drops; i++) {
    const near = random(i, 7); // 0 = far away, 1 = near. Near drops are longer, faster and brighter.
    const fall = random(i, 3) * space + scene.time * rain.speed * mix(0.7, 1.1, near) + scene.road * 0.5;
    const y = wrap(fall, space) - 20;
    // Rain that leaves on the left comes back on the right, so both sides get the same amount.
    const x = wrap(random(i, Math.floor(fall / space)) * scene.width - rain.slant * y, scene.width + 20) - 10;
    const length = mix(9, 22, near);
    k.drawLine({
      p1: at(x, y), p2: at2(x + rain.slant * length, y - length),
      width: mix(0.8, 1.4, near), color: paint.drop, opacity: rain.opacity * mix(0.45, 1, near) * scene.strength,
    });
  }
}

// Small rings that grow and fade. They are on the ground, so they move exactly with the road.
function drawSplashes(k, scene, rain) {
  for (let i = 0; i < rain.splashes; i++) {
    const clock = scene.time / SPLASH_SECONDS + i / rain.splashes;
    const count = Math.floor(clock);
    const age = clock - count; // 0 = just landed, 1 = gone
    const x = random(i, count) * scene.width;
    const y = wrap(random(i, count + 300) * scene.height + scene.road, scene.height);
    shapeScale.x = 1 + age * 6;
    shapeScale.y = 0.6 + age * 3.4;
    k.drawPolygon({
      pts: ringShape, indices: ringTriangles, pos: at(x, y), scale: shapeScale,
      color: paint.splash, opacity: 0.6 * (1 - age) * scene.strength,
    });
  }
}

function drawLightning(k, scene) {
  const count = Math.floor(scene.time / LIGHTNING.every);
  const age = scene.time - count * LIGHTNING.every - random(count, 9) * LIGHTNING.randomDelay;
  if (age < 0) return;
  const glow = smooth(age / LIGHTNING.riseSeconds) * (1 - smooth((age - LIGHTNING.riseSeconds) / LIGHTNING.fadeSeconds));
  if (glow <= 0) return;
  const x = random(count, 4) * scene.width;
  for (let layer = 1; layer <= LIGHTNING.layers; layer++) {
    k.drawEllipse({
      pos: at(x, 20), radiusX: layer * 26, radiusY: layer * 21,
      color: paint.lightning, opacity: LIGHTNING.opacity * glow * scene.strength,
    });
  }
}

// ---------- Windy ----------

function drawWindy(k, scene) {
  drawGusts(k, scene);
  drawLeaves(k, scene);
}

// A gust is a wavy line made of short pieces, thin at both ends.
function drawGusts(k, scene) {
  const pieceLength = 13;
  const gustLength = pieceLength * WIND.gustPieces;
  const space = scene.width + gustLength + 70; // the extra 70 is a quiet moment between gusts
  for (let i = 0; i < WIND.gusts; i++) {
    const travel = random(i, 5) * space + scene.time * WIND.gustSpeed * mix(0.75, 1.1, random(i, 6));
    const trip = Math.floor(travel / space);
    const startX = wrap(travel, space) - gustLength;
    const lane = (i + random(i, trip)) / WIND.gusts;
    const startY = wrap(lane * scene.height + scene.road * 0.6, scene.height);
    for (let piece = 0; piece < WIND.gustPieces; piece++) {
      const x = startX + piece * pieceLength;
      const thick = Math.sin((Math.PI * (piece + 0.5)) / WIND.gustPieces); // 0 at the ends, 1 in the middle
      k.drawLine({
        p1: at(x, startY + gustWave(x, i)), p2: at2(x + pieceLength, startY + gustWave(x + pieceLength, i)),
        width: 0.6 + thick * 1.2, color: paint.gust, opacity: WIND.gustOpacity * thick * scene.strength,
      });
    }
  }
}

function gustWave(x, i) {
  return Math.sin(x * 0.035 + i * 2) * 6 + x * 0.06;
}

function drawLeaves(k, scene) {
  const space = scene.width + 40;
  for (let i = 0; i < WIND.leaves; i++) {
    const travel = random(i, 11) * space + scene.time * WIND.leafSpeed * mix(0.7, 1.4, random(i, 12));
    const trip = Math.floor(travel / space);
    const x = wrap(travel, space) - 20;
    const lift = Math.sin(scene.time * 2.2 + i * 1.7); // leaves rise and dip in the wind
    const y = wrap(random(i, trip) * scene.height + scene.road * 0.8, scene.height) + x * 0.1 + lift * 9;
    const angle = scene.time * (90 + (i % 4) * 35) + i * 50;
    const turn = Math.abs(Math.cos(scene.time * 3 + i)); // a tumbling leaf looks thin from the side
    const size = 3.4 + random(i, 13) * 1.6;

    // The shadow moves away when the leaf is high. That is what makes it look like it is flying.
    k.drawEllipse({ pos: at(x + 3, y + 7 + lift * 3), radiusX: size, radiusY: 1.4, angle, resolution: 0.3, color: paint.shadow, opacity: 0.16 * scene.strength });
    k.drawEllipse({ pos: at(x, y), radiusX: size, radiusY: 0.7 + turn * 1.4, angle, resolution: 0.3, color: leafPaint[i % leafPaint.length], opacity: 0.95 * scene.strength });
  }
}

// ---------- Fog ----------

function drawFog(k, scene) {
  drawShade(k, scene, paint.mist, FOG.veil);
  drawFogBanks(k, scene);
  drawSideLayers(k, scene, paint.mist, FOG.sideLayers, FOG.sideOpacity);
  // Thickest far ahead: many short layers on top of each other, starting under the top bar.
  for (let layer = 1; layer <= FOG.topLayers; layer++) {
    const wave = Math.sin(scene.time * 0.5 + layer) * 3;
    k.drawRect({
      pos: at(0, 0), width: scene.width, height: 38 + layer * 8 + wave,
      color: paint.mist, opacity: FOG.topOpacity * scene.strength,
    });
  }
}

// Big flat clouds that slide left and right at different speeds.
function drawFogBanks(k, scene) {
  const space = scene.height + 120;
  for (let i = 0; i < FOG.banks; i++) {
    const y = wrap((i * space) / FOG.banks + scene.time * 3 + scene.road * mix(0.7, 1, random(i, 21)), space) - 60;
    const x = scene.width * (0.5 + 0.55 * Math.sin(scene.time * mix(0.1, 0.2, random(i, 22)) + i * 2.4));
    drawSoftCloud(k, x, y, 95, 30, paint.mist, FOG.bankOpacity * scene.strength);
  }
}

// ---------- Shared shapes ----------

// Layers along both sides of the screen. They stop before the lanes, so the road stays clear.
function drawSideLayers(k, scene, color, layers, opacity) {
  for (let layer = 1; layer <= layers; layer++) {
    const width = (layer * 34) / layers + Math.sin(scene.time * 0.6 + layer) * 1.5;
    k.drawRect({ pos: at(0, 0), width, height: scene.height, color, opacity: opacity * scene.strength });
    k.drawRect({ pos: at(scene.width - width, 0), width, height: scene.height, color, opacity: opacity * scene.strength });
  }
}

function drawSoftCloud(k, x, y, halfWidth, halfHeight, color, opacity) {
  for (let layer = 0; layer < SOFT_LAYERS; layer++) {
    const size = 1 - layer * 0.1;
    shapeScale.x = halfWidth * size;
    shapeScale.y = halfHeight * size;
    k.drawPolygon({ pts: cloudShape, pos: at(x, y), scale: shapeScale, color, opacity });
  }
}

// ---------- Made once, used every frame ----------
// Making new colours and points 60 times a second gives a cheap phone extra cleaning work,
// and that can make the game stutter. So we keep one set and change the numbers inside it.

let paint = null;
let leafPaint, cloudShape, ringShape, ringTriangles, shapeScale, pointA, pointB, pointC;

function prepare(k) {
  if (paint) return;
  const color = (hex) => k.Color.fromHex(hex);
  paint = Object.fromEntries(Object.entries(COLOR).map(([name, hex]) => [name, color(hex)]));
  leafPaint = LEAF_COLORS.map(color);
  for (const light of Object.values(AFTERNOON)) light.colors = [color(light.top), color(light.bottom)];
  shapeScale = k.vec2(1, 1);
  pointA = k.vec2(0, 0);
  pointB = k.vec2(0, 0);
  pointC = k.vec2(0, 0);

  // A round shape with soft bumps, about 1 unit in size. Drawing it as one shape (not many circles)
  // means no dark spots where circles would overlap.
  cloudShape = [k.vec2(0, 0)];
  for (let step = 0; step <= 48; step++) {
    const angle = (step / 48) * Math.PI * 2;
    const radius = 0.88 + 0.09 * Math.sin(angle * 5 + 1) + 0.06 * Math.sin(angle * 3);
    cloudShape.push(k.vec2(Math.cos(angle) * radius, Math.sin(angle) * radius));
  }

  // A thin ring for splashes: an outer and an inner circle, joined by triangles.
  // KAPLAY can also draw outlines, but we measured it and many small outlines were very slow.
  ringShape = [];
  ringTriangles = [];
  for (let step = 0; step <= 16; step++) {
    const angle = (step / 16) * Math.PI * 2;
    ringShape.push(k.vec2(Math.cos(angle), Math.sin(angle)), k.vec2(Math.cos(angle) * 0.8, Math.sin(angle) * 0.8));
    if (step === 16) break;
    const outer = step * 2;
    ringTriangles.push(outer, outer + 1, outer + 2, outer + 1, outer + 3, outer + 2);
  }
}

// Three reusable points, because a triangle needs three different ones at the same time.
function at(x, y) { return movePoint(pointA, x, y); }
function at2(x, y) { return movePoint(pointB, x, y); }
function at3(x, y) { return movePoint(pointC, x, y); }
function movePoint(point, x, y) {
  point.x = x;
  point.y = y;
  return point;
}

// ---------- Small maths helpers ----------

// Looks random, but the same two numbers always give the same answer (0 to 1).
// So a drop keeps its place from frame to frame, and we do not have to remember it.
function random(a, b) {
  const value = Math.sin(a * 127.1 + b * 311.7 + 17) * 43758.5453;
  return value - Math.floor(value);
}

// Keeps a number between 0 and size: what leaves at one end comes back at the other.
function wrap(value, size) { return value - Math.floor(value / size) * size; }

function mix(from, to, share) { return from + (to - from) * share; }

// Turns 0..1 into a gentle start and stop. Numbers outside 0..1 are cut off.
function smooth(share) {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}
