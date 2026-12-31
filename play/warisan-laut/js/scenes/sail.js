// The sea from above. The camera follows the boat.
import { drawArt, drawGlow } from "../art/load-art.js";
import { drawShipFromAbove, drawWaterInBoat, drawWhirl } from "./dangers.js";
import { box, mix, noise, rain } from "./paint.js";
import { dayLook } from "./sky.js";
import { drawStormOverSea } from "./storm.js";

// Deeper water is darker, so you can see that you enter a new area.
const WATER = { pantai: "#4fc0dc", karang: "#35a5cf", lepas: "#2b7fb8", dalam: "#235593" };

export function cameraFor(trip, config, screen) {
  return {
    x: clamp(trip.x - screen.width / 2, 0, config.world.width - screen.width),
    y: clamp(trip.y - screen.height * 0.5, 0, config.world.height - screen.height),
  };
}

export function drawSail(k, save, config, screen, time, view) {
  const { trip } = save;
  const { camera } = view;
  const look = dayLook(k, trip.seconds, save.weather, config);

  k.pushTransform();
  k.pushTranslate(-camera.x, -camera.y);
  drawWater(k, config, screen, camera, time);
  drawCoast(k, config, screen, camera, time);
  drawWhirl(k, trip, config, time);
  for (const spot of trip.spots) if (isVisible(spot, camera, screen)) drawSpot(k, spot, time);
  if (view.sailTarget) drawTarget(k, view.isGoingHome ? view.sailTarget : justAhead(trip, view.sailTarget), time);

  // Things that are lower on the screen are closer to us, so they are drawn later.
  const things = config.islands.map((island) => ({ y: island.y + island.radius, draw: () => drawIsland(k, island) }));
  things.push({ y: trip.y + 6, draw: () => drawBoat(k, save, time, view) });
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();

  box(k, camera.x, camera.y, screen.width, screen.height, look.shade, look.darkness);
  // Dangers are drawn over the darkness of the night, because you must always see them.
  drawShipFromAbove(k, trip, config, time);
  drawWaterInBoat(k, trip, time);
  if (look.isNight) {
    drawGlow(k, trip.x, trip.y, 34);
    drawGlow(k, config.harbour.x + 30, config.harbour.y + 10, 26);
    for (const spot of trip.spots) if (spot.stock > 0 && isVisible(spot, camera, screen)) drawGlow(k, spot.x, spot.y, 12);
  }
  k.popTransform();
  if (save.weather === "hujan") rain(k, screen, time);
  drawStormOverSea(k, save, camera, config, screen, time);
}

function isVisible(place, camera, screen, extra = 50) {
  return place.x > camera.x - extra && place.x < camera.x + screen.width + extra &&
    place.y > camera.y - extra && place.y < camera.y + screen.height + extra;
}

// ---------- Water ----------

function waterColour(k, y, config) {
  const fromHome = config.harbour.y - y;
  const index = Math.max(0, config.areas.findIndex((area) => fromHome < area.to));
  const area = fromHome >= config.areas.at(-1).to ? config.areas.at(-1) : config.areas[index];
  const next = config.areas[config.areas.indexOf(area) + 1];
  // Near the border the two colours mix, so there is no hard line.
  const part = next ? Math.max(0, 1 - (area.to - fromHome) / 60) : 0;
  return mix(k, WATER[area.id], WATER[next?.id ?? area.id], part);
}

function drawWater(k, config, screen, camera, time) {
  const strip = 8;
  for (let y = Math.floor(camera.y / strip) * strip; y < camera.y + screen.height; y += strip) {
    box(k, camera.x - 1, y, screen.width + 2, strip + 0.5, waterColour(k, y, config));
  }
  const cell = 27;
  for (let row = Math.floor(camera.y / cell); row * cell < camera.y + screen.height + cell; row++) {
    for (let column = Math.floor(camera.x / cell); column * cell < camera.x + screen.width + cell; column++) {
      const chance = noise(column, row);
      if (chance < 0.45) continue;
      // Every wave appears and disappears at its own moment.
      const wave = Math.sin(time * 0.9 + chance * 40);
      if (wave < 0) continue;
      const x = column * cell + noise(row, column) * 20 + Math.sin(time * 0.6 + row) * 2;
      drawArt(k, "wave", x, row * cell + chance * 18, { frame: time * 1.3 + chance * 9, opacity: wave * 0.8 });
    }
  }
}

function drawCoast(k, config, screen, camera, time) {
  const shore = config.shoreY + 8;
  if (camera.y + screen.height < shore - 12) return;
  const { harbour } = config;
  for (let x = Math.floor(camera.x / 3) * 3; x < camera.x + screen.width; x += 3) {
    const edge = shore + Math.sin(x * 0.05) * 4 + Math.sin(x * 0.017) * 5;
    const foam = 3 + Math.sin(time * 1.4 + x * 0.08) * 1.5;
    box(k, x, edge - foam, 3.2, foam + 1, "#d9f4ee");
    box(k, x, edge, 3.2, 110, "#dcb878");
    box(k, x, edge + 3, 3.2, 110, "#f3d9a0");
    box(k, x, edge + 24 + noise(x, 1) * 2, 3.2, 90, "#5caa3c");
  }
  drawArt(k, "pier-top", harbour.x + 26, shore + 14);
  for (const [name, x, y] of [
    ["palm-top", -92, 40], ["house-top", -40, 62], ["bush", -8, 46], ["palm-top", 66, 44],
    ["bush", 90, 48], ["house-top", 122, 66], ["palm-top", 170, 42], ["palm-top", -160, 46], ["bush", -190, 40],
  ]) drawArt(k, name, harbour.x + x, shore + y);
}

// ---------- Things in the sea ----------

function drawIsland(k, island) {
  const name = island.kind === "rock" ? "rock" : `island-${island.kind}`;
  drawArt(k, name, island.x, island.y, { anchor: "center" });
}

function drawSpot(k, spot, time) {
  if (spot.stock <= 0) return;
  // Darker water and small shadows show that fish are here.
  k.drawEllipse({ pos: k.vec2(spot.x, spot.y), radiusX: 24, radiusY: 17, color: k.Color.fromHex("#1c3f78"), opacity: 0.16 });
  for (let i = 0; i < 3; i++) {
    const angle = time * 0.7 + (i * Math.PI * 2) / 3;
    drawArt(k, "shadow-small", spot.x + Math.cos(angle) * 14, spot.y + Math.sin(angle) * 8, {
      anchor: "center", frame: time * 5 + i, flipX: Math.sin(angle) < 0, opacity: 0.4, scale: 0.7,
    });
  }
  const speed = { gelembung: 5, lompat: 6, burung: 5 }[spot.sign];
  const lift = spot.sign === "burung" ? 10 : 2;
  drawArt(k, `hint-${spot.sign}`, spot.x, spot.y - lift, { anchor: "center", frame: time * speed + spot.x });
}

// While you steer, the ring shows where the boat is going, because your finger is behind it.
function justAhead(trip, target) {
  const way = { x: target.x - trip.x, y: target.y - trip.y };
  const part = 28 / Math.hypot(way.x, way.y);
  return { x: trip.x + way.x * part, y: trip.y + way.y * part };
}

function drawTarget(k, target, time) {
  k.drawCircle({
    pos: k.vec2(target.x, target.y), radius: 6 + Math.sin(time * 8), fill: false,
    outline: { width: 1.2, color: k.Color.fromHex("#fff8e7") }, opacity: 0.75,
  });
}

function drawBoat(k, save, time, view) {
  const { x, y, angle } = save.trip;
  const [name, flipX] = boatPicture(angle);
  if (view.isMoving) {
    for (let i = 1; i <= 3; i++) {
      const back = 7 + i * 6;
      drawArt(k, "wake", x - Math.cos(angle) * back, y + 4 - Math.sin(angle) * back, {
        anchor: "center", frame: time * 6 + i, opacity: 0.8 - i * 0.2,
      });
    }
  }
  const bob = Math.sin(time * 2.4) * 0.8;
  drawArt(k, `${name}-${save.upgrades.engine}`, x, y + bob, { anchor: "center", flipX });
}

// There are 5 pictures. Mirrored, they show all 8 directions.
function boatPicture(angle) {
  const eighth = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return [
    ["boat-side", false], ["boat-down-side", false], ["boat-down", false], ["boat-down-side", true],
    ["boat-side", true], ["boat-up-side", true], ["boat-up", false], ["boat-up-side", false],
  ][eighth];
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
