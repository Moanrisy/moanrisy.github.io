// Fishing from the side: cast, wait, bite, minigame, result.
//
//   ready -> waiting -> bite -> reeling -> result (main.js shows the catch, then starts a new session)
//                         \-> ready (too slow, the bait is gone)
import { FISH, FISH_BY_ID } from "../data/fish.js";
import { seasonOf, timeOfDay } from "./calendar.js";
import { newMinigame, stepMinigame } from "./minigame.js";
import { areaAt } from "./sea.js";
import { earn, upgradeValue } from "./home.js";
import { currentSpot } from "./voyage.js";

export function newSession() {
  return { phase: "ready", seconds: 0, waitSeconds: 0, fishId: null, bait: null, game: null, result: null, restSeconds: 0 };
}

function goTo(session, phase) {
  session.phase = phase;
  session.seconds = 0;
}

// ---------- Which fish? ----------

// All fish that can bite here and now, each with a weight. A bigger weight comes more often.
export function fishPool({ area, time, season, weather, sign, rare }, config) {
  return FISH.filter((one) =>
    one.area === area && one.times.includes(time) && one.seasons.includes(season) && one.weather.includes(weather),
  ).map((one) => {
    const isUncommon = one.chance < 50;
    const signBoost = one.sign === sign ? config.spots.signBoost : 1;
    return { fish: one, weight: one.chance * signBoost * (isUncommon ? rare : 1) };
  });
}

export function pickWeighted(pool, random) {
  let left = random() * pool.reduce((sum, item) => sum + item.weight, 0);
  for (const item of pool) {
    left -= item.weight;
    if (left < 0) return item.fish;
  }
  return pool.at(-1).fish;
}

function pickFish(save, baitId, config, random) {
  const spot = currentSpot(save, config);
  const rare = config.baits[baitId].rare * (spot ? 1 : config.fishing.emptySeaRare);
  const pool = fishPool({
    area: areaAt(save.trip.y, config).id,
    time: timeOfDay(save.trip.seconds, config),
    season: seasonOf(save.day, config),
    weather: save.weather,
    sign: spot?.sign,
    rare,
  }, config);
  return pickWeighted(pool, random);
}

// ---------- Casting ----------

// If the chosen bait is empty, use free worms. Never use expensive bait without asking.
export function usableBait(save) {
  if (save.bait[save.selectedBait] > 0) return save.selectedBait;
  return save.bait.basic > 0 ? "basic" : null;
}

export function isBoxFull(save, config) {
  return save.hold.length >= upgradeValue(save, "box", config);
}

// The one button. What it does depends on the phase.
export function press(save, session, config, random) {
  if (session.phase === "ready") return cast(save, session, config, random);
  if (session.phase === "bite") return hook(save, session, config, random);
  return []; // tapping too early while waiting does nothing, on purpose
}

function cast(save, session, config, random) {
  if (session.seconds < session.restSeconds) return [];
  if (isBoxFull(save, config)) return ["box-full"];
  const bait = usableBait(save);
  if (!bait) return ["no-bait"];
  save.bait[bait] -= 1;
  session.bait = bait;

  const [shortest, longest] = config.fishing.wait;
  const seaTimes = currentSpot(save, config) ? 1 : config.fishing.emptySeaWait;
  session.waitSeconds = 0.8 + (shortest + random() * (longest - shortest)) * config.baits[bait].wait * seaTimes;
  goTo(session, "waiting");
  return ["cast"];
}

function hook(save, session, config, random) {
  const hasTreasure = random() < config.fishing.treasureChance;
  const barSize = upgradeValue(save, "rod", config);
  session.game = newMinigame(FISH_BY_ID[session.fishId], barSize, hasTreasure, random);
  goTo(session, "reeling");
  return ["hooked"];
}

// ---------- Every frame ----------

export function tickFishing(save, session, isHolding, seconds, config, random) {
  session.seconds += seconds;
  if (session.phase === "waiting" || session.phase === "reeling") save.trip.seconds += seconds;
  if (session.phase === "waiting") {
    if (session.seconds < session.waitSeconds) return [];
    session.fishId = pickFish(save, session.bait, config, random).id;
    goTo(session, "bite");
    return ["bite"];
  }
  if (session.phase === "bite" && session.seconds > config.fishing.biteSeconds) {
    goTo(session, "ready");
    session.restSeconds = config.fishing.restSeconds;
    return ["missed"];
  }
  if (session.phase !== "reeling") return [];

  const events = stepMinigame(session.game, isHolding, seconds, config, random);
  if (session.game.result === "escaped") {
    save.stats.escaped += 1;
    goTo(session, "ready");
    session.restSeconds = config.fishing.restSeconds;
    events.push("escaped");
  }
  if (session.game.result === "caught") {
    session.result = catchFish(save, session, config, random);
    goTo(session, "result");
    events.push("caught");
  }
  return events;
}

// ---------- The catch ----------

function catchFish(save, session, config, random) {
  const fish = FISH_BY_ID[session.fishId];
  const isPerfect = session.game.secondsOutside < config.minigame.perfectSlack;
  const quality = rollQuality(session.bait, isPerfect, config, random);
  const [smallest, biggest] = fish.size;
  // Two random numbers together make middle sizes common and giants special.
  const size = Math.round(smallest + ((random() + random()) / 2) * (biggest - smallest));
  const price = Math.round((fish.price * config.quality.priceTimes[quality]) / 500) * 500;
  const caught = { id: fish.id, size, quality, price };

  const old = save.collection[fish.id];
  save.collection[fish.id] = {
    count: (old?.count ?? 0) + 1,
    size: Math.max(old?.size ?? 0, size),
    quality: Math.max(old?.quality ?? 0, quality),
    day: old?.day ?? save.day,
  };

  if (fish.isProtected) earn(save, price); // released, and rewarded at once
  else save.hold.push(caught);

  const { fisher, stats } = save;
  fisher.caught += 1;
  if (!fisher.best || price > fisher.best.price) fisher.best = caught;
  stats.caught += 1;
  if (isPerfect) stats.perfect += 1;
  if (timeOfDay(save.trip.seconds, config) === "malam") stats.atNight += 1;
  if (save.weather === "hujan") stats.inRain += 1;

  const spot = currentSpot(save, config);
  if (spot) spot.stock -= 1;

  const treasure = session.game.treasure?.isTaken ? openTreasure(save, config, random) : null;
  return {
    ...caught,
    isNew: !old,
    isRecord: Boolean(old) && size > old.size,
    isPerfect,
    isProtected: Boolean(fish.isProtected),
    treasure,
  };
}

function rollQuality(baitId, isPerfect, config, random) {
  const roll = random();
  const { chances } = config.quality;
  // The bait helps less with the higher stars.
  let quality = 0;
  chances.forEach((chance, index) => {
    if (roll < chance + config.baits[baitId].quality / (index + 1)) quality = index + 1;
  });
  return Math.min(3, quality + (isPerfect ? 1 : 0));
}

// Deeper water hides better treasure.
function openTreasure(save, config, random) {
  save.stats.treasures += 1;
  const depth = config.areas.indexOf(areaAt(save.trip.y, config)) + 1;
  if (random() < 0.35) {
    const amount = 2 + depth;
    save.bait.special = Math.min(config.mostBait, save.bait.special + amount);
    return { kind: "bait", amount };
  }
  const amount = Math.round(8 + random() * 12) * 1000 * depth ** 2;
  earn(save, amount);
  return { kind: "money", amount };
}
