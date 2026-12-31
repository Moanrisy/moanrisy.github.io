// The storm clouds. They always come from the top of the screen, because that is the open sea.
import { drawArt } from "../art/load-art.js";
import { isStormy, secondsToStorm } from "../rules/storm.js";
import { box, noise, rain, rgb } from "./paint.js";

// Seen from above. The edge of the clouds is where the danger really is, once it is on the screen.
export function drawStormOverSea(k, save, camera, config, screen, time) {
  if (!isStormy(save)) return;
  drawClouds(k, Math.max(save.trip.storm.y - camera.y, peek(save, config)), screen, time);
}

// Seen from the side, the clouds come down from the sky while time runs out.
export function drawStormInSky(k, save, config, surface, screen, time) {
  if (!isStormy(save)) return;
  const closeness = 1 - Math.min(1, secondsToStorm(save, config) / config.storm.headStart);
  drawClouds(k, 42 + closeness * (surface - 52), screen, time);
}

// Far away, the clouds still look over the top edge, so you never forget them.
function peek(save, config) {
  const closeness = 1 - Math.min(1, secondsToStorm(save, config) / config.storm.headStart);
  return 40 + closeness * 22;
}

export function drawClouds(k, edge, screen, time) {
  box(k, 0, 0, screen.width, screen.height, "#141d3a", 0.32);
  box(k, 0, 0, screen.width, Math.max(0, edge - 12), "#2c3150", 0.93);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 9; i++) {
      const x = i * 26 - 12 + row * 13 + Math.sin(time * 0.9 + i * 2 + row) * 5;
      const y = edge - 7 + row * 7 + noise(i, row) * 6 + Math.sin(time * 1.3 + i) * 2;
      drawArt(k, "cloud", x, y, { frame: i, scale: 1.25, tint: row ? "#59608a" : "#3d4468" });
    }
  }
  drawLightning(k, edge, screen, time);
  rain(k, screen, time);
}

// One soft flash every 3 seconds. Quick or bright flashing is unpleasant, and can make people ill.
function drawLightning(k, edge, screen, time) {
  const turn = Math.floor(time / 3);
  const age = time - turn * 3;
  if (age > 0.3) return;
  const fade = 1 - age / 0.3;
  box(k, 0, 0, screen.width, screen.height, "#cfe6ff", 0.13 * fade);
  let from = k.vec2(20 + noise(turn, 1) * (screen.width - 40), edge - 4);
  for (let i = 0; i < 4; i++) {
    const to = k.vec2(from.x + (noise(turn, i + 2) - 0.5) * 22, from.y + 10);
    k.drawLine({ p1: from, p2: to, width: 1.6, color: rgb(k, "#fff3b0"), opacity: fade });
    from = to;
  }
}
