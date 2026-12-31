import { ACHIEVEMENTS } from "../data/achievements.js";
import { earn } from "./home.js";

// Call this after anything that could finish an achievement. Returns the new ones.
export function unlockAchievements(save) {
  const unlocked = [];
  // A prize can finish the money achievement, so check again until nothing new appears.
  let isDone = false;
  while (!isDone) {
    isDone = true;
    for (const one of ACHIEVEMENTS) {
      if (save.achievements[one.id]) continue;
      const [have, need] = one.progress(save);
      if (have < need) continue;
      save.achievements[one.id] = save.day;
      earn(save, one.prize);
      unlocked.push(one);
      isDone = false;
    }
  }
  return unlocked;
}
