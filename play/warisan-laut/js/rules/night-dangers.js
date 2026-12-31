// Two dangers that only come at night: a big ship, and the giant squid.
import { timeOfDay } from "./calendar.js";
import { areaAt } from "./sea.js";

function isNightIn(areaId, trip, config) {
  return areaAt(trip.y, config).id === areaId && timeOfDay(trip.seconds, config) === "malam";
}

// ---------- The ship: it sails straight from side to side, through the place where you were ----------

export function startShip(save, seconds, config) {
  const { trip } = save;
  const { danger } = trip;
  const { ship } = config.dangers;
  // A ship cannot sail through islands, so it only comes where its way is free.
  const isWayFree = config.islands.every((island) => Math.abs(island.y - trip.y) > island.radius + ship.halfWidth);
  if (!isNightIn("lepas", trip, config) || !isWayFree) return [];
  danger.wait -= seconds;
  if (danger.wait > 0) return [];
  // From the side that is farther away, so you can see it coming.
  const direction = trip.x > config.world.width / 2 ? 1 : -1;
  Object.assign(danger, { age: 0, x: trip.x, y: trip.y, direction });
  return ["ship-warning"];
}

export function shipX(danger, config) {
  const { ship } = config.dangers;
  return danger.x + danger.direction * (danger.age - ship.warnSeconds) * ship.speed;
}

export function isInShipLane(save, config) {
  const { danger } = save.trip;
  return Math.abs(save.trip.y - danger.y) < config.dangers.ship.halfWidth + config.boat.radius;
}

export function tickShip(save, config) {
  const { trip } = save;
  const { danger } = trip;
  const { ship } = config.dangers;
  const x = shipX(danger, config);
  if (isInShipLane(save, config) && Math.abs(trip.x - x) < ship.halfLength + config.boat.radius) return ["ship-caught"];
  const isGone = danger.age > ship.warnSeconds && (x < -ship.halfLength || x > config.world.width + ship.halfLength);
  if (isGone) {
    trip.danger = null;
    return ["ship-survived"];
  }
  if (danger.isNear || danger.age < ship.warnSeconds - ship.nearSeconds) return [];
  danger.isNear = true;
  return isInShipLane(save, config) ? ["ship-near"] : [];
}

// ---------- The giant squid: leave before it reaches the boat ----------

export function startSquid(save, seconds, config) {
  const { trip } = save;
  if (!trip.isAnchored || !isNightIn("dalam", trip, config)) return [];
  trip.danger.wait -= seconds;
  if (trip.danger.wait > 0) return [];
  trip.danger.age = 0;
  return ["squid-warning"];
}

export function tickSquid(save, config) {
  const { danger, isAnchored } = save.trip;
  const { squid } = config.dangers;
  if (!isAnchored) {
    save.trip.danger = null; // it only hunts boats that stand still
    return ["squid-survived"];
  }
  if (danger.age >= squid.attackSeconds) return ["squid-caught"];
  if (danger.isNear || danger.age < squid.attackSeconds - squid.nearSeconds) return [];
  danger.isNear = true;
  return ["squid-near"];
}
