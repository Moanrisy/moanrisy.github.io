// Fishing from the side: throw, move the hook to a fish, set the hook, minigame, result.
//
//   ready -> charging -> waiting -> bite -> reeling -> result (main.js shows the catch, then starts a new session)
//     ^                    |          |        |
//     |---- hook pulled up-|----------|--------|  too slow, or the fish escaped: the bait is gone
import { FISH, FISH_BY_ID } from "../data/fish.js";
import { seasonOf, timeOfDay } from "./calendar.js";
import { moveSwarm, newShadow, newSwarm } from "./swarm.js";
import { newMinigame, stepMinigame } from "./minigame.js";
import { areaAt } from "./sea.js";
import { earn, upgradeValue } from "./home.js";
import { currentSpot } from "./voyage.js";

export function newSession() {
  return {
    phase: "ready",
    seconds: 0, // in this phase
    restSeconds: 0,
    power: 0, // 0 to 1, how far the throw will go
    hook: null, // { far, depth, seconds }, see swarm.js
    swarm: null, // made in the first frame, because it needs the place and the bait
    biter: null, // the shadow that took the hook
    fishId: null,
    bait: null,
    game: null,
    result: null,
  };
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

// A press on the big button. What it does depends on the phase.
export function press(save, session, config, random) {
  if (session.phase === "ready") return startThrow(save, session, config);
  if (session.phase === "bite") return hook(save, session, config, random);
  return []; // tapping too early while waiting does nothing, on purpose
}

function startThrow(save, session, config) {
  if (session.seconds < session.restSeconds) return [];
  if (isBoxFull(save, config)) return ["box-full"];
  if (!usableBait(save)) return ["no-bait"];
  session.power = 0;
  goTo(session, "charging");
  return [];
}

function throwLine(save, session) {
  session.bait = usableBait(save);
  save.bait[session.bait] -= 1;
  session.hook = { far: session.power, depth: 0, seconds: 0 };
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

// `hands` is what the player does: { isHolding, reel }. reel is 1 for TURUN, -1 for NAIK, or 0.
export function tickFishing(save, session, { isHolding, reel }, seconds, config, random) {
  session.swarm ??= makeSwarm(save, config, random);
  session.seconds += seconds;
  if (session.phase === "waiting" || session.phase === "reeling") save.trip.seconds += seconds;
  if (session.phase === "waiting") return waitForBite(save, session, reel, seconds, config);
  if (["ready", "charging", "reeling"].includes(session.phase)) moveSwarm(session.swarm, null, 0, seconds, config);
  if (session.phase === "charging") {
    session.power = Math.min(1, session.seconds / config.fishing.chargeSeconds);
    return isHolding ? [] : throwLine(save, session);
  }
  if (session.phase === "bite" && session.seconds > config.fishing.biteSeconds) {
    loseShadow(save, session, config, random);
    goTo(session, "ready");
    session.restSeconds = config.fishing.restSeconds;
    return ["missed"];
  }
  if (session.phase !== "reeling") return [];

  const events = stepMinigame(session.game, isHolding, seconds, config, random);
  if (session.game.result === "escaped") {
    save.stats.escaped += 1;
    loseShadow(save, session, config, random);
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

function waitForBite(save, session, reel, seconds, config) {
  const rules = config.fishing;
  const { hook } = session;
  const isFlying = session.seconds < rules.castSeconds;
  if (!isFlying) {
    hook.seconds += seconds;
    const isSinking = hook.seconds < 0.6 && reel === 0;
    if (isSinking) hook.depth = Math.max(hook.depth, (hook.seconds / 0.6) * rules.firstDepth);
    hook.depth = Math.min(1, hook.depth + reel * rules.reelSpeed * seconds);
    if (hook.depth <= 0 && reel < 0) {
      // Out of the water without a bite: the bait is still fine.
      save.bait[session.bait] += 1;
      session.hook = null;
      goTo(session, "ready");
      return ["reeled-in"];
    }
  }
  const shadow = moveSwarm(session.swarm, isFlying ? null : hook, config.baits[session.bait].appeal, seconds, config);
  if (!shadow) return [];
  session.biter = shadow;
  session.fishId = shadow.fishId;
  goTo(session, "bite");
  return ["bite"];
}

// ---------- The shadows ----------

function makeSwarm(save, config, random) {
  const count = currentSpot(save, config) ? config.swarm.atSpot : config.swarm.inEmptySea;
  const bait = usableBait(save) ?? "basic"; // better bait attracts better fish
  return newSwarm(count, () => pickFish(save, bait, config, random), config, random);
}

// The fish on the hook swims away, and another one takes its place.
function loseShadow(save, session, config, random) {
  const index = session.swarm.indexOf(session.biter);
  session.swarm[Math.max(0, index)] = newShadow(pickFish(save, session.bait, config, random), config, random);
  session.hook = null;
  session.biter = null;
}

// ---------- The catch ----------

function catchFish(save, session, config, random) {
  const fish = FISH_BY_ID[session.fishId];
  const { isMantap } = session.game;
  const quality = rollQuality(session.bait, isMantap, config, random);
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
  if (isMantap) stats.perfect += 1; // the old name, so that old saves keep their number
  if (timeOfDay(save.trip.seconds, config) === "malam") stats.atNight += 1;
  if (save.weather === "hujan") stats.inRain += 1;

  const spot = currentSpot(save, config);
  if (spot) spot.stock -= 1;

  const treasure = session.game.treasure?.isTaken ? openTreasure(save, config, random) : null;
  return {
    ...caught,
    isNew: !old,
    isRecord: Boolean(old) && size > old.size,
    isMantap,
    isProtected: Boolean(fish.isProtected),
    treasure,
  };
}

function rollQuality(baitId, isMantap, config, random) {
  const roll = random();
  const { chances } = config.quality;
  // The bait helps less with the higher stars.
  let quality = 0;
  chances.forEach((chance, index) => {
    if (roll < chance + config.baits[baitId].quality / (index + 1)) quality = index + 1;
  });
  return Math.min(3, quality + (isMantap ? 1 : 0));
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
