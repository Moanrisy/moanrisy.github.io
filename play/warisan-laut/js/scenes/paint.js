// Small drawing helpers that every scene uses.

export function box(k, x, y, width, height, colour, opacity = 1) {
  k.drawRect({ pos: k.vec2(x, y), width, height, color: rgb(k, colour), opacity });
}

const colours = new Map();

// Reading a colour text is slow, and we need hundreds per frame. So we remember each one.
export function rgb(k, colour) {
  if (typeof colour !== "string") return colour;
  if (!colours.has(colour)) colours.set(colour, k.Color.fromHex(colour));
  return colours.get(colour);
}

// part 0 gives the first colour, 1 gives the second.
export function mix(k, first, second, part) {
  return rgb(k, first).lerp(rgb(k, second), Math.max(0, Math.min(1, part)));
}

// A random-looking number from 0 to 1 that is always the same for the same x and y.
// Good for waves and grass: they look random, but do not jump around on every frame.
export function noise(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function rain(k, screen, seconds) {
  for (let i = 0; i < 46; i++) {
    const speed = 260 + noise(i, 1) * 120;
    const x = (noise(i, 2) * (screen.width + 60) - seconds * 50) % (screen.width + 60);
    const y = (noise(i, 3) * screen.height + seconds * speed) % (screen.height + 20);
    box(k, x < -10 ? x + screen.width + 60 : x, y - 10, 1, 6, "#cfe6ff", 0.45);
  }
}
