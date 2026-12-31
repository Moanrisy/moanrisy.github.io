import { showPicture } from "./picture.js";

// Everything written on the screen: today's progress, messages and the game-over panel.
// Nothing here changes the game. It only reads `state` (the rules) and `view` (what we show).
const INK = "#22223b";
const WHITE = "#ffffff";
const YELLOW = "#ffd166";
const GREEN = "#8bd17c";
const RED = "#ff8066";
const GREY = "#9a9cb8";

const BAR_HEIGHT = 38;

const WEATHER_LINE = {
  sunny: "Pagi ini cerah",
  rain: "Pagi ini hujan",
  windy: "Pagi ini berangin",
  fog: "Pagi ini berkabut",
  storm: "Pagi ini ada badai",
};

export function drawHud(k, state, config, view) {
  if (view.popup) drawPopup(k, config, view.popup);
  const showsPanel = view.secondsSincePanel > 0; // first the losing scene, then the panel
  if (showsPanel) darkenRoad(k, config, view);
  else if (!state.lost) drawMessage(k, state, config, view);

  // The bar comes after the banner, so the banner seems to slide out from behind it.
  drawTopBar(k, state, config, view);
  if (showsPanel) drawGameOver(k, state, config, view);
}

// ---------- Top bar ----------

const barSlot = {};

// The bar only changes after a stop, so we keep it as a picture until then.
function drawTopBar(k, state, config, view) {
  const key = [state.day, state.phase, state.phasePortions, state.target, view.weather, isFontReady(k)].join();
  const area = { y: 0, width: config.screenWidth, height: BAR_HEIGHT };
  showPicture(k, config, barSlot, key, area, () => drawBarContent(k, state, config, view));
}

// The first frames can come before the font has loaded. Then the bar must be drawn again.
function isFontReady(k) {
  return Boolean(k.getFont("game")?.loaded);
}

function drawBarContent(k, state, config, view) {
  const width = config.screenWidth;
  const unit = state.phase === "deliver" ? "porsi" : "ompreng";

  box(k, 0, 0, width, BAR_HEIGHT, INK);
  drawWeatherIcon(k, view.weather, 14, 11, 1);
  write(k, `HARI ${state.day}`, 24, 11, 10, "left");
  drawSteps(k, state, width);
  write(k, `${state.phasePortions} / ${state.target} ${unit}`, width / 2, 25, 9);
  drawDayProgress(k, state, width);
}

// ANTAR > AMBIL. Both steps are always visible, because they belong to the same day.
function drawSteps(k, state, width) {
  const isPickup = state.phase === "pickup";
  const stepWidth = 41;
  const pickupX = width - 6 - stepWidth;
  const deliverX = pickupX - 8 - stepWidth;

  drawStep(k, "ANTAR", deliverX, stepWidth, isPickup ? "done" : "now");
  drawArrow(k, pickupX - 4, 11, 2.5, 1, isPickup ? YELLOW : GREY);
  drawStep(k, "AMBIL", pickupX, stepWidth, isPickup ? "now" : "later");
}

function drawStep(k, name, x, width, status) {
  const middle = x + width / 2;
  if (status === "now") {
    box(k, x, 4, width, 14, YELLOW, 7);
    write(k, name, middle, 11, 8, "center", INK);
  } else if (status === "done") {
    drawCheck(k, x + 3.5, 11, GREEN);
    write(k, name, middle + 4.5, 11, 6.8, "center", GREEN);
  } else {
    write(k, name, middle, 11, 7.5, "center", GREY);
  }
}

// One bar is one whole day: the left half is ANTAR, the right half is AMBIL.
function drawDayProgress(k, state, width) {
  const isPickup = state.phase === "pickup";
  const half = (width - 16 - 2) / 2;
  const done = half * Math.min(1, state.phasePortions / state.target);
  const deliverX = 8;
  const pickupX = deliverX + half + 2;

  box(k, deliverX, 31.5, half, 3.5, WHITE, 1.5, 0.25);
  box(k, pickupX, 31.5, half, 3.5, WHITE, 1.5, 0.25);
  if (isPickup) box(k, deliverX, 31.5, half, 3.5, GREEN, 1.5);
  if (done > 0) box(k, isPickup ? pickupX : deliverX, 31.5, done, 3.5, YELLOW, 1.5);
}

// ---------- Messages during the game ----------

// "Sip!" or "Terlewat!" pops up, floats and fades.
function drawPopup(k, config, popup) {
  const y = carY(config) - 34 - popup.age * 30;
  const size = 15 * popOut(popup.age / 0.2);
  const opacity = Math.min(1, (1 - popup.age) * 2); // stay clear at first, fade in the second half
  write(k, popup.text, popup.x + 1, y + 1.5, size, "center", INK, opacity); // shadow
  write(k, popup.text, popup.x, y, size, "center", popup.color, opacity);
}

function drawMessage(k, state, config, view) {
  const isFirstScreen = state.day === 1 && state.phase === "deliver";
  if (isFirstScreen) {
    if (!state.started) drawTitle(k, config);
    return;
  }
  // The message stays until the first tap, because that is when the chaser starts moving.
  if (state.started && view.secondsSincePhase > config.bannerSeconds) return;
  drawBanner(k, state, config, view);
}

// Slim, so it hides as little road as possible.
function drawBanner(k, state, config, view) {
  const width = config.screenWidth;
  const hiddenPart = 1 - popOut(view.secondsSincePhase / 0.35);
  const isPickup = state.phase === "pickup";

  k.pushTransform();
  k.pushTranslate(0, -34 * hiddenPart);
  box(k, 8, 41, width - 16, 32, INK, 8, 0.95);
  box(k, 8, 47, 3, 20, YELLOW, 1.5);
  if (isPickup) drawTray(k, 27, 57);
  else drawWeatherIcon(k, view.weather, 27, 57, 1.5);
  write(k, isPickup ? `Hari ${state.day}: sore` : `Hari ${state.day}`, 44, 50, 12, "left", YELLOW);
  write(k, isPickup ? "Saatnya ambil ompreng!" : WEATHER_LINE[view.weather], 44, 64.5, 8.2, "left");
  k.popTransform();
}

// ---------- Title ----------

// The logo is at the top and the help is below the car, so the road between them stays visible.
function drawTitle(k, config) {
  drawLogo(k, config.screenWidth / 2, 74);
  drawHowToPlay(k, config, carY(config) + 24); // leaves space for the buttons below
}

function drawLogo(k, middle, y) {
  const wave = Math.sin(k.time() * 2.5);
  k.pushTransform();
  k.pushTranslate(middle, y);
  k.pushRotate(-3 + wave);
  box(k, -73, -28, 146, 60, "#14142a", 14, 0.5); // shadow
  box(k, -73, -31, 146, 60, WHITE, 14);
  box(k, -70, -28, 140, 54, INK, 11);
  writeRaised(k, "JANGAN", 0, -14, 20, YELLOW, "#b5651d");
  writeRaised(k, "BASI!", 0, 10, 28, "#b7e34b", "#4c7a1f");
  drawFly(k, -54 + wave * 2, 8);
  drawFly(k, 55, 3 - wave * 3);
  k.popTransform();
}

function drawFly(k, x, y) {
  const flap = Math.sin(k.time() * 30) * 0.8;
  oval(k, x - 2.5, y - 2.5 + flap, 2.6, 1.7, "#cfe8ff");
  oval(k, x + 2.5, y - 2.5 - flap, 2.6, 1.7, "#cfe8ff");
  oval(k, x, y, 3.2, 2.4, "#6b6e8f");
}

function drawHowToPlay(k, config, y) {
  const width = config.screenWidth;
  const middle = width / 2;
  const wave = Math.sin(k.time() * 4);

  box(k, 6, y, width - 12, 57, INK, 10, 0.92);
  // The two arrows press in turn: left, right, left, right.
  drawTapButton(k, 23, y + 19, -1, 1 + wave * 0.1);
  drawTapButton(k, width - 23, y + 19, 1, 1 - wave * 0.1);
  const pulse = 1 + Math.sin(k.time() * 3) * 0.03;
  write(k, "Tap kiri / kanan", middle, y + 19, 11 * pulse, "center", YELLOW);
  write(k, "Mampir ke sekolah,", middle, y + 38, 8.5);
  write(k, "hindari yang lain!", middle, y + 48, 8.5);
}

function drawTapButton(k, x, y, direction, scale) {
  circle(k, x, y + 2, 11 * scale, "#b5651d");
  circle(k, x, y, 11 * scale, YELLOW);
  drawArrow(k, x, y, 5 * scale, direction, INK);
}

// ---------- Game over ----------

function darkenRoad(k, config, view) {
  const opacity = 0.45 * Math.min(1, view.secondsSincePanel / 0.3);
  box(k, 0, 0, config.screenWidth, config.screenHeight, INK, 0, opacity);
}

function drawGameOver(k, state, config, view) {
  const middle = config.screenWidth / 2;
  const centerY = 122;
  const scale = popOut(view.secondsSincePanel / 0.35);

  // Inside this transform, (0, 0) is the middle of the panel. That makes it grow from its middle.
  k.pushTransform();
  k.pushTranslate(middle, centerY);
  k.pushScale(scale, scale);

  const { text, size, color } = LOSE_TITLES[view.loseReason];
  box(k, -79, -69, 158, 148, "#14142a", 14, 0.5); // shadow
  box(k, -79, -73, 158, 148, WHITE, 14);
  box(k, -76, -70, 152, 142, INK, 11);
  box(k, -76, -70, 152, 38, color, [11, 11, 0, 0]);
  write(k, text, 0, -51, size, "center", INK);

  // The number counts up, so your result feels like a reward.
  const counted = Math.min(1, view.secondsSincePanel / 0.7);
  drawResult(k, "HARI", state.day, -68, 44);
  drawResult(k, "PORSI", Math.round(state.totalPortions * counted), -18, 86);
  drawBest(k, view);
  if (view.canRestart && !view.isSaveOffered) drawRestartButton(k); // the "Simpan skor" button uses the same place
  k.popTransform();
}

const LOSE_TITLES = {
  cat: { text: "Dicakar kucing!", size: 14.5, color: "#ffb066" },
  chicken: { text: "Kena ayam!", size: 19, color: "#fff3d6" },
  hole: { text: "Masuk lubang!", size: 16, color: RED },
  mud: { text: "Masuk lumpur!", size: 16, color: "#d9a066" },
  roadworks: { text: "Kena proyek!", size: 17, color: RED },
  cloud: { text: "Basi!", size: 22, color: "#b7e34b" },
  flies: { text: "Dibawa lalat!", size: 17, color: "#b9a7e8" },
};

function drawResult(k, label, number, x, width) {
  box(k, x, -26, width, 38, "#3a3b5c", 7);
  write(k, label, x + width / 2, -17, 8, "center", "#c9cbe3");
  write(k, `${number}`, x + width / 2, 0, 18);
}

function drawBest(k, view) {
  if (!view.isNewBest) {
    write(k, `Terbaik ${view.best.portions}`, 0, 25, 11, "center", YELLOW);
    return;
  }
  const wave = Math.sin(k.time() * 6);
  write(k, "Rekor baru!", 0, 25, 14 + wave * 0.6, "center", YELLOW);
  drawStar(k, -62, 25, 7 + wave, wave * 12);
  drawStar(k, 62, 25, 7 - wave, -wave * 12);
}

function drawRestartButton(k) {
  const pulse = 1 + Math.sin(k.time() * 4) * 0.02;
  k.pushTransform();
  k.pushTranslate(0, 53);
  k.pushScale(pulse, pulse);
  box(k, -67, -10, 134, 24, "#4f9a47", 11); // the button's darker bottom edge
  box(k, -67, -13, 134, 24, GREEN, 11);
  write(k, "Tap untuk main lagi", 0, -1, 10, "center", INK);
  k.popTransform();
}

// ---------- Small pictures ----------
// The font has only basic letters, so check marks, arrows and icons are made from shapes.

function drawWeatherIcon(k, weather, x, y, scale) {
  k.pushTransform();
  k.pushTranslate(x, y);
  k.pushScale(scale, scale);
  if (weather === "rain") {
    drawCloud(k, "#dfe6f5");
    for (const dropX of [-4, 0, 4]) line(k, dropX, 4, dropX - 1.5, 7.5, "#6cc5ff", 1.5);
  } else if (weather === "storm") {
    drawCloud(k, "#9ea3c4");
    triangle(k, [1, 1], [-3.5, 5.5], [1, 5.5], YELLOW);
    triangle(k, [-0.5, 4], [3.5, 4], [-1, 9], YELLOW);
  } else if (weather === "windy") {
    line(k, -7, -4, 4, -4, "#bfe6ff", 1.8);
    line(k, -4, 0, 7, 0, WHITE, 1.8);
    line(k, -7, 4, 2, 4, "#bfe6ff", 1.8);
  } else if (weather === "fog") {
    drawCloud(k, "#dfe6f5");
    line(k, -7, 4, 5, 4, "#b4bad0", 1.5);
    line(k, -4, 7, 7, 7, "#b4bad0", 1.5);
  } else {
    for (let ray = 0; ray < 4; ray++) {
      const angle = (ray * Math.PI) / 4; // each line crosses the sun, so 4 lines make 8 rays
      const rayX = Math.cos(angle) * 8;
      const rayY = Math.sin(angle) * 8;
      line(k, -rayX, -rayY, rayX, rayY, "#ffb703", 1.6);
    }
    circle(k, 0, 0, 5.8, INK); // a dark ring separates the rays from the sun
    circle(k, 0, 0, 4.6, YELLOW);
  }
  k.popTransform();
}

function drawCloud(k, color) {
  circle(k, -3.5, -1, 3.5, color);
  circle(k, 1, -3.5, 4.5, color);
  circle(k, 5, -0.5, 3, color);
  box(k, -3.5, -2, 8.5, 4.5, color);
}

// The ompreng: a steel lunch tray with compartments.
function drawTray(k, x, y) {
  box(k, x - 11, y - 8, 22, 17, "#7f86a3", 3.5);
  box(k, x - 11, y - 9, 22, 16, "#dfe6f5", 3.5);
  box(k, x - 9, y - 7, 8, 5, "#aab2cc", 1.5);
  box(k, x + 1, y - 7, 8, 5, "#aab2cc", 1.5);
  box(k, x - 9, y, 18, 5, "#aab2cc", 1.5);
}

function drawCheck(k, x, y, color) {
  line(k, x - 3, y, x - 0.7, y + 2.5, color, 1.8);
  line(k, x - 0.9, y + 2.5, x + 3.5, y - 2.8, color, 1.8);
}

// direction: -1 points left, 1 points right.
function drawArrow(k, x, y, size, direction, color) {
  const tip = x + size * direction;
  const back = x - size * 0.6 * direction;
  triangle(k, [tip, y], [back, y - size], [back, y + size], color);
}

// Two triangles on top of each other make a star with six points.
function drawStar(k, x, y, size, angle) {
  k.pushTransform();
  k.pushTranslate(x, y);
  k.pushRotate(angle);
  const wide = size * 0.87;
  triangle(k, [0, -size], [wide, size / 2], [-wide, size / 2], YELLOW);
  triangle(k, [0, size], [wide, -size / 2], [-wide, -size / 2], YELLOW);
  k.popTransform();
}

// ---------- Helpers ----------

function carY(config) {
  return config.screenHeight * config.carScreenShare;
}

// Goes from 0 to 1, but passes 1 a little and comes back. This makes things "pop".
function popOut(progress) {
  const left = Math.min(1, progress) - 1;
  return 1 + 2.4 * left ** 3 + 1.4 * left ** 2;
}

function box(k, x, y, width, height, color, radius = 0, opacity = 1) {
  k.drawRect({ pos: k.vec2(x, y), width, height, radius, color: k.Color.fromHex(color), opacity });
}

function circle(k, x, y, radius, color) {
  k.drawCircle({ pos: k.vec2(x, y), radius, color: k.Color.fromHex(color) });
}

function oval(k, x, y, radiusX, radiusY, color) {
  k.drawEllipse({ pos: k.vec2(x, y), radiusX, radiusY, color: k.Color.fromHex(color) });
}

function line(k, x1, y1, x2, y2, color, width) {
  k.drawLine({ p1: k.vec2(x1, y1), p2: k.vec2(x2, y2), width, color: k.Color.fromHex(color) });
}

function triangle(k, a, b, c, color) {
  k.drawTriangle({ p1: k.vec2(...a), p2: k.vec2(...b), p3: k.vec2(...c), color: k.Color.fromHex(color) });
}

// A darker copy underneath makes the letters look thick.
function writeRaised(k, text, x, y, size, color, sideColor) {
  write(k, text, x, y + 2.5, size, "center", sideColor);
  write(k, text, x, y, size, "center", color);
}

function write(k, text, x, y, size, anchor = "center", color = WHITE, opacity = 1) {
  k.drawText({ text, size, font: "game", pos: k.vec2(x, y), anchor, color: k.Color.fromHex(color), opacity });
}
