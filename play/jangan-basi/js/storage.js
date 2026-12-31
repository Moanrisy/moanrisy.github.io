// Remembers the best score on this device.
// Some browsers block storage (private mode, for example). Then we play on without saving.
const KEY = "jangan-basi-best";

export function loadBest(storage) {
  try {
    const { day, portions } = JSON.parse(storage.getItem(KEY));
    if (Number.isFinite(day) && Number.isFinite(portions)) return { day, portions };
  } catch { /* blocked, empty or damaged: use the empty score below */ }
  return { day: 0, portions: 0 };
}

export function saveBest(storage, best) {
  try {
    storage.setItem(KEY, JSON.stringify(best));
  } catch { /* blocked: the game still works */ }
}

// More portions wins. If they are equal, the later day wins.
export function betterScore(a, b) {
  if (a.portions !== b.portions) return a.portions > b.portions ? a : b;
  return a.day >= b.day ? a : b;
}
