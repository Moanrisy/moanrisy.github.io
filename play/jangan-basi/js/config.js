// Every important number lives here. Change one, save, and play again to feel the difference.
// A "row" is one step of the road. One tap moves the car one row.
export const CONFIG = {
  // Screen (small numbers, because the game is scaled up to fit the phone)
  screenWidth: 180,
  screenHeight: 320, // main.js makes this taller on tall phones
  rowHeight: 40,
  laneX: { left: 60, right: 120 },
  carScreenShare: 0.66, // the car sits 66% down the screen, so you see more of what is coming

  // Car
  hopSeconds: 0.08,
  cameraSpeed: 14, // higher = the camera catches up with the car faster

  // Road
  safeStartRows: 5, // no obstacles in rows 0 to 4, because a new phase's road has only just appeared
  rowsBetweenSchools: 6,
  obstacleChance: { start: 0.6, perDay: 0.05, max: 0.9 },

  // Schools
  schools: { firstDay: 5, min: 4, max: 9 },
  portions: { firstDay: 100, min: 50, max: 300, step: 50 },

  // Chaser: the basi cloud, or the flies. Distances are in rows, speeds in rows per second.
  chaser: { maxGap: 5, startSpeed: 2.6, speedPerDay: 0.35, maxSpeed: 4.6, reachBonus: 1, missPenalty: 1.5 },

  // One weather per day, in this order, then from the start again. It only changes the look.
  weather: ["sunny", "rain", "windy", "fog", "storm"],

  // Time
  longestFrame: 0.1, // see tick() in rules.js
  slowFrame: 1 / 35, // fewer than 35 frames per second on average counts as a slow phone
  bannerSeconds: 1,
  loseSceneSeconds: 1.9, // the short animation that shows why you lost
  skipSceneAfter: 0.5, // from this moment a tap skips the animation
  restartDelay: 0.8, // long enough that fast tapping does not skip your score
};
