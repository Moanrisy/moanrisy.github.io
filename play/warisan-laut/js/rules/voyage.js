// Sailing: moving the boat, using gas, anchoring and docking.
import { distance, makeSpots, spotAt } from "./sea.js";
import { upgradeValue } from "./home.js";
import { rollDanger } from "./dangers.js";
import { hitRocks } from "./leak.js";
import { isStormy, rollStorm } from "./storm.js";
import { eyeOf } from "./whirlpool.js";

export function startTrip(save, config, random) {
  const { harbour } = config;
  save.trip = {
    x: harbour.x,
    y: harbour.y - 8,
    angle: -Math.PI / 2, // facing up, out to sea
    seconds: 0,
    isAnchored: false,
    spots: makeSpots(config, random),
    storm: rollStorm(save, config, random), // null on most days
    danger: null, // see dangers.js
    leak: null,
    bumps: 0,
    isTouching: false,
    warnings: 0, // 0 = none yet, 1 = "turn back soon", 2 = stopped at the last safe moment
  };
  save.trip.danger = rollDanger(save, config, random);
  if (save.trip.danger?.kind === "whirl") {
    // Fish do not live in a whirlpool, and nobody should be invited to go there.
    const safe = config.dangers.whirl.radius + config.spots.radius;
    save.trip.spots = save.trip.spots.filter((spot) => distance(spot, save.trip.danger) > safe);
  }
  save.screen = "sea";
  save.stats.trips += 1;
  return ["start"];
}

// The gas bar must never lie, so this counts the way around every island between you and home.
export function gasToGetHome(trip, config) {
  let way = distance(trip, config.harbour) - config.harbour.radius;
  if (way <= 0) return 0;
  for (const island of [...config.islands, ...eyeOf(trip, config)]) {
    const edge = island.radius + config.boat.radius;
    // Half a circle is longer than the straight line through it by (pi - 2) times the radius.
    if (distanceToWay(island, trip, config.harbour) < edge) way += (Math.PI - 2) * edge;
  }
  return way * config.gas.detour;
}

// How close the straight line from `from` to `to` passes by `point`.
function distanceToWay(point, from, to) {
  const way = { x: to.x - from.x, y: to.y - from.y };
  const along = ((point.x - from.x) * way.x + (point.y - from.y) * way.y) / (way.x ** 2 + way.y ** 2);
  const part = Math.max(0, Math.min(1, along));
  return distance(point, { x: from.x + way.x * part, y: from.y + way.y * part });
}

// "ok", "turn-back" (still enough, but go now) or "danger" (probably too late)
export function gasStatus(save, config) {
  const needed = gasToGetHome(save.trip, config);
  if (needed === 0) return "ok";
  if (save.gas < needed) return "danger";
  // Sailing away costs double: you use gas, and the way home gets longer too.
  const margin = upgradeValue(save, "engine", config) * config.gas.warnSeconds * (1 + config.gas.detour);
  return save.gas < needed + margin ? "turn-back" : "ok";
}

export function isInHarbour(trip, config) {
  return distance(trip, config.harbour) <= config.harbour.radius;
}

// You steer from behind the boat: it sails away from your finger. A finger behind on the left sends it
// to the right, behind on the right sends it to the left, and straight behind keeps it going straight.
// Returns a place far ahead, so the boat keeps sailing for as long as you hold.
export function pushedFrom(trip, finger, config) {
  const { deadZone, ahead } = config.steering;
  const gap = distance(trip, finger);
  // A finger on the boat itself has no clear direction, so just go on.
  const direction = gap < deadZone
    ? { x: Math.cos(trip.angle), y: Math.sin(trip.angle) }
    : { x: (trip.x - finger.x) / gap, y: (trip.y - finger.y) / gap };
  return { x: trip.x + direction.x * ahead, y: trip.y + direction.y * ahead };
}

// The player steers. Like a real boat, it cannot turn at once: every frame the front turns a little
// towards `target`, and the boat sails where its front points. Returns the same events as sail().
export function steer(save, target, seconds, config) {
  const { trip } = save;
  if (!trip || trip.isAnchored) return [];
  const { turnSpeed, slowestTurn, ahead } = config.steering;
  const wanted = Math.atan2(target.y - trip.y, target.x - trip.x);
  const turn = shortestTurn(trip.angle, wanted);
  const most = turnSpeed * seconds;
  const angle = trip.angle + Math.max(-most, Math.min(most, turn));
  const front = { x: trip.x + Math.cos(angle) * ahead, y: trip.y + Math.sin(angle) * ahead };
  const events = sail(save, front, seconds, config, Math.max(slowestTurn, Math.cos(turn)));
  // Sliding along a coast must not turn the front back, or the boat could never turn away from it.
  trip.angle = shortestTurn(0, angle);
  return events;
}

// The smallest turn from one angle to another: between -PI (left) and PI (right).
function shortestTurn(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// Sails straight towards `target` for one frame. PULANG uses this. `part` is the part of the full speed. Returns events:
// "low-gas", "last-chance", "out-of-gas", "saved-by-harbour", "arrived".
export function sail(save, target, seconds, config, part = 1) {
  const { trip } = save;
  const events = [];
  if (!trip || trip.isAnchored) return events;

  const goal = reachableTarget(target, config);
  // The wind of a storm pushes the boat: no gas used, and no stop at the last safe moment.
  const isPushed = isStormy(save);
  const isAutopilot = target === config.harbour;
  const obstacles = isAutopilot ? [...config.islands, ...eyeOf(trip, config)] : config.islands;
  const way = upgradeValue(save, "engine", config) * seconds * part;
  let left = isPushed ? way : Math.min(way, save.gas);
  // Short steps, so a slow phone cannot make the boat jump through a rock.
  while (left > 0) {
    if (distance(trip, goal) <= config.boat.stopDistance) {
      events.push("arrived");
      break;
    }
    const step = Math.min(left, 2);
    const moved = moveStep(trip, goal, step, obstacles, config);
    if (!isAutopilot) events.push(...hitRocks(save, goal, config));
    left -= step;
    if (isPushed) continue;
    save.gas = Math.max(0, save.gas - moved); // pushing against the shore uses no gas
    if (isLastChance(save, target, config)) {
      trip.warnings = 2;
      events.push("last-chance");
      break; // stop here. Sailing on is possible, but then it is the player's own choice
    }
  }
  trip.seconds += seconds;
  if (isPushed) return events;

  if (save.gas < 0.01) {
    save.gas = 0;
    // Drifting into the harbour with an empty tank is a lucky escape, not a loss.
    events.push(isInHarbour(trip, config) ? "saved-by-harbour" : "out-of-gas");
  } else if (isInHarbour(trip, config)) {
    trip.warnings = 0;
  } else if (trip.warnings === 0 && gasStatus(save, config) !== "ok") {
    trip.warnings = 1;
    events.push("low-gas");
  }
  return events;
}

// Check on every move, not only when sailing away: sailing sideways also uses up the spare gas.
// PULANG steers straight to the harbour, so it never needs to be stopped.
export function isLastChance(save, target, config) {
  if (target === config.harbour || save.trip.warnings === 2) return false;
  const { lastChance, turnSeconds } = config.gas;
  const toTurn = upgradeValue(save, "engine", config) * turnSeconds;
  return save.gas <= gasToGetHome(save.trip, config) + lastChance + toTurn;
}

// If the target is on an island or on land, aim for the closest water instead.
function reachableTarget(target, config) {
  const goal = keepInSea({ ...target }, config);
  for (const island of config.islands) {
    const edge = island.radius + config.boat.radius + 1;
    const gap = distance(goal, island);
    if (gap >= edge) continue;
    const push = gap === 0 ? { x: 0, y: 1 } : { x: (goal.x - island.x) / gap, y: (goal.y - island.y) / gap };
    goal.x = island.x + push.x * edge;
    goal.y = island.y + push.y * edge;
  }
  return keepInSea(goal, config);
}

function keepInSea(place, config) {
  place.x = Math.max(12, Math.min(config.world.width - 12, place.x));
  place.y = Math.max(config.harbour.y - config.areas.at(-1).to + 12, Math.min(config.shoreY, place.y));
  return place;
}

function moveStep(trip, goal, step, obstacles, config) {
  const before = { x: trip.x, y: trip.y };
  const gap = distance(trip, goal);
  let direction = { x: (goal.x - trip.x) / gap, y: (goal.y - trip.y) / gap };

  for (const island of obstacles) {
    const edge = island.radius + config.boat.radius;
    const toIsland = { x: island.x - trip.x, y: island.y - trip.y };
    const islandGap = Math.hypot(toIsland.x, toIsland.y);
    if (islandGap > edge + 1.5 || islandGap === 0) continue;
    const isHeadingIn = direction.x * toIsland.x + direction.y * toIsland.y > 0;
    if (!isHeadingIn) continue;
    // Follow the coast on the side that is closer to where we want to go.
    const side = direction.x * toIsland.y - direction.y * toIsland.x >= 0 ? 1 : -1;
    direction = { x: (side * toIsland.y) / islandGap, y: (-side * toIsland.x) / islandGap };
  }

  const length = Math.min(step, gap);
  trip.x += direction.x * length;
  trip.y += direction.y * length;
  for (const island of config.islands) pushOut(trip, island, config);
  keepInSea(trip, config);

  const moved = distance(before, trip);
  if (moved > 0.01) trip.angle = Math.atan2(trip.y - before.y, trip.x - before.x);
  return moved;
}

function pushOut(trip, island, config) {
  const edge = island.radius + config.boat.radius;
  const gap = distance(trip, island);
  if (gap >= edge) return;
  const push = gap === 0 ? { x: 0, y: 1 } : { x: (trip.x - island.x) / gap, y: (trip.y - island.y) / gap };
  trip.x = island.x + push.x * edge;
  trip.y = island.y + push.y * edge;
}

export function dropAnchor(save) {
  if (!save.trip || save.trip.isAnchored) return [];
  save.trip.isAnchored = true;
  return ["anchor"];
}

export function liftAnchor(save) {
  if (!save.trip) return [];
  save.trip.isAnchored = false;
  return ["anchor"];
}

export function currentSpot(save, config) {
  return save.trip ? spotAt(save.trip.spots, save.trip, config) : null;
}

// Back home. The day is over: sell, shop, then sleep.
export function dock(save, config) {
  if (!save.trip || !isInHarbour(save.trip, config)) return [];
  save.trip = null;
  save.screen = "home";
  save.isEvening = true;
  return ["docked"];
}
