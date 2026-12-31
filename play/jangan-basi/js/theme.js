// Colours for each weather, shared by the road and the weather files.
// Obstacles and schools do not change colour, so danger always looks the same.
const THEMES = {
  sunny: { grass: "#79c267", grassDark: "#5fa84f", road: "#5c6078", line: "#f2e9e4" },
  rain: { grass: "#5fa37a", grassDark: "#4a8764", road: "#474c66", line: "#cfd6e6" },
  windy: { grass: "#a9bf5a", grassDark: "#8da345", road: "#666579", line: "#f2e9e4" },
  fog: { grass: "#8fb3a0", grassDark: "#789c8a", road: "#6d7488", line: "#e8edf2" },
  storm: { grass: "#46705f", grassDark: "#365a4c", road: "#3a3d55", line: "#b9c0d6" },
};

export function themeFor(view) {
  return THEMES[view.weather];
}
