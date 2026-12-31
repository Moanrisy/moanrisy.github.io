// Fishing, seen from the side: sky, boat, line, and shadows in the water.
import { drawArt, drawGlow, sizeOf } from "../art/load-art.js";
import { FISH_BY_ID } from "../data/fish.js";
import { areaAt } from "../rules/sea.js";
import { isOld } from "../rules/home.js";
import { drawDangerFromSide } from "./dangers.js";
import { drawMinigame } from "./minigame-view.js";
import { box, mix, noise, rain } from "./paint.js";
import { dayLook } from "./sky.js";
import { drawClouds, drawStormInSky } from "./storm.js";

const DEPTHS = {
  pantai: ["#5cc9de", "#2b8ec4"],
  karang: ["#43b5d6", "#2574b0"],
  lepas: ["#318cc4", "#1f4f8c"],
  dalam: ["#2a68a8", "#142a5c"],
};

const BOAT_X = 52;
const NEAREST_X = 112; // where the shortest throw lands
const LONGEST_THROW = 175; // and how much farther the longest one goes
const BELOW_WATER = 78; // room at the bottom for the sea floor and the buttons

const farToX = (far) => NEAREST_X + far * LONGEST_THROW;

// 1 is the normal size. A smaller number shows more of the sea.
export function fishingZoom(session, screen) {
  const far = session.phase === "charging" ? session.power : session.hook?.far ?? 0;
  if (session.phase === "reeling" || session.phase === "result") return 1; // the fish is pulled close
  return Math.min(1, screen.width / (farToX(far) + 34));
}

export function drawFishing(k, save, session, config, screen, time, view) {
  const surface = Math.round(screen.height * 0.36);
  const area = areaAt(save.trip.y, config).id;
  const look = dayLook(k, save.trip.seconds, save.weather, config);

  drawSky(k, look, surface, screen, time);
  drawWater(k, area, surface, screen, time);
  drawSeabed(k, area, screen, time);

  // From here to popTransform, everything becomes smaller when the camera zooms out.
  // The line where the water begins stays at the same height, and deep always means deep on the screen.
  const { zoom } = view;
  const sea = {
    width: screen.width / zoom,
    yOf: (depth) => surface + (10 + depth * (screen.height - surface - BELOW_WATER)) / zoom,
  };
  k.pushTransform();
  k.pushTranslate(0, surface * (1 - zoom));
  k.pushScale(zoom, zoom);
  drawShadows(k, session, sea, time);

  const bob = Math.sin(time * 1.7) * 1.5;
  drawArt(k, `boat-side-big-${save.upgrades.engine}`, BOAT_X, surface + 11 + bob);
  drawAnchorRope(k, surface, sea, bob);
  drawFisherAndLine(k, session, surface, bob, time, sea, config, isOld(save.fisher, config) ? "-old" : "");
  drawWaveLine(k, surface, sea, time, area);
  k.popTransform();

  box(k, 0, 0, screen.width, screen.height, look.shade, look.darkness);
  if (look.isNight) drawGlow(k, (BOAT_X + 10) * zoom, surface - 14 * zoom, 40 * zoom);
  if (save.weather === "hujan") rain(k, { width: screen.width, height: surface }, time);

  drawDangerFromSide(k, save.trip, config, surface, screen, time);
  drawStormInSky(k, save, config, surface, screen, time);

  if (session.phase === "bite") drawAlert(k, surface, zoom, session);
  if (session.phase === "charging") drawPower(k, surface, session.power, zoom);
  if (session.phase === "reeling") drawMinigame(k, session.game, surface, screen, time);
}

// The empty boat, after the fisher is gone.
export function drawLostAtSea(k, save, config, screen, time) {
  const surface = Math.round(screen.height * 0.36);
  const look = dayLook(k, config.secondsPerTime * 2.9, "cerah", config);
  drawSky(k, look, surface, screen, time);
  drawWater(k, "dalam", surface, screen, time);
  drawArt(k, `boat-side-big-${save.upgrades.engine}`, 90, surface + 11 + Math.sin(time * 1.2) * 2, { angle: Math.sin(time * 0.9) * 3 });
  drawWaveLine(k, surface, screen, time, "dalam");
  box(k, 0, 0, screen.width, screen.height, look.shade, 0.35);
  if (save.graves.at(-1)?.cause === "storm") drawClouds(k, 74, screen, time);
}

function drawSky(k, look, surface, screen, time) {
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    box(k, 0, (surface / steps) * i, screen.width, surface / steps + 1, mix(k, look.top, look.low, i / (steps - 1)));
  }
  if (look.isNight) {
    for (let i = 0; i < 24; i++) {
      const twinkle = 0.5 + Math.sin(time * 2 + i * 7) * 0.4;
      box(k, noise(i, 1) * screen.width, noise(i, 2) * surface * 0.8, 1, 1, "#fff8e7", twinkle);
    }
  }
  drawArt(k, look.isNight ? "moon" : "sun", 146, 56, { anchor: "center" });
  for (let i = 0; i < 3; i++) {
    const x = ((noise(i, 5) * 260 + time * (2 + i)) % 260) - 40;
    drawArt(k, "cloud", x, 58 + i * 16, { frame: i, opacity: 0.8 });
  }
  if (!look.isNight) {
    const x = ((time * 14) % 300) - 60;
    drawArt(k, "gull", x, 66 + Math.sin(time) * 6, { frame: time * 4 });
    drawArt(k, "gull", x - 16, 73 + Math.sin(time + 1) * 5, { frame: time * 4 + 1 });
  }
}

function drawWater(k, area, surface, screen, time) {
  const [top, bottom] = DEPTHS[area];
  const steps = 16;
  const height = (screen.height - surface) / steps;
  for (let i = 0; i < steps; i++) {
    box(k, 0, surface + i * height, screen.width, height + 1, mix(k, top, bottom, i / (steps - 1)));
  }
  // Soft light beams
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 48 + Math.sin(time * 0.3 + i) * 10;
    k.drawPolygon({
      pts: [k.vec2(x, surface), k.vec2(x + 12, surface), k.vec2(x - 14, screen.height), k.vec2(x - 44, screen.height)],
      color: k.Color.fromHex("#fff8e7"),
      opacity: 0.05,
    });
  }
  for (let i = 0; i < 9; i++) {
    const travel = (noise(i, 3) + time * (0.04 + noise(i, 4) * 0.05)) % 1;
    const y = screen.height - travel * (screen.height - surface);
    drawArt(k, "bubble", noise(i, 6) * screen.width + Math.sin(time * 2 + i) * 3, y, { opacity: 0.5 });
  }
}

function drawSeabed(k, area, screen, time) {
  if (area === "lepas" || area === "dalam") return; // too deep to see the bottom
  const floor = screen.height - 52;
  for (let x = 0; x < screen.width; x += 3) {
    const y = floor + Math.sin(x * 0.06) * 4;
    box(k, x, y, 3, screen.height - y, "#c9a86b");
    box(k, x, y, 3, 2, "#f3d9a0");
  }
  const count = area === "karang" ? 7 : 2;
  for (let i = 0; i < count; i++) {
    const x = 12 + i * (area === "karang" ? 26 : 110);
    drawArt(k, "coral", x, floor + 6, { frame: i });
  }
  drawArt(k, "sea-rock", 78, floor + 8);
  for (const x of [32, 104, 160]) drawArt(k, "seaweed", x, floor + 7, { frame: time * 1.3 + x });
}

// You see how big a fish is, but not which one, so every catch is a surprise.
function drawShadows(k, session, sea, time) {
  session.swarm?.forEach((one, i) => {
    if (one === session.biter && session.phase === "reeling") return; // this one is on the line
    const y = sea.yOf(one.depth) + (one.isCurious ? 0 : Math.sin(time * 0.8 + i * 2) * 3);
    const speed = one.isCurious ? 9 : 4;
    const name = `shadow-${FISH_BY_ID[one.fishId].shadow}`;
    drawArt(k, name, farToX(one.far), y, { frame: time * speed + i, flipX: one.direction > 0, anchor: "center", opacity: one.isCurious ? 0.75 : 0.5 });
  });
}

function drawAnchorRope(k, surface, sea, bob) {
  const bottom = sea.yOf(1) + 12;
  k.drawLine({ p1: k.vec2(16, surface + 2 + bob), p2: k.vec2(13, bottom - 12), width: 1, color: k.Color.fromHex("#e3b06f") });
  drawArt(k, "anchor-water", 13, bottom);
}

function drawWaveLine(k, surface, screen, time, area) {
  for (let x = 0; x < screen.width; x += 3) {
    const y = surface + Math.sin(x * 0.09 + time * 1.8) * 1.6;
    box(k, x, y, 3, 1.4, "#d9f4ee");
    box(k, x, y + 1.4, 3, 12, DEPTHS[area][0], 0.45);
  }
}

// ---------- Fisher, rod and line ----------

// hands and tip (of the rod) are measured from the fisher's feet.
const POSES = {
  ready: { sprite: "fisher-idle", speed: 1.6, hands: [5, -11], tip: [31, -24] },
  waiting: { sprite: "fisher-idle", speed: 1.6, hands: [5, -11], tip: [31, -24] },
  bite: { sprite: "fisher-idle", speed: 6, hands: [5, -11], tip: [31, -15] },
  reeling: { sprite: "fisher-reel", speed: 5, hands: [4, -13], tip: [25, -30] },
  result: { sprite: "fisher-cheer", speed: 5 },
};
const CAST_BACK = { hands: [-10, -16], tip: [-22, -38] };
const CAST_FORWARD = { hands: [9, -15], tip: [34, -22] };

function drawFisherAndLine(k, session, surface, bob, time, sea, config, look) {
  const feet = { x: BOAT_X + 8, y: surface - 4 + bob };
  const isCasting = session.phase === "waiting" && session.seconds < config.fishing.castSeconds;
  const castPart = Math.min(1, session.seconds / config.fishing.castSeconds);
  const isBack = session.phase === "charging"; // hold the rod back until the finger lifts
  const pose = isBack ? CAST_BACK : isCasting ? CAST_FORWARD : POSES[session.phase];
  if (isBack || isCasting) drawArt(k, `fisher-cast${look}`, feet.x, feet.y, { frame: isBack ? 0 : 1 });
  else drawArt(k, pose.sprite + look, feet.x, feet.y, { frame: time * pose.speed });
  if (!pose.tip) return;

  // The rod: a thick part near the hands and a thin, bending top.
  const hands = k.vec2(feet.x + pose.hands[0], feet.y + pose.hands[1]);
  const shake = session.phase === "reeling" ? Math.sin(time * 30) * 1.2 : 0;
  const tip = k.vec2(feet.x + pose.tip[0] + shake, feet.y + pose.tip[1]);
  const middle = k.vec2((hands.x + tip.x) / 2, (hands.y + tip.y) / 2 - (session.phase === "reeling" ? 5 : 1));
  k.drawLine({ p1: hands, p2: middle, width: 1.8, color: k.Color.fromHex("#5b3423") });
  k.drawLine({ p1: middle, p2: tip, width: 1.1, color: k.Color.fromHex("#8a5232") });
  if (session.phase === "ready" || isBack) return;

  const water = { x: farToX(session.hook?.far ?? 0), y: surface };
  if (isCasting) {
    const fly = castPart;
    const x = tip.x + (water.x - tip.x) * fly;
    const y = tip.y + (water.y - tip.y) * fly - Math.sin(fly * Math.PI) * (26 + session.hook.far * 40);
    line(k, tip, k.vec2(x, y));
    drawArt(k, "bobber", x, y, { anchor: "center" });
    return;
  }

  if (session.phase === "reeling") {
    const fishY = surface + 50 + (1 - session.game.progress) * 55;
    const fishX = 106 + Math.sin(time * 4) * 7;
    line(k, tip, k.vec2(fishX - 8, fishY));
    const shadow = `shadow-${FISH_BY_ID[session.fishId].shadow}`;
    // Hang the shadow by its mouth, so a big fish does not cover the hook.
    drawArt(k, shadow, fishX - 8 + sizeOf(shadow).width / 2, fishY, { frame: time * 9, anchor: "center", opacity: 0.75 });
    return;
  }

  const isBite = session.phase === "bite";
  const dip = isBite ? 5 + Math.sin(time * 22) * 2.5 : Math.sin(time * 2.2) * 1.2;
  const end = k.vec2(water.x, water.y + dip);
  line(k, tip, end);
  const hookY = sea.yOf(session.hook.depth);
  k.drawLine({ p1: end, p2: k.vec2(water.x, hookY), width: 0.8, color: k.Color.fromHex("#fff8e7"), opacity: 0.6 });
  drawArt(k, "hook", water.x + 1, hookY + 6);
  drawArt(k, "bobber", end.x, end.y, { anchor: "center" });
  if (isBite || session.seconds < config.fishing.castSeconds + 0.4) drawArt(k, "splash", water.x, surface + 3, { frame: time * 8 });
}

function line(k, from, to) {
  const middle = k.vec2((from.x + to.x) / 2, (from.y + to.y) / 2 + 4);
  const colour = k.Color.fromHex("#fff8e7");
  k.drawLine({ p1: from, p2: middle, width: 0.7, color: colour, opacity: 0.9 });
  k.drawLine({ p1: middle, p2: to, width: 0.7, color: colour, opacity: 0.9 });
}

function drawPower(k, surface, power, zoom) {
  const x = 12;
  const y = surface - 62 * zoom;
  box(k, x - 1, y - 1, 82, 9, "#2a1f3d");
  box(k, x, y, 80, 7, "#fff8e7", 0.25);
  box(k, x, y, 80 * power, 7, mix(k, "#a8d84e", "#ff9d3c", power));
  for (const part of [0.25, 0.5, 0.75]) box(k, x + 80 * part, y, 1, 7, "#2a1f3d", 0.5);
}

function drawAlert(k, surface, zoom, session) {
  const pop = Math.min(1, session.seconds / 0.12);
  drawArt(k, "alert", (BOAT_X + 8) * zoom, surface - 32 * zoom, { scale: 1 + (1 - pop) * 1.5 + Math.sin(session.seconds * 18) * 0.08 });
}
