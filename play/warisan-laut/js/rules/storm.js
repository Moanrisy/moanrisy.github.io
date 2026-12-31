// The storm: a wall of clouds that rolls down from the open sea and chases the boat.
//
// save.trip.storm is null (no storm today), or { startsAt, y, isNear }.
//   y is null while it waits. Then it is the lower edge of the clouds on the map.
import { activeDanger } from "./dangers.js";
import { distance } from "./sea.js";
import { upgradeValue } from "./home.js";

// Rolled once, when the trip starts, and saved. So loading the page again cannot dodge a storm.
export function rollStorm(save, config, random) {
  const rules = config.storm;
  const roll = random();
  if (save.fisher.days <= rules.calmDays || roll >= rules.chance[save.weather]) return null;
  const [earliest, latest] = rules.startsBetween;
  return { startsAt: earliest + random() * (latest - earliest), y: null, isNear: false };
}

export function isStormy(save) {
  return Boolean(save.trip?.storm) && save.trip.storm.y !== null;
}

// The storm uses the speed of YOUR engine, so it is equally fair with every boat.
function stormSpeed(save, config) {
  return upgradeValue(save, "engine", config) * config.storm.speed;
}

// How long until it reaches the boat, if the boat stays where it is.
export function secondsToStorm(save, config) {
  return Math.max(0, (save.trip.y - save.trip.storm.y) / stormSpeed(save, config));
}

// `isBusy` is true when a fish is on the line: a storm never starts in the middle of that.
// Returns events: "storm-warning", "storm-near", "storm-caught".
export function tickStorm(save, isBusy, seconds, config) {
  const { trip } = save;
  const storm = trip?.storm;
  if (!storm) return [];

  if (storm.y === null) {
    const isFarOut = distance(trip, config.harbour) >= config.storm.minDistance;
    // Never two dangers at once, and an empty tank is a danger too.
    if (activeDanger(save) || trip.seconds < storm.startsAt || !isFarOut || isBusy || trip.warnings > 0) return [];
    storm.y = trip.y - config.storm.headStart * stormSpeed(save, config);
    return ["storm-warning"];
  }

  storm.y += stormSpeed(save, config) * seconds;
  if (storm.y >= trip.y) return ["storm-caught"];
  const isNear = secondsToStorm(save, config) < config.storm.nearSeconds;
  const isNews = isNear && !storm.isNear;
  storm.isNear ||= isNear; // say it only once
  return isNews ? ["storm-near"] : [];
}

// Call this when the boat reaches the harbour. Returns how much golden bait the escape earned.
export function escapeStorm(save, config) {
  if (!isStormy(save)) return 0;
  save.trip.storm = null; // or the gift could be taken twice
  save.stats.storms += 1;
  const before = save.bait.special;
  save.bait.special = Math.min(config.mostBait, before + config.storm.gift);
  return save.bait.special - before;
}
