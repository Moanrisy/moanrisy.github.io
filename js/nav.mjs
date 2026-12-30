// Navigation rules, with no page or input code.
// A position is { zone, index }. Zones, top to bottom: 0 section tabs, 1 buttons, 2 shelf.

export function move(pos, dir, counts, remembered = [0, 0, 0]) {
  if (dir === "left" || dir === "right") {
    const index = pos.index + (dir === "right" ? 1 : -1);
    return { zone: pos.zone, index: Math.max(0, Math.min(counts[pos.zone] - 1, index)) };
  }
  const step = dir === "down" ? 1 : -1;
  let zone = pos.zone + step;
  while (counts[zone] === 0) zone += step;
  if (counts[zone] === undefined) return pos;
  return { zone, index: Math.min(remembered[zone], counts[zone] - 1) };
}

// "#games/tank" selects a project, "#games/tank/play" opens it.
export function parseHash(hash, projects) {
  const [section, id, mode] = hash.replace(/^#/, "").split("/");
  if (section === "about") return { section, id: null, playing: false };
  const inSection = projects.filter((p) => p.section === section);
  if (!inSection.length) return parseHash("#games", projects);
  const found = inSection.find((p) => p.id === id);
  const project = found ?? inSection[0];
  return { section, id: project.id, playing: Boolean(found?.play) && mode === "play" };
}

export function swipeDir(dx, dy) {
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? "right" : "left";
}
