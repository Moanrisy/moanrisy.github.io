// Remembers the best score on this device.
// Some browsers block storage (private mode, for example). Then we play on without saving.
const KEY = "jangan-basi-best";
const SETTINGS_KEY = "jangan-basi-settings";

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

// The player's last name and whether sound is on.
export function loadSettings(storage) {
  try {
    const { name, isSoundOn } = JSON.parse(storage.getItem(SETTINGS_KEY));
    return { name: typeof name === "string" ? name : "", isSoundOn: isSoundOn !== false };
  } catch { /* blocked, empty or damaged */ }
  return { name: "", isSoundOn: true };
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* blocked: the game still works */ }
}

// More portions wins. If they are equal, the later day wins.
export function betterScore(a, b) {
  if (a.portions !== b.portions) return a.portions > b.portions ? a : b;
  return a.day >= b.day ? a : b;
}
