import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { CONFIG as config } from "../play/warisan-laut/js/config.js";
import { FISH, FISH_BY_ID } from "../play/warisan-laut/js/data/fish.js";
import { ACHIEVEMENTS } from "../play/warisan-laut/js/data/achievements.js";
import { SEASONS, TIMES, seasonOf, timeOfDay } from "../play/warisan-laut/js/rules/calendar.js";
import { areaAt, distance, makeSpots, SIGNS } from "../play/warisan-laut/js/rules/sea.js";
import * as home from "../play/warisan-laut/js/rules/home.js";
import * as voyage from "../play/warisan-laut/js/rules/voyage.js";
import * as fishing from "../play/warisan-laut/js/rules/fishing.js";
import { newMinigame, stepMinigame } from "../play/warisan-laut/js/rules/minigame.js";
import { newSave, readSave, repairSave, writeSave } from "../play/warisan-laut/js/rules/save.js";
import { unlockAchievements } from "../play/warisan-laut/js/rules/achievements.js";

// Random numbers that are the same in every test run, so a failure can be repeated.
function seeded(seed = 1) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}
function atHome(name = "Budi") {
  const save = newSave(config);
  home.nameFisher(save, name, config);
  return save;
}
function atSea(random = seeded()) {
  const save = atHome();
  voyage.startTrip(save, config, random);
  return save;
}
function sailTo(save, target, seconds = 200) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    events.push(...voyage.sail(save, target, 1 / 60, config));
    if (events.includes("arrived") || events.includes("out-of-gas")) break;
  }
  return events;
}
// A player with slow reactions: sees where things were 0.2 seconds ago.
function playMinigame(fish, barSize, random, fps = 60) {
  const game = newMinigame(fish, barSize, false, random);
  const seen = [];
  for (let i = 0; i < fps * 120 && !game.result; i++) {
    seen.push({ fish: game.fish, bar: game.bar, speed: game.barSpeed });
    const old = seen[Math.max(0, seen.length - 1 - Math.round(fps * 0.2))];
    stepMinigame(game, old.fish > old.bar + old.speed * 0.35 + barSize / 2, 1 / fps, config, random);
  }
  return game;
}
const winRate = (fish, bar, fps) => {
  const random = seeded(7);
  let wins = 0;
  for (let i = 0; i < 150; i++) if (playMinigame(fish, bar, random, fps).result === "caught") wins++;
  return wins / 150;
};

// ---------- Fish ----------
test("there are 24 fish, 6 in each area, and each has a picture", () => {
  assert.equal(FISH.length, 24);
  assert.equal(Object.keys(FISH_BY_ID).length, 24);
  for (const area of config.areas) assert.equal(FISH.filter((f) => f.area === area.id).length, 6);
  for (const f of FISH) assert.ok(existsSync(join(import.meta.dirname, `../play/warisan-laut/fish/${f.id}.svg`)), f.id);
});
test("something always bites, everywhere and at any time", () => {
  for (const area of config.areas) for (const time of TIMES) for (const season of SEASONS) for (const weather of ["cerah", "hujan"]) {
    assert.ok(fishing.fishPool({ area: area.id, time, season, weather, sign: null, rare: 1 }, config).length > 0);
  }
});
test("every fish can be caught, and its favourite sign helps", () => {
  for (const f of FISH) {
    const place = { area: f.area, time: f.times[0], season: f.seasons[0], weather: f.weather[0], rare: 1 };
    const weight = (sign) => fishing.fishPool({ ...place, sign }, config).find((i) => i.fish === f).weight;
    assert.ok(weight(f.sign) > weight(null));
  }
});

// ---------- Calendar ----------
test("the day goes pagi, siang, malam and then stays night", () => {
  const at = (s) => timeOfDay(s, config);
  assert.deepEqual([at(0), at(config.secondsPerTime), at(config.secondsPerTime * 2), at(99999)], ["pagi", "siang", "malam", "malam"]);
});
test("seasons change every 7 days", () => {
  assert.deepEqual([1, 7, 8, 14, 15].map((d) => seasonOf(d, config)), ["kemarau", "kemarau", "hujan", "hujan", "kemarau"]);
});

// ---------- Map ----------
test("spots are in free water, and three are always close to home", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const spots = makeSpots(config, seeded(seed));
    assert.equal(spots.length, 24);
    for (const spot of spots) {
      assert.equal(areaAt(spot.y, config).id, spot.id.split("-")[0]);
      assert.ok(SIGNS.includes(spot.sign));
      for (const island of config.islands) assert.ok(distance(spot, island) > island.radius + config.boat.radius);
    }
    const near = spots.filter((s) => distance(s, config.harbour) * 2 * config.gas.detour < config.gas.freeEachMorning);
    assert.ok(near.length >= 3);
  }
});

// ---------- Sailing ----------
test("sailing uses gas, waiting does not", () => {
  const save = atSea();
  const gas = save.gas;
  sailTo(save, { x: 310, y: 1500 });
  const used = gas - save.gas;
  assert.ok(used > 70 && used < 90, String(used));
  const after = save.gas;
  voyage.sail(save, { x: save.trip.x, y: save.trip.y }, 1, config);
  assert.equal(save.gas, after);
});
test("the boat finds its way home around every island, from everywhere", () => {
  for (let x = 20; x <= 600; x += 29) for (let y = 45; y <= 1580; y += 61) {
    const save = atSea();
    save.upgrades.tank = 3;
    save.gas = 1e6;
    Object.assign(save.trip, { x, y });
    if (config.islands.some((island) => distance(island, save.trip) < island.radius + config.boat.radius)) continue;
    const needed = voyage.gasToGetHome(save.trip, config);
    let t = 0;
    while (!voyage.isInHarbour(save.trip, config) && t < 120) { voyage.sail(save, config.harbour, 1 / 30, config); t += 1 / 30; }
    assert.ok(t < 120, `stuck from ${x},${y} at ${save.trip.x},${save.trip.y}`);
    assert.ok(1e6 - save.gas <= needed + 8, `the gas bar lied from ${x},${y}: ${1e6 - save.gas} > ${needed}`);
  }
});
test("a finger on an island does not waste gas forever", () => {
  for (const island of config.islands) {
    const save = atSea();
    save.gas = 1e6;
    Object.assign(save.trip, { x: island.x + 60, y: island.y + 40 });
    const events = sailTo(save, { x: island.x + 1, y: island.y - 1 }, 20);
    assert.ok(events.includes("arrived"), JSON.stringify(island));
  }
});
test("the boat stays in the sea and out of islands, even with huge frames", () => {
  const random = seeded(3);
  const save = atSea();
  for (let i = 0; i < 3000; i++) {
    save.gas = 1000;
    voyage.sail(save, { x: random() * 900 - 150, y: random() * 2200 - 200 }, random() * 0.5, config);
    const { x, y } = save.trip;
    assert.ok(x >= 0 && x <= config.world.width && y >= 0 && y <= config.shoreY);
    for (const island of config.islands) assert.ok(distance(save.trip, island) >= island.radius + config.boat.radius - 0.5);
  }
});
test("the boat stops at the last safe moment, after an early warning", () => {
  for (const level of [0, 1, 2, 3]) for (const gas of [600, 1000]) for (const x of [40, 310, 580]) {
    const save = atSea();
    save.upgrades.engine = level;
    save.gas = gas;
    let warnedAt = null;
    let time = 0;
    let events = [];
    while (!events.includes("last-chance")) {
      events = voyage.sail(save, { x, y: 40 }, 1 / 60, config);
      time += 1 / 60;
      if (events.includes("low-gas")) warnedAt = time;
      assert.ok(time < 60);
    }
    assert.ok(time - warnedAt > 1.5, `${level} ${gas} ${x}: only ${time - warnedAt} seconds`);
    while (!voyage.isInHarbour(save.trip, config)) {
      assert.ok(!voyage.sail(save, config.harbour, 1 / 60, config).includes("out-of-gas"));
    }
  }
});
test("whoever goes home at the last chance always gets home, from any direction", () => {
  const random = seeded(11);
  let stops = 0;
  for (let i = 0; i < 1500; i++) {
    const save = atSea();
    save.upgrades.engine = i % 4;
    save.upgrades.tank = 3;
    Object.assign(save.trip, { x: 20 + random() * 580, y: 60 + random() * 1400 });
    if (config.islands.some((island) => distance(island, save.trip) < island.radius + 8)) continue;
    save.gas = voyage.gasToGetHome(save.trip, config) + 15 + random() * 250;
    // Sail in random directions, at the frame speed of a slow phone, until the boat stops itself.
    let events = [];
    for (let turn = 0; turn < 40 && !events.includes("last-chance"); turn++) {
      const target = { x: random() * 620, y: random() * 1600 };
      for (let frame = 0; frame < 20 && !events.includes("last-chance"); frame++) {
        events = voyage.sail(save, target, 1 / 20, config);
        assert.ok(!events.includes("out-of-gas"));
      }
    }
    if (!events.includes("last-chance")) continue;
    stops++;
    while (!voyage.isInHarbour(save.trip, config)) {
      assert.ok(!voyage.sail(save, config.harbour, 1 / 20, config).includes("out-of-gas"), `lost in case ${i}`);
    }
  }
  assert.ok(stops > 500, String(stops));
});
test("you can still sail on after the last chance, and only then get lost", () => {
  const save = atSea();
  assert.ok(!sailTo(save, { x: 310, y: 40 }, 0.1).includes("out-of-gas"));
  const events = sailTo(save, { x: 310, y: 40 });
  assert.ok(events.indexOf("last-chance") >= 0 && events.at(-1) === "out-of-gas");
  assert.equal(events.filter((event) => event === "last-chance").length, 1);
});
test("a late tap does not throw away the next bait", () => {
  const save = atSea();
  const session = { ...fishing.newSession(), phase: "bite", fishId: "teri", bait: "basic" };
  assert.deepEqual(fishing.tickFishing(save, session, false, 5, config, seeded()), ["missed"]);
  assert.deepEqual(fishing.press(save, session, config, seeded()), []);
  fishing.tickFishing(save, session, false, 1, config, seeded());
  assert.deepEqual(fishing.press(save, session, config, seeded()), ["cast"]);
});
test("no gas at sea ends the trip, but in the harbour it is safe", () => {
  const save = atSea();
  save.gas = 5;
  save.trip.y = 1200;
  assert.ok(sailTo(save, { x: 310, y: 1000 }).includes("out-of-gas"));
  const lucky = atSea();
  lucky.gas = 1;
  assert.ok(sailTo(lucky, { x: 310, y: 1000 }, 1).includes("saved-by-harbour"));
});
test("you can only dock at home", () => {
  const save = atSea();
  save.trip.y = 1000;
  assert.deepEqual(voyage.dock(save, config), []);
  save.trip.y = config.harbour.y;
  voyage.dock(save, config);
  assert.equal(save.screen, "home");
  assert.ok(save.isEvening);
});

// ---------- Family ----------
test("names are cleaned", () => {
  assert.equal(home.cleanName("  Pak \n Budi  ", config), "Pak Budi");
  assert.equal(home.cleanName("   ", config), "");
  assert.equal([...home.cleanName("🐟".repeat(50), config)].length, config.longestName);
  assert.equal(home.cleanName("👨‍👩‍👧 Ayu", config), "👨‍👩‍👧 Ayu");
  assert.equal(home.cleanName("\u200b\u200b", config), "");
  assert.equal(home.nameFisher(newSave(config), " ", config), false);
});
test("the child keeps everything except the unsold fish", () => {
  const save = atSea();
  Object.assign(save, { money: 777, gas: 0, hold: [{ id: "teri", size: 5, quality: 0, price: 3000 }] });
  save.upgrades.rod = 2;
  save.collection.teri = { count: 1, size: 5, quality: 0, day: 1 };
  save.fisher.best = save.hold[0];
  home.loseFisher(save, "gas");
  assert.equal(save.screen, "lost");
  home.startNextGeneration(save, config, seeded());
  assert.ok(home.nameFisher(save, "Sari", config));
  assert.equal(save.graves[0].name, "Budi");
  assert.equal(save.graves[0].best.id, "teri");
  assert.equal(save.fisher.generation, 2);
  assert.deepEqual([save.money, save.upgrades.rod, save.hold.length, save.collection.teri.count], [777, 2, 0, 1]);
  assert.ok(save.gas >= config.gas.freeEachMorning);
});
test("every morning there is free gas and bait, but never less than you had", () => {
  const save = atHome();
  Object.assign(save, { isEvening: true, gas: 0, money: 0 });
  save.bait = { basic: 0, shrimp: 0, special: 0 };
  home.sleep(save, config, seeded());
  assert.equal(save.gas, config.gas.freeEachMorning);
  assert.equal(save.bait.basic, config.baits.basic.freeEachMorning);
  Object.assign(save, { isEvening: true, gas: 950 });
  save.bait.basic = 50;
  home.sleep(save, config, seeded());
  assert.deepEqual([save.gas, save.bait.basic], [950, 50]);
});

// ---------- Shop ----------
test("you cannot buy what you cannot pay", () => {
  const save = atHome();
  save.money = 100;
  assert.equal(home.buyUpgrade(save, "rod", config), false);
  assert.equal(home.buyBait(save, "special", config), false);
  save.gas = 0;
  assert.equal(home.buyGas(save, config), false);
  assert.equal(save.money, 100);
});
test("upgrades stop at the best level", () => {
  const save = atHome();
  save.money = 1e9;
  for (const id of Object.keys(config.upgrades)) {
    for (let i = 0; i < 3; i++) assert.ok(home.buyUpgrade(save, id, config));
    assert.equal(home.buyUpgrade(save, id, config), false);
    assert.equal(home.upgradePrice(save, id, config), null);
  }
});
test("gas fills the tank, or as much as the money allows", () => {
  const save = atHome();
  Object.assign(save, { gas: 550.4, money: 1e6 });
  home.buyGas(save, config);
  assert.equal(save.gas, 1000);
  assert.equal(home.gasOffer(save, config).litersNeeded, 0);
  Object.assign(save, { gas: 0, money: 4500 });
  home.buyGas(save, config);
  assert.deepEqual([save.gas, save.money], [200, 500]);
});
test("the best tank can visit the far end and come back", () => {
  const far = (config.areas.at(-1).to) * 2 * config.gas.detour;
  assert.ok(config.upgrades.tank.values.at(-1) > far);
});

// ---------- Fishing ----------
function fishOnce(save, random, holdWell = true) {
  const session = fishing.newSession();
  const seen = fishing.press(save, session, config, random);
  for (let i = 0; i < 60 * 200 && session.phase !== "ready" && session.phase !== "result"; i++) {
    if (session.phase === "bite") seen.push(...fishing.press(save, session, config, random));
    const g = session.game;
    const isHolding = holdWell && g && g.fish > g.bar + g.barSpeed * 0.35 + g.barSize / 2;
    seen.push(...fishing.tickFishing(save, session, isHolding, 1 / 60, config, random));
  }
  return { session, seen };
}
test("cast, bite, reel and catch", () => {
  const random = seeded(5);
  const save = atSea(random);
  const spot = save.trip.spots[0];
  Object.assign(save.trip, { x: spot.x, y: spot.y });
  const stock = spot.stock;
  voyage.dropAnchor(save);
  const { session, seen } = fishOnce(save, random);
  assert.deepEqual(seen.filter((e) => e !== "treasure"), ["cast", "bite", "hooked", "caught"]);
  assert.equal(save.hold.length, 1);
  assert.ok(session.result.isNew);
  assert.equal(spot.stock, stock - 1);
  assert.equal(save.bait.basic, config.baits.basic.freeEachMorning - 1);
  assert.equal(home.sellAll(save), session.result.price);
});
test("a fish you ignore gets away, and tapping early does nothing", () => {
  const save = atSea();
  const session = fishing.newSession();
  fishing.press(save, session, config, seeded());
  assert.deepEqual(fishing.press(save, session, config, seeded()), []);
  assert.equal(session.phase, "waiting");
  const seen = [];
  for (let i = 0; i < 2000 && session.phase !== "ready"; i++) seen.push(...fishing.tickFishing(save, session, false, 1 / 60, config, seeded()));
  assert.deepEqual(seen, ["bite", "missed"]);
});
test("a full box or no bait stops the cast without losing anything", () => {
  const save = atSea();
  save.hold = Array(8).fill({ id: "teri", size: 5, quality: 0, price: 3000 });
  assert.deepEqual(fishing.press(save, fishing.newSession(), config, seeded()), ["box-full"]);
  assert.equal(save.bait.basic, 12);
  save.hold = [];
  save.bait = { basic: 0, shrimp: 0, special: 0 };
  assert.deepEqual(fishing.press(save, fishing.newSession(), config, seeded()), ["no-bait"]);
});
test("an empty bait switches to worms, but never to expensive bait", () => {
  const save = atSea();
  save.bait = { basic: 2, shrimp: 0, special: 1 };
  save.selectedBait = "shrimp";
  assert.equal(fishing.usableBait(save), "basic");
  save.bait.basic = 0;
  assert.equal(fishing.usableBait(save), null);
});
test("the protected fish is released and rewarded", () => {
  const save = atSea();
  const session = { ...fishing.newSession(), phase: "reeling", fishId: "raja-laut", bait: "basic", game: newMinigame(FISH_BY_ID["raja-laut"], 0.4, false, seeded()) };
  session.game.progress = 0.9999;
  session.game.bar = 0.05;
  const money = save.money;
  fishing.tickFishing(save, session, false, 0.05, config, seeded());
  assert.equal(session.phase, "result");
  assert.equal(save.hold.length, 0);
  assert.ok(save.money >= money + FISH_BY_ID["raja-laut"].price);
  assert.ok(save.collection["raja-laut"]);
});

// ---------- Minigame balance ----------
test("easy fish are easy, hard fish need a better rod", () => {
  const [first, , , best] = config.upgrades.rod.values;
  assert.ok(winRate(FISH_BY_ID.teri, first) > 0.97);
  assert.ok(winRate(FISH_BY_ID.kembung, first) > 0.93);
  assert.ok(winRate(FISH_BY_ID.marlin, best) > 0.55, `marlin ${winRate(FISH_BY_ID.marlin, best)}`);
  assert.ok(winRate(FISH_BY_ID["raja-laut"], best) > 0.4, `raja ${winRate(FISH_BY_ID["raja-laut"], best)}`);
  assert.ok(winRate(FISH_BY_ID.marlin, first) < winRate(FISH_BY_ID.marlin, best) - 0.1);
});
test("doing nothing, or always holding, does not catch a normal fish", () => {
  for (const isHolding of [false, true]) {
    let wins = 0;
    const random = seeded(9);
    for (let i = 0; i < 100; i++) {
      const game = newMinigame(FISH_BY_ID.tongkol, 0.27, false, random);
      while (!game.result) stepMinigame(game, isHolding, 1 / 60, config, random);
      if (game.result === "caught") wins++;
    }
    assert.ok(wins < 25, `${isHolding}: ${wins}`);
  }
});
test("the minigame is equally hard on slow and fast phones", () => {
  const f = FISH_BY_ID.tuna;
  assert.ok(Math.abs(winRate(f, 0.37, 30) - winRate(f, 0.37, 120)) < 0.15);
});

// ---------- Achievements ----------
test("an achievement is given once, with its prize", () => {
  const save = atHome();
  save.stats.caught = 1;
  assert.deepEqual(unlockAchievements(save).map((a) => a.id), ["first-fish"]);
  assert.equal(save.money, config.startMoney + 5000);
  assert.deepEqual(unlockAchievements(save), []);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
});

// ---------- Saving ----------
const fakeStorage = (text) => ({ text, getItem() { return this.text; }, setItem(_, t) { this.text = t; } });
test("a save at sea comes back exactly the same", () => {
  const random = seeded(4);
  const save = atSea(random);
  fishOnce(save, random);
  sailTo(save, { x: 400, y: 1450 });
  const storage = fakeStorage();
  writeSave(storage, save);
  assert.deepEqual(readSave(storage, config), save);
});
test("damaged saves never crash the game", () => {
  const good = atSea();
  good.graves = [{ name: "A", generation: 1, days: 1, caught: 0, best: null }];
  const junk = [undefined, null, "x", -5, 1e99, [], {}, true, { id: "toString" }];
  for (const key of Object.keys(good)) for (const value of junk) {
    const save = repairSave({ ...structuredClone(good), [key]: value }, config);
    assert.ok(save.gas >= 0 && save.day >= 1);
    if (save.screen === "sea") assert.ok(save.trip && save.fisher);
    if (save.screen === "home") assert.ok(save.fisher);
  }
  for (const text of ["", "{", "null", "[]", '{"version":1}', '{"version":99}']) {
    assert.equal(readSave(fakeStorage(text), config).screen, "name");
  }
  assert.equal(readSave(null, config).screen, "name");
  const kept = [];
  readSave({ getItem: () => '{"version":99}', setItem: (key, text) => kept.push(key, text) }, config);
  assert.deepEqual(kept, ["warisan-laut-save-backup", '{"version":99}']); // a save we cannot read is never lost
  assert.equal(writeSave(null, good), false);
});
