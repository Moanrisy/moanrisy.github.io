// Home, seen from the side: the house, the stall, the pier and your boat.
import { drawArt } from "../art/load-art.js";
import { box, mix, noise, rain, rgb } from "./paint.js";
import { dayLook, secondsAt } from "./sky.js";

export function harbourLayout(screen) {
  const ground = Math.round(screen.height * 0.5);
  return { ground, water: ground + 14, boat: { x: 134, y: ground + 24 } };
}

export function drawHarbour(k, save, config, screen, time) {
  const look = dayLook(k, secondsAt(save.isEvening ? "sore" : "pagi", config), save.weather, config);
  const { ground, water, boat } = harbourLayout(screen);

  drawSky(k, look, screen, water, time, save.isEvening);
  drawFarHills(k, look, water, screen);
  drawSea(k, look, water, screen, time);
  drawLand(k, ground, screen);

  // Village
  drawArt(k, "palm", 15, ground + 3, { frame: time * 1.2 });
  drawArt(k, "house", 47, ground + 5);
  save.graves.slice(-3).forEach((_, index) => drawArt(k, "grave", 12 + index * 17, ground + 27));
  if (save.graves.length === 0) drawArt(k, "crate", 14, ground + 22);
  drawArt(k, "cat", 70, ground + 20, { frame: time * 1.5 });
  drawPier(k, ground, screen);
  drawArt(k, "barrel", 92, ground + 6);
  drawArt(k, "lamp", 102, ground + 7);

  // Beach. Short phones have less beach, so everything is measured from the menu at the bottom.
  const beach = screen.height - 66;
  if (beach - ground > 105) drawArt(k, "palm", 74, ground + 88, { frame: time + 1 });
  drawArt(k, "stall", 32, beach - 9);
  drawArt(k, "crate", 62, beach - 6);
  drawArt(k, "barrel", 12, beach - 2);

  // Your boat waits at the pier
  const bob = Math.sin(time * 1.6) * 1.2;
  drawArt(k, `boat-side-big-${save.upgrades.engine}`, boat.x, boat.y + bob);
  if (save.fisher) drawArt(k, "fisher-idle", boat.x + 8, boat.y + bob - 15, { frame: time * 1.6 });
  box(k, 92, boat.y - 5, screen.width - 92, screen.height, look.isNight ? "#1c3f78" : "#2b8ec4", 0.45);

  if (save.isEvening) glow(k, 102, ground - 17, 26);
  box(k, 0, 0, screen.width, screen.height, look.shade, look.darkness);
  if (save.weather === "hujan") rain(k, screen, time);
}

function drawSky(k, look, screen, horizon, time, isEvening) {
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    box(k, 0, (horizon / steps) * i, screen.width, horizon / steps + 1, mix(k, look.top, look.low, i / (steps - 1)));
  }
  drawArt(k, "sun", 140, isEvening ? horizon - 14 : horizon - 88, { anchor: "center" });
  for (let i = 0; i < 4; i++) {
    const x = ((noise(i, 5) * 260 + time * (2 + i * 0.7)) % 260) - 40;
    drawArt(k, "cloud", x, 40 + i * 21, { frame: i, opacity: 0.85 });
  }
}

function drawFarHills(k, look, horizon, screen) {
  for (let x = 0; x < screen.width; x += 3) {
    const height = 15 + Math.sin(x * 0.045) * 8 + Math.sin(x * 0.11 + 2) * 4;
    box(k, x, horizon - height, 3, height, mix(k, "#4b8f8c", look.low, 0.45));
  }
}

function drawSea(k, look, top, screen, time) {
  box(k, 0, top, screen.width, screen.height - top, mix(k, "#4fc0dc", look.low, 0.1));
  box(k, 0, top + 30, screen.width, screen.height, "#2b8ec4");
  for (let i = 0; i < 26; i++) {
    const y = top + 5 + noise(i, 8) * (screen.height - top);
    const x = 84 + noise(i, 9) * 100 + Math.sin(time + i) * 3;
    drawArt(k, "wave", x, y, { frame: time * 1.5 + i });
  }
}

function drawLand(k, ground, screen) {
  for (let y = ground; y < screen.height; y += 2) {
    // The beach goes a little left and right, like a real coast.
    const edge = 88 + Math.sin(y * 0.09) * 5 - (y - ground) * 0.1;
    box(k, 0, y, edge + 3, 2, "#d9f4ee");
    box(k, 0, y, edge, 2, "#dcb878");
    box(k, 0, y, edge - 4, 2, "#f3d9a0");
    if (y < ground + 30) box(k, 0, y, Math.min(edge - 9, 84 - (y - ground) * 0.35), 2, y < ground + 3 ? "#a8d84e" : "#5caa3c");
  }
  // Shells and small stones in the sand
  for (let i = 0; i < 40; i++) {
    const y = ground + 36 + noise(i, 12) * (screen.height - ground - 40);
    box(k, noise(i, 11) * 66, y, i % 4 ? 1 : 2, 1, i % 3 ? "#dcb878" : "#fff8e7");
  }
  for (let i = 0; i < 26; i++) {
    const x = noise(i, 3) * 72;
    const y = ground + 5 + noise(i, 4) * 22;
    box(k, x, y, 1, 2, i % 3 ? "#a8d84e" : "#2f7544");
  }
}

function drawPier(k, ground, screen) {
  const y = ground + 6;
  for (const x of [94, 118, 142, 166]) {
    box(k, x, y, 4, 30, "#2a1f3d");
    box(k, x + 1, y, 2, 29, "#5b3423");
  }
  box(k, 80, y - 1, screen.width, 7, "#2a1f3d");
  box(k, 81, y, screen.width, 3, "#e3b06f");
  box(k, 81, y + 3, screen.width, 2, "#8a5232");
  for (let x = 88; x < screen.width; x += 9) box(k, x, y, 1, 5, "#5b3423");
}

export function glow(k, x, y, radius) {
  // Many faint circles on top of each other look like one soft light.
  for (let part = 1; part > 0; part -= 0.1) {
    k.drawCircle({ pos: k.vec2(x, y), radius: radius * part, color: rgb(k, "#ffd452"), opacity: 0.04 });
  }
}
