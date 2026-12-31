// Hitting a small rock at full speed. The first time is only a scare, the second time makes a hole.
// trip.leak is null, or { water, isNear }. water goes from 0 to 1, and at 1 the boat sinks.
import { distance } from "./sea.js";
import { activeDanger } from "./dangers.js";

// Called while the PLAYER steers. PULANG never hits anything.
export function hitRocks(save, goal, config) {
  const { trip } = save;
  const rocks = config.islands.filter((island) => island.kind === "rock");
  const reach = (rock) => distance(rock, trip) - rock.radius - config.boat.radius;
  if (trip.isTouching && rocks.every((rock) => reach(rock) > 10)) trip.isTouching = false;
  const rock = rocks.find((one) => reach(one) <= 2 && isStraightAhead(trip, one, goal));
  if (!rock || trip.isTouching) return [];
  trip.isTouching = true; // sliding along the rock is still the same accident
  if (activeDanger(save) || trip.warnings > 0) return [];
  trip.bumps += 1;
  if (trip.bumps < config.dangers.leak.bumps || save.fisher.days <= config.dangers.calmDays) return ["bump"];
  trip.leak = { water: 0, isNear: false };
  return ["leak-warning"];
}

// Only touching the side of a rock is fine. Sailing right into it is not.
function isStraightAhead(trip, rock, goal) {
  const way = { x: goal.x - trip.x, y: goal.y - trip.y };
  const toRock = { x: rock.x - trip.x, y: rock.y - trip.y };
  const lengths = Math.hypot(way.x, way.y) * Math.hypot(toRock.x, toRock.y);
  return lengths > 0 && (way.x * toRock.x + way.y * toRock.y) / lengths > 0.75;
}

export function tickLeak(save, isBailing, seconds, config) {
  const { leak } = save.trip;
  if (!leak) return [];
  const { sinkSeconds, bailSeconds } = config.dangers.leak;
  leak.water = Math.max(0, leak.water + (isBailing ? -seconds / bailSeconds : seconds / sinkSeconds));
  if (leak.water >= 1) return ["leak-caught"];
  if (leak.water < 0.4) leak.isNear = false;
  if (leak.isNear || leak.water < 0.65) return [];
  leak.isNear = true;
  return ["leak-near"];
}

// The harbour repairs the boat for free.
export function repairBoat(save) {
  if (!save.trip?.leak) return false;
  save.trip.leak = null;
  save.stats.leaks += 1;
  return true;
}
