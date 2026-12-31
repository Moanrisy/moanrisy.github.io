// The whirlpool stays in one place, so you can see it from far away.
// It pulls slower than the slowest engine. Only a boat that stays in the middle is lost.
import { distance } from "./sea.js";
import { activeDanger } from "./dangers.js";
import { isLastChance } from "./voyage.js";

export function placeWhirl(config, random) {
  const { whirl } = config.dangers;
  const area = config.areas.at(-1);
  let place;
  // Far from every island, so the water never pulls a boat into a rock.
  do {
    place = {
      x: whirl.radius + 20 + random() * (config.world.width - 2 * whirl.radius - 40),
      y: config.harbour.y - area.from - whirl.radius - random() * (area.to - area.from - 2 * whirl.radius - 20),
    };
  } while (config.islands.some((island) => distance(island, place) < island.radius + whirl.radius + config.boat.radius));
  return place;
}

// PULANG sails around the middle, as if it were an island.
export function eyeOf(trip, config) {
  const { danger } = trip;
  return danger?.kind === "whirl" ? [{ x: danger.x, y: danger.y, radius: config.dangers.whirl.eye }] : [];
}

export function tickWhirl(save, isAutopilot, seconds, config) {
  const { trip } = save;
  const { danger } = trip;
  const { whirl } = config.dangers;
  const gap = distance(trip, danger);
  const isOther = danger.age === null && activeDanger(save); // busy with something else
  if (gap >= whirl.radius || isAutopilot || isOther || trip.warnings > 0) {
    const wasInside = danger.age !== null;
    Object.assign(danger, { age: null, eyeSeconds: 0, isNear: false });
    return wasInside && gap >= whirl.radius ? ["whirl-survived"] : [];
  }

  const events = danger.age === null ? ["whirl-warning"] : [];
  danger.age = (danger.age ?? 0) + seconds;
  const pull = Math.min(gap, whirl.pull * (1 - gap / whirl.radius) * seconds);
  if (gap > 0.01) {
    trip.x += ((danger.x - trip.x) / gap) * pull;
    trip.y += ((danger.y - trip.y) / gap) * pull;
  }
  // The water may also carry you away from home. The promise about gas must stay true.
  if (isLastChance(save, null, config)) {
    trip.warnings = 2;
    danger.age = null;
    return ["last-chance"];
  }

  danger.eyeSeconds = gap < whirl.eye ? danger.eyeSeconds + seconds : 0;
  if (danger.eyeSeconds >= whirl.sinkSeconds) return ["whirl-caught"];
  if (danger.eyeSeconds > 0 && !danger.isNear) {
    danger.isNear = true;
    events.push("whirl-near");
  }
  return events;
}
