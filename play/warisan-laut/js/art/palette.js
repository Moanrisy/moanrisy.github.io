// Pixel art is stored as text: every letter is one pixel, and this list says which colour it is.
// All pictures share these colours, which is what makes them look like one world.
export const PALETTE = {
  ".": null, // see-through
  k: "#2a1f3d", // outline (dark purple looks softer than black)
  K: "#4b3b5c", // light outline, shadows
  w: "#fff8e7", // white
  W: "#d9d3e0", // white in shadow
  g: "#9a93ab", // grey
  G: "#6b6480", // dark grey
  n: "#5b3423", // darkest wood
  b: "#8a5232", // wood
  B: "#b97a45", // light wood
  t: "#e3b06f", // lightest wood, rope
  s: "#f3d9a0", // sand
  S: "#dcb878", // sand in shadow
  f: "#f2b98a", // skin
  F: "#c98659", // skin in shadow
  r: "#d9483b", // red
  R: "#9c2c3a", // dark red
  o: "#f08c3a", // orange
  y: "#ffd452", // yellow
  Y: "#e0a126", // dark yellow
  l: "#a8d84e", // light green
  e: "#5caa3c", // green
  E: "#2f7544", // dark green
  D: "#1f4f45", // darkest green
  a: "#8fe3e8", // lightest water, foam
  c: "#4fc0dc", // light water
  C: "#2b8ec4", // water
  u: "#2563a0", // blue
  U: "#1c3f78", // dark blue
  p: "#f59ab5", // pink
  P: "#c4568f", // dark pink
  v: "#9a6bd1", // violet
  V: "#5f3f9c", // dark violet
};
