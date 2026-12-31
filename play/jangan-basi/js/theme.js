// Colours for each weather, shared by the road and the weather files.
// Obstacles and schools do not change colour, so danger always looks the same.
//
// `evening` is the late-afternoon light for the pickup phase: which colour the sun adds, and how much.
// Rainy days get less, because the sun is behind the clouds.
const THEMES = {
  sunny: {
    grass: "#79c267", grassDark: "#5fa84f", grassLight: "#94d67a", leaf: "#3f9a4c", leafLight: "#6cc25a",
    road: "#5c6078", roadDark: "#52566d", roadLight: "#686c85", line: "#f2e9e4", kerb: "#ece6da", kerbDark: "#8d8fa3",
    water: "#8fd3e0", rice: "#4fa845", flower: "#ff8fab", evening: { color: "#ffbe3c", amount: 0.4 },
  },
  rain: {
    grass: "#5fa37a", grassDark: "#4a8764", grassLight: "#74b78b", leaf: "#2f7d5b", leafLight: "#4f9f73",
    road: "#474c66", roadDark: "#3e425a", roadLight: "#535975", line: "#cfd6e6", kerb: "#c3cbd9", kerbDark: "#6d7590",
    water: "#86b4cf", rice: "#3d8b5b", flower: "#e79ac0", evening: { color: "#e08a5a", amount: 0.24 },
  },
  windy: {
    grass: "#a9bf5a", grassDark: "#8da345", grassLight: "#c3d574", leaf: "#7d9636", leafLight: "#b3b84a",
    road: "#666579", roadDark: "#5b5a6d", roadLight: "#737287", line: "#f2e9e4", kerb: "#efe6d2", kerbDark: "#95919f",
    water: "#a5d2d0", rice: "#c9a83c", flower: "#ffffff", evening: { color: "#ffa63c", amount: 0.38 },
  },
  fog: {
    grass: "#8fb3a0", grassDark: "#789c8a", grassLight: "#a5c6b4", leaf: "#5c8a78", leafLight: "#7da894",
    road: "#6d7488", roadDark: "#62697c", roadLight: "#7a8196", line: "#e8edf2", kerb: "#dfe5e8", kerbDark: "#8f98a8",
    water: "#b9d3dc", rice: "#6b9b82", flower: "#f1d3e2", evening: { color: "#f2a57b", amount: 0.3 },
  },
  storm: {
    grass: "#46705f", grassDark: "#365a4c", grassLight: "#55826f", leaf: "#25493f", leafLight: "#3b6a57",
    road: "#3a3d55", roadDark: "#32354b", roadLight: "#454964", line: "#b9c0d6", kerb: "#a3aabd", kerbDark: "#575d78",
    water: "#6187a3", rice: "#2f5f4c", flower: "#b79ad1", evening: { color: "#c0607a", amount: 0.22 },
  },
};

// The change from morning to afternoon happens in this many small steps.
// With a fixed number of steps we can keep every finished palette, instead of mixing colours on every frame.
const STEPS = 12;
const finished = new Map();

// `lateness` is the time of day: 0 is morning, 1 is late afternoon.
export function themeFor(view, lateness = 0) {
  const step = Math.round(lateness * STEPS);
  const name = `${view.weather}-${step}`;
  if (!finished.has(name)) finished.set(name, makePalette(THEMES[view.weather], step / STEPS));
  return finished.get(name);
}

function makePalette({ evening, ...colors }, lateness) {
  const palette = {};
  for (const [name, color] of Object.entries(colors)) {
    // The road gets less sun colour, so it stays grey and the stop zones stand out.
    const share = name.startsWith("road") ? 0.3 : 1;
    palette[name] = mix(color, evening.color, evening.amount * share * lateness);
  }
  return palette;
}

// Mixes two colours such as "#79c267". amount 0 gives the first one, 1 gives the second one.
function mix(from, to, amount) {
  const part = (color, start) => parseInt(color.slice(start, start + 2), 16);
  return "#" + [1, 3, 5].map((start) => {
    const value = part(from, start) + (part(to, start) - part(from, start)) * amount;
    return Math.round(value).toString(16).padStart(2, "0");
  }).join("");
}
