// Draws the whirlpool, the big ship, the giant squid and the leaking boat. The rules are in rules/.
import { drawArt, drawGlow } from "../art/load-art.js";
import { shipX } from "../rules/night-dangers.js";
import { box, rgb } from "./paint.js";

// ---------- Seen from above. Called inside the camera, so x and y are places on the map ----------

export function drawWhirl(k, trip, config, time) {
  const { danger } = trip;
  if (danger?.kind !== "whirl") return;
  const { radius, eye } = config.dangers.whirl;
  const place = k.vec2(danger.x, danger.y);
  for (const [size, opacity] of [[radius, 0.16], [radius * 0.62, 0.22], [eye, 0.5]]) {
    k.drawCircle({ pos: place, radius: size, color: rgb(k, "#142a5c"), opacity });
  }
  // Foam on three curved arms. The middle turns faster than the outside, like real water.
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 15; i++) {
      const away = eye * 0.35 + ((radius - eye * 0.35) * i) / 15;
      const angle = time * 1.6 + (arm * Math.PI * 2) / 3 + i * 0.36;
      const size = 4 - i * 0.16;
      box(k, danger.x + Math.cos(angle) * away - size / 2, danger.y + Math.sin(angle) * away - 1, size, 2, "#d9f4ee", 0.85 - i * 0.045);
    }
  }
}

export function drawShipFromAbove(k, trip, config, time) {
  const { danger } = trip;
  if (danger?.kind !== "ship" || danger.age === null) return;
  const { halfWidth, halfLength } = config.dangers.ship;
  const x = shipX(danger, config);
  const { y, direction } = danger;
  // Its way, so you can see at once where it is safe.
  const blink = 0.13 + Math.sin(time * 6) * 0.05;
  box(k, 0, y - halfWidth, config.world.width, halfWidth * 2, "#d9483b", blink);
  for (let i = 0; i < 16; i++) box(k, i * 42 + ((time * 40 * direction) % 42), y - 1, 14, 2, "#fff8e7", 0.5);

  const at = (along, across) => k.vec2(x + along * direction, y + across);
  k.drawPolygon({ pts: [at(halfLength, 0), at(halfLength + 110, -26), at(halfLength + 110, 26)], color: rgb(k, "#ffd452"), opacity: 0.2 });
  const hull = (size, colour) => k.drawPolygon({
    pts: [at(halfLength + size, 0), at(halfLength - 18, -halfWidth - size), at(-halfLength - size, -halfWidth - size), at(-halfLength - size, halfWidth + size), at(halfLength - 18, halfWidth + size)],
    color: rgb(k, colour),
  });
  hull(1.5, "#2a1f3d");
  hull(0, "#9c2c3a");
  hull(-2.5, "#6b6480");
  const colours = ["#d9483b", "#2b8ec4", "#e0a126", "#5caa3c"];
  for (let i = 0; i < 8; i++) {
    const left = x + (direction > 0 ? -22 + (i % 4) * 12 : 12 - (i % 4) * 12);
    box(k, left, y - 9 + Math.floor(i / 4) * 9, 11, 8, colours[(i * 3) % 4]);
  }
  const bridge = x - direction * 34;
  box(k, bridge - 6, y - 9, 12, 18, "#fff8e7");
  box(k, bridge - 2 + direction * 4, y - 7, 2, 14, "#2563a0");
  drawGlow(k, x + direction * halfLength, y, 18);
}

export function drawWaterInBoat(k, trip, time) {
  if (!trip.leak) return;
  const { x, y, leak } = trip;
  box(k, x - 13, y + 13, 26, 5, "#2a1f3d");
  box(k, x - 12, y + 14, 24, 3, "#4b3b5c");
  box(k, x - 12, y + 14, 24 * leak.water, 3, leak.water > 0.65 ? "#d9483b" : "#4fc0dc");
  drawArt(k, "splash", x + Math.sin(time * 5) * 5, y + 5, { frame: time * 6, scale: 0.6, opacity: 0.8 });
}

// ---------- Seen from the side, while fishing ----------

export function drawDangerFromSide(k, trip, config, surface, screen, time) {
  const { danger } = trip;
  if (!danger || danger.age === null) return;
  if (danger.kind === "squid") drawSquid(k, danger, config, surface, screen, time);
  if (danger.kind === "ship") drawShipFromSide(k, danger, config, surface, screen, time);
}

function drawSquid(k, danger, config, surface, screen, time) {
  const part = Math.min(1, danger.age / config.dangers.squid.attackSeconds);
  const deep = screen.height + 60;
  const y = deep - (deep - surface - 95) * Math.min(1, part * 1.25);
  const x = 66 + Math.sin(time * 0.8) * 5;
  for (let i = 0; i < 14; i++) {
    const travel = (i / 14 + time * 0.35) % 1;
    drawArt(k, "bubble", 24 + ((i * 37) % 90), screen.height - 60 - travel * (screen.height - surface - 60), { opacity: 0.8 });
  }
  const skin = rgb(k, "#5f3f9c");
  const opacity = 0.45 + part * 0.5;
  // The arms reach up. In the last seconds they hold the boat.
  const reach = Math.max(0, (part - 0.55) / 0.45);
  for (let arm = 0; arm < 5; arm++) {
    const from = { x: x - 28 + arm * 14, y: y - 8 };
    const to = { x: 8 + arm * 23 + Math.sin(time * 2 + arm) * 4, y: y - 30 - (y - 30 - surface + 14) * reach };
    for (let i = 0; i <= 16; i++) {
      const along = i / 16;
      const wave = Math.sin(time * 3 + arm * 1.7 + along * 6) * 5 * (1 - along * 0.5);
      k.drawCircle({ pos: k.vec2(from.x + (to.x - from.x) * along + wave, from.y + (to.y - from.y) * along), radius: 5 - along * 3, color: skin, opacity });
    }
  }
  k.drawEllipse({ pos: k.vec2(x, y + 28), radiusX: 36, radiusY: 46, color: skin, opacity });
  k.drawEllipse({ pos: k.vec2(x, y + 60), radiusX: 26, radiusY: 40, color: rgb(k, "#4b3b8c"), opacity });
  for (const side of [-1, 1]) {
    k.drawCircle({ pos: k.vec2(x + side * 16, y + 12), radius: 7, color: rgb(k, "#ffd452"), opacity: 0.4 + part * 0.6 });
    box(k, x + side * 16 - 1.5, y + 7, 3, 10, "#2a1f3d", 0.4 + part * 0.6);
  }
}

function drawShipFromSide(k, danger, config, surface, screen, time) {
  const left = config.dangers.ship.warnSeconds - danger.age;
  if (left < -1) return;
  // First only its light, then the ship itself. It always comes from the right, away from the engine.
  const bow = 112 + Math.max(0, left) * 34;
  drawGlow(k, Math.min(screen.width - 4, bow), surface - 34, 26 + Math.sin(time * 5) * 3);
  if (bow > screen.width + 10) return;
  k.drawPolygon({
    pts: [k.vec2(bow, surface - 40), k.vec2(bow + 170, surface - 40), k.vec2(bow + 170, surface + 16), k.vec2(bow + 22, surface + 16)],
    color: rgb(k, "#9c2c3a"),
  });
  box(k, bow, surface - 42, 170, 4, "#fff8e7");
  const colours = ["#2b8ec4", "#e0a126", "#5caa3c", "#d9483b"];
  for (let i = 0; i < 6; i++) box(k, bow + 26 + (i % 3) * 25, surface - 56 - Math.floor(i / 3) * 14, 24, 13, colours[i % 4]);
}
