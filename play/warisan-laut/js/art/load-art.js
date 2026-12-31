// Turns the text pictures into real pictures, for KAPLAY and for the HTML buttons.
import { PALETTE } from "./palette.js";
import { WORLD_SPRITES } from "./world-sprites.js";
import { FISHING_SPRITES } from "./fishing-sprites.js";

const ALL_SPRITES = { ...WORLD_SPRITES, ...FISHING_SPRITES };

// The stripe on the boat gets a new colour with every engine upgrade.
const BOAT_COLOURS = [
  { r: "#d9483b", R: "#9c2c3a" },
  { r: "#2b8ec4", R: "#1c3f78" },
  { r: "#5caa3c", R: "#2f7544" },
  { r: "#ffd452", R: "#e0a126" },
];

const sizes = {};

export function sizeOf(name) {
  return sizes[name];
}

// Paints all frames next to each other in one picture.
function paint(frames, colours) {
  const grids = frames.map((text) => text.trim().split(/\s+/));
  const width = grids[0][0].length;
  const height = grids[0].length;
  const canvas = document.createElement("canvas");
  canvas.width = width * grids.length;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  grids.forEach((rows, frame) => {
    rows.forEach((row, y) => {
      [...row].forEach((letter, x) => {
        const colour = colours[letter];
        if (!colour) return;
        pen.fillStyle = colour;
        pen.fillRect(frame * width + x, y, 1, 1);
      });
    });
  });
  return { canvas, width, height, frames: grids.length };
}

export function loadArt(k) {
  for (const [name, frames] of Object.entries(ALL_SPRITES)) {
    if (name.startsWith("icon-")) continue; // icons are only used in HTML
    const isBoat = name.startsWith("boat-");
    const versions = isBoat ? BOAT_COLOURS : [null];
    versions.forEach((boatColours, level) => {
      const picture = paint(frames, { ...PALETTE, ...boatColours });
      const fullName = isBoat ? `${name}-${level}` : name;
      sizes[fullName] = { width: picture.width, height: picture.height, frames: picture.frames };
      k.loadSprite(fullName, picture.canvas.toDataURL(), { sliceX: picture.frames });
    });
  }
}

// Draws a sprite. `x, y` is the middle of its bottom edge, because most things stand on something.
export function drawArt(k, name, x, y, { frame = 0, flipX = false, anchor = "bot", scale = 1, opacity = 1, angle = 0 } = {}) {
  const size = sizes[name];
  k.drawSprite({
    sprite: name,
    frame: Math.floor(frame) % size.frames,
    pos: k.vec2(x, y),
    anchor,
    flipX,
    scale,
    opacity,
    angle,
  });
}

const pictureUrls = {};

// A picture address for an HTML <img>.
export function pictureUrl(name) {
  pictureUrls[name] ??= paint(ALL_SPRITES[name].slice(0, 1), PALETTE).canvas.toDataURL();
  return pictureUrls[name];
}
