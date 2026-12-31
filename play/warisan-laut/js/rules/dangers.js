// The dangers at sea, besides empty gas and the storm (storm.js has its own file).
//
//   whirl   a whirlpool in Laut Dalam pulls the boat (whirlpool.js)
//   ship    a big ship crosses Laut Lepas at night   (night-dangers.js)
//   squid   a giant squid finds you while you fish at night in Laut Dalam (night-dangers.js)
//   leak    you hit a rock, twice (leak.js)
//
// save.trip.danger is null, or the one danger that may happen on this trip. `age` is null while it
// waits. Then it counts the seconds. A leak is separate, because it is the player's own mistake.
// The most important rule: never two dangers at once.
import { startShip, startSquid, tickShip, tickSquid } from "./night-dangers.js";
import { isStormy } from "./storm.js";
import { placeWhirl, tickWhirl } from "./whirlpool.js";

export const KINDS = ["whirl", "ship", "squid"];

export function newDanger(kind, config, random) {
  const [shortest, longest] = config.dangers.wait;
  const danger = { kind, wait: shortest + random() * (longest - shortest), age: null, x: 0, y: 0, direction: 1, eyeSeconds: 0, isNear: false };
  if (kind === "whirl") Object.assign(danger, placeWhirl(config, random));
  return danger;
}

// Rolled once when the trip starts, and saved, so loading the page again cannot dodge it.
export function rollDanger(save, config, random) {
  const roll = random();
  const pick = random();
  if (save.trip.storm || save.fisher.days <= config.dangers.calmDays || roll >= config.dangers.chance) return null;
  return newDanger(KINDS[Math.floor(pick * KINDS.length)], config, random);
}

// What is dangerous right now: "storm", "leak", "whirl", "ship", "squid" or null.
export function activeDanger(save) {
  const { trip } = save;
  if (!trip) return null;
  if (isStormy(save)) return "storm";
  if (trip.leak) return "leak";
  return trip.danger && trip.danger.age !== null ? trip.danger.kind : null;
}

// `isBusy`: a fish is on the line. `isAutopilot`: PULANG is sailing, and it knows how to avoid a whirlpool.
// Returns events that begin with the kind: "ship-warning", "ship-near", "ship-caught", "ship-survived"...
export function tickDanger(save, { isBusy, isAutopilot }, seconds, config) {
  const { danger, warnings } = save.trip;
  if (!danger) return [];
  if (danger.kind === "whirl") return tickWhirl(save, isAutopilot, seconds, config);
  if (danger.age === null) {
    if (isBusy || warnings > 0 || activeDanger(save)) return [];
    return danger.kind === "ship" ? startShip(save, seconds, config) : startSquid(save, seconds, config);
  }
  danger.age += seconds;
  return danger.kind === "ship" ? tickShip(save, config) : tickSquid(save, config);
}
