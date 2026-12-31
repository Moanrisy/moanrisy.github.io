// Everything you do at home: sell, shop and sleep. Also the family story.
import { rollWeather } from "./calendar.js";

// ---------- Family ----------

// Some emoji are made of many characters. The segmenter keeps them in one piece.
function lettersOf(text) {
  if (!globalThis.Intl?.Segmenter) return [...text];
  return Array.from(new Intl.Segmenter("id").segment(text), (part) => part.segment);
}

export function cleanName(text, config) {
  // Remove control characters, and the ones that turn the text around for everything after the name.
  const oneLine = String(text ?? "").replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069\s]+/gu, " ").trim();
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(oneLine)) return ""; // only invisible characters
  return lettersOf(oneLine).slice(0, config.longestName).join("").trim();
}

export function nameFisher(save, text, config, random = Math.random) {
  const name = cleanName(text, config);
  if (!name || save.screen !== "name") return false;
  save.fisher = { name, generation: save.graves.length + 1, days: 1, caught: 0, best: null, lifespan: rollLifespan(config, random) };
  save.screen = "home";
  save.isEvening = false;
  return true;
}

export function rollLifespan(config, random) {
  const [shortest, longest] = config.oldAge.days;
  return shortest + Math.floor(random() * (longest - shortest + 1));
}

export function isOld(fisher, config) {
  return fisher.days > fisher.lifespan - config.oldAge.greyDays;
}

// How a fisher can go. "age" is peaceful: at home, and nothing is lost.
export const CAUSES = ["gas", "storm", "whirl", "ship", "squid", "leak", "age"];

// After an accident, only the unsold fish are lost.
export function loseFisher(save, cause) {
  const { name, generation, days, caught, best } = save.fisher;
  const isPeaceful = cause === "age";
  save.graves.push({ name, generation, days, caught, best, day: save.day, fishLost: isPeaceful ? 0 : save.hold.length, cause });
  if (!isPeaceful) save.hold = [];
  save.trip = null;
  save.screen = "lost";
  return ["lost"];
}

// The child starts the next morning, with supplies like any other day.
export function startNextGeneration(save, config, random) {
  if (save.screen !== "lost") return [];
  save.screen = "name";
  return startMorning(save, config, random);
}

// ---------- Sleep ----------

export function sleep(save, config, random) {
  if (save.screen !== "home" || !save.isEvening) return [];
  if (save.fisher.days >= save.fisher.lifespan) {
    loseFisher(save, "age");
    save.money += config.oldAge.gift; // savings for the child
    save.stats.elders += 1;
    return ["passed-away"];
  }
  save.fisher.days += 1;
  return startMorning(save, config, random);
}

function startMorning(save, config, random) {
  save.day += 1;
  save.weather = rollWeather(save.day, config, random);
  save.isEvening = false;
  // Fill up to the free amount. If you already have more, you keep it.
  save.gas = Math.max(save.gas, config.gas.freeEachMorning);
  for (const [id, bait] of Object.entries(config.baits)) {
    save.bait[id] = Math.max(save.bait[id], bait.freeEachMorning);
  }
  return ["day-start"];
}

// ---------- Selling ----------

export function holdValue(save) {
  return save.hold.reduce((sum, one) => sum + one.price, 0);
}

export function sellAll(save) {
  if (save.hold.length === 0) return 0;
  const money = holdValue(save);
  earn(save, money);
  save.stats.sold += save.hold.length;
  save.hold = [];
  return money;
}

export function earn(save, money) {
  save.money += money;
  save.stats.earned += money;
}

// ---------- Shopping ----------
// Each buy function returns true if it worked, so the screen can say "not enough money".

function pay(save, price) {
  if (save.money < price) return false;
  save.money -= price;
  save.stats.spent += price;
  return true;
}

export function upgradeValue(save, id, config) {
  return config.upgrades[id].values[save.upgrades[id]];
}

// The price of the next level, or null when it is already the best.
export function upgradePrice(save, id, config) {
  return config.upgrades[id].prices[save.upgrades[id]] ?? null;
}

export function buyUpgrade(save, id, config) {
  const price = upgradePrice(save, id, config);
  if (price === null || !pay(save, price)) return false;
  save.upgrades[id] += 1;
  return true;
}

export function baitPackPrice(id, config) {
  return config.baits[id].price * config.baits[id].pack;
}

export function buyBait(save, id, config) {
  if (save.bait[id] + config.baits[id].pack > config.mostBait) return false;
  if (!pay(save, baitPackPrice(id, config))) return false;
  save.bait[id] += config.baits[id].pack;
  return true;
}

// Fills the tank, or buys as much as your money allows.
export function gasOffer(save, config) {
  const { unitsPerLiter, pricePerLiter } = config.gas;
  const space = upgradeValue(save, "tank", config) - save.gas;
  const litersNeeded = Math.ceil(space / unitsPerLiter - 0.001);
  const liters = Math.max(0, Math.min(litersNeeded, Math.floor(save.money / pricePerLiter)));
  return { litersNeeded: Math.max(0, litersNeeded), liters, price: liters * pricePerLiter };
}

export function buyGas(save, config) {
  const { liters, price } = gasOffer(save, config);
  if (liters === 0 || !pay(save, price)) return false;
  save.gas = Math.min(upgradeValue(save, "tank", config), save.gas + liters * config.gas.unitsPerLiter);
  return true;
}
