// The save file: one plain object with everything the game remembers.
import { FISH_BY_ID } from "../data/fish.js";
import { ACHIEVEMENTS } from "../data/achievements.js";
import { SIGNS } from "./sea.js";
import { KINDS } from "./dangers.js";
import { CAUSES, cleanName } from "./home.js";

export const KEY = "warisan-laut-save";
const SCREENS = ["name", "home", "sea", "lost"];

export function newSave(config) {
  return {
    version: 1,
    screen: "name", // "name", "home", "sea" or "lost"
    isEvening: false,
    day: 1,
    weather: "cerah",
    money: config.startMoney,
    gas: config.upgrades.tank.values[0], // the first tank is a present
    bait: { basic: config.baits.basic.freeEachMorning, shrimp: 3, special: 0 },
    selectedBait: "basic",
    upgrades: { rod: 0, engine: 0, tank: 0, box: 0 },
    hold: [], // fish that are not sold yet
    collection: {},
    achievements: {},
    stats: { caught: 0, escaped: 0, perfect: 0, treasures: 0, atNight: 0, inRain: 0, earned: 0, spent: 0, sold: 0, trips: 0, storms: 0, whirls: 0, ships: 0, squids: 0, leaks: 0, elders: 0 },
    fisher: null,
    graves: [],
    trip: null,
    isMuted: false,
    hasSeenHelp: { steer: false, fish: false, reel: false, storm: false, whirl: false, ship: false, squid: false, leak: false },
  };
}

export function writeSave(storage, save) {
  try {
    storage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false; // blocked or full: the game still works, it just cannot remember
  }
}

export function readSave(storage, config) {
  let text = null;
  try {
    text = storage.getItem(KEY);
    const old = JSON.parse(text);
    if (old?.version === 1) return repairSave(old, config);
  } catch { /* blocked or damaged */ }
  // We cannot read it, and the new game will soon write over it. Keep a copy, so it is never lost.
  try {
    if (text) storage.setItem(`${KEY}-backup`, text);
  } catch { /* no space: nothing more we can do */ }
  return newSave(config);
}

// Never trust a save file completely: it can be old, edited or half broken.
// We start with a fresh save and only copy the values that make sense.
export function repairSave(old, config) {
  const save = newSave(config);
  if (!isObject(old) || old.version !== 1) return save;

  save.day = whole(old.day, 1, 1e6, save.day);
  save.money = whole(old.money, 0, 1e12, save.money);
  save.weather = ["cerah", "hujan"].includes(old.weather) ? old.weather : "cerah";
  save.isEvening = old.isEvening === true;
  save.isMuted = old.isMuted === true;

  for (const id of Object.keys(save.upgrades)) save.upgrades[id] = whole(old.upgrades?.[id], 0, 3, 0);
  for (const id of Object.keys(save.bait)) save.bait[id] = whole(old.bait?.[id], 0, config.mostBait, save.bait[id]);
  for (const id of Object.keys(save.stats)) save.stats[id] = whole(old.stats?.[id], 0, 1e12, 0);
  for (const id of Object.keys(save.hasSeenHelp)) save.hasSeenHelp[id] = old.hasSeenHelp?.[id] === true;
  if (Object.hasOwn(save.bait, old.selectedBait)) save.selectedBait = old.selectedBait;
  save.gas = number(old.gas, 0, config.upgrades.tank.values[save.upgrades.tank], config.gas.freeEachMorning);

  save.hold = list(old.hold).map(repairFish).filter(Boolean).slice(0, config.upgrades.box.values[save.upgrades.box]);
  for (const id of Object.keys(FISH_BY_ID)) {
    const entry = isObject(old.collection) ? old.collection[id] : null;
    if (!isObject(entry)) continue;
    save.collection[id] = {
      count: whole(entry.count, 1, 1e9, 1),
      size: whole(entry.size, 1, 1e4, FISH_BY_ID[id].size[0]),
      quality: whole(entry.quality, 0, 3, 0),
      day: whole(entry.day, 1, 1e6, 1),
    };
  }
  for (const { id } of ACHIEVEMENTS) {
    if (old.achievements?.[id]) save.achievements[id] = whole(old.achievements[id], 1, 1e6, 1);
  }
  save.graves = list(old.graves).map((one) => repairPerson(one, config)).filter(Boolean);
  save.fisher = repairPerson(old.fisher, config);
  if (save.fisher) {
    const { lifespan } = old.fisher;
    // Families from before old age existed get some more days, so nobody is gone on the first evening.
    // Not random: two phones of one family must repair the same save in the same way.
    save.fisher.lifespan = Number.isInteger(lifespan) && lifespan >= 1
      ? lifespan
      : Math.max(config.oldAge.days[1], save.fisher.days + 3);
  }
  save.trip = repairTrip(old.trip, config);

  save.screen = SCREENS.includes(old.screen) ? old.screen : "name";
  // These screens need something to show. Without it, go to the closest screen that works.
  if (save.screen === "lost" && save.graves.length === 0) save.screen = "name";
  if (["home", "sea"].includes(save.screen) && !save.fisher) save.screen = "name";
  if (save.screen === "sea" && !save.trip) save.screen = "home";
  if (save.screen !== "sea") save.trip = null;
  return save;
}

function repairFish(one) {
  const fish = Object.hasOwn(FISH_BY_ID, one?.id) ? FISH_BY_ID[one.id] : null;
  if (!fish) return null;
  return {
    id: fish.id,
    size: whole(one.size, 1, 1e4, fish.size[0]),
    quality: whole(one.quality, 0, 3, 0),
    price: whole(one.price, 0, fish.price * 2, fish.price),
  };
}

function repairPerson(one, config) {
  const name = typeof one?.name === "string" ? cleanName(one.name, config) : "";
  if (!name) return null;
  const person = {
    name,
    generation: whole(one.generation, 1, 1e6, 1),
    days: whole(one.days, 1, 1e6, 1),
    caught: whole(one.caught, 0, 1e9, 0),
    best: repairFish(one.best),
  };
  if (one.day !== undefined) person.day = whole(one.day, 1, 1e6, 1);
  if (one.fishLost !== undefined) person.fishLost = whole(one.fishLost, 0, 1e3, 0);
  if (one.cause !== undefined) person.cause = CAUSES.includes(one.cause) ? one.cause : "gas";
  return person;
}

function repairTrip(old, config) {
  if (!isObject(old)) return null;
  const { harbour, world } = config;
  return {
    x: number(old.x, 12, world.width - 12, harbour.x),
    y: number(old.y, 12, config.shoreY, harbour.y),
    angle: number(old.angle, -7, 7, -Math.PI / 2),
    seconds: number(old.seconds, 0, 1e9, 0),
    isAnchored: old.isAnchored === true,
    storm: repairStorm(old.storm, config),
    danger: repairDanger(old.danger, config),
    leak: isObject(old.leak) ? { water: number(old.leak.water, 0, 1, 0), isNear: old.leak.isNear === true } : null,
    bumps: whole(old.bumps, 0, 1e6, 0),
    isTouching: old.isTouching === true,
    warnings: whole(old.warnings, 0, 2, 0),
    spots: list(old.spots).filter((spot) =>
      Number.isFinite(spot?.x) && Number.isFinite(spot?.y) && Number.isFinite(spot?.stock) && SIGNS.includes(spot?.sign)),
  };
}

function repairDanger(old, config) {
  if (!isObject(old) || !KINDS.includes(old.kind)) return null;
  if (!Number.isFinite(old.x) || !Number.isFinite(old.y)) return null;
  return {
    kind: old.kind,
    wait: number(old.wait, -10, config.dangers.wait[1], 0),
    age: Number.isFinite(old.age) ? number(old.age, 0, 1e6, 0) : null,
    x: number(old.x, 0, config.world.width, 0),
    y: number(old.y, 0, config.world.height, 0),
    direction: old.direction === -1 ? -1 : 1,
    eyeSeconds: number(old.eyeSeconds, 0, 10, 0),
    isNear: old.isNear === true,
  };
}

function repairStorm(old, config) {
  if (!isObject(old)) return null;
  return {
    startsAt: number(old.startsAt, 0, 1e9, config.storm.startsBetween[1]),
    y: Number.isFinite(old.y) ? number(old.y, -1e4, config.shoreY, 0) : null,
    isNear: old.isNear === true,
  };
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function number(value, low, high, fallback) {
  return Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : fallback;
}

function whole(value, low, high, fallback) {
  return Math.round(number(value, low, high, fallback));
}
