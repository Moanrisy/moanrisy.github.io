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
import * as storms from "../play/warisan-laut/js/rules/storm.js";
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
test("you steer from behind: left behind goes right, right behind goes left, middle goes straight", () => {
  // For all 8 directions the boat can face. `side` is -1 for behind on the left, 1 for behind on the right.
  for (let i = 0; i < 8; i++) {
    for (const side of [-1, 0, 1]) {
      const save = atSea();
      const angle = (i * Math.PI) / 4;
      Object.assign(save.trip, { x: 300, y: 1300, angle });
      const behind = angle + Math.PI - side * 0.6; // y points down, so angles grow clockwise
      const finger = { x: 300 + Math.cos(behind) * 40, y: 1300 + Math.sin(behind) * 40 };
      voyage.steer(save, voyage.pushedFrom(save.trip, finger, config), 0.1, config);
      const turn = Math.atan2(Math.sin(save.trip.angle - angle), Math.cos(save.trip.angle - angle));
      const most = config.steering.turnSpeed * 0.1;
      assert.ok(Math.abs(turn + side * most) < 0.01, `direction ${i}, side ${side}: turned ${turn}`);
    }
  }
});
test("the boat turns slowly, but always ends up in the wanted direction", () => {
  for (const engine of [0, 3]) for (const wanted of [0, 1.5, 3.1, -2]) {
    const save = atSea();
    save.gas = 1e6;
    save.upgrades.engine = engine;
    Object.assign(save.trip, { x: 300, y: 1290, angle: 0 });
    const start = { x: 300, y: 1290 };
    const target = () => ({ x: save.trip.x + Math.cos(wanted) * 100, y: save.trip.y + Math.sin(wanted) * 100 });
    let seconds = 0;
    while (Math.cos(save.trip.angle - wanted) < 0.9999) {
      voyage.steer(save, target(), 1 / 60, config);
      seconds += 1 / 60;
      assert.ok(seconds < 1.5, "never finished the turn");
    }
    assert.ok(Math.abs(seconds - Math.abs(wanted) / config.steering.turnSpeed) < 0.05);
    assert.ok(distance(save.trip, start) < 80, "the turn needs too much room");
  }
});
test("a boat against a coast or the edge of the map can always turn away", () => {
  const places = [[12, 1300, Math.PI], [608, 1300, 0], ...config.islands.map((one) => [one.x, one.y + one.radius + config.boat.radius, -Math.PI / 2])];
  for (const [x, y, angle] of places) for (const wobble of [-0.1, 0.1]) {
    const save = atSea();
    save.gas = 1e6;
    Object.assign(save.trip, { x, y, angle });
    const away = angle + Math.PI + wobble;
    for (let t = 0; t < 4; t += 1 / 60) {
      voyage.steer(save, { x: save.trip.x + Math.cos(away) * 100, y: save.trip.y + Math.sin(away) * 100 }, 1 / 60, config);
    }
    assert.ok(distance(save.trip, { x, y }) > 80, `stuck at ${x},${y}`);
  }
});
test("turning around by hand at the last chance still gets you home", () => {
  for (const engine of [0, 1, 2, 3]) for (const x of [40, 230, 310, 420, 580]) for (const gas of [600, 1500]) for (const lean of [-0.3, 0.3]) {
    const save = atSea();
    save.upgrades.engine = engine;
    save.gas = gas;
    let events = [];
    for (let t = 0; t < 90 && !events.includes("last-chance"); t += 1 / 60) {
      events = voyage.steer(save, { x: x + lean * 100, y: -500 }, 1 / 60, config);
    }
    assert.ok(events.includes("last-chance"));
    for (let t = 0; t < 90 && !voyage.isInHarbour(save.trip, config); t += 1 / 60) {
      const place = { ...config.harbour };
      assert.ok(!voyage.steer(save, place, 1 / 60, config).includes("out-of-gas"), `engine ${engine}, x ${x}, gas ${gas}`);
    }
    assert.ok(voyage.isInHarbour(save.trip, config));
  }
});
test("a finger on the boat itself goes straight on", () => {
  const { trip } = atSea();
  const target = voyage.pushedFrom(trip, { x: trip.x, y: trip.y }, config);
  assert.ok(Math.abs(target.x - trip.x) < 0.01 && target.y < trip.y - 50);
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
  assert.deepEqual(fishing.tickFishing(save, session, REST, 5, config, seeded()), ["missed"]);
  assert.deepEqual(fishing.press(save, session, config, seeded()), []);
  fishing.tickFishing(save, session, REST, 1, config, seeded());
  assert.deepEqual(fishing.press(save, session, config, seeded()), []);
  assert.equal(session.phase, "charging");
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

// ---------- Storm ----------
function inStorm({ x, y, engine = 0, gas = 600 }) {
  const save = atSea();
  save.upgrades.engine = engine;
  save.gas = gas;
  Object.assign(save.trip, { x, y, seconds: 100, storm: { startsAt: 0, y: null, isNear: false } });
  assert.deepEqual(storms.tickStorm(save, false, 1 / 30, config), ["storm-warning"]);
  return save;
}
const onIsland = (place) => config.islands.some((island) => distance(island, place) < island.radius + config.boat.radius);

// A person steers: first surprised, then towards home, but never in a perfectly straight line.
function flee(save, { surprise, isSailingAway = false, wobble = 0 }) {
  let least = Infinity;
  for (let t = 0; t < 120; t += 1 / 30) {
    const { trip } = save;
    if (t >= surprise) {
      const angle = Math.atan2(config.harbour.y - trip.y, config.harbour.x - trip.x) + Math.sin(t * 1.3) * wobble;
      voyage.steer(save, { x: trip.x + Math.cos(angle) * 100, y: trip.y + Math.sin(angle) * 100 }, 1 / 30, config);
    } else if (isSailingAway) voyage.steer(save, { x: trip.x, y: trip.y - 100 }, 1 / 30, config);
    if (voyage.isInHarbour(trip, config)) return { isSafe: true, least };
    if (storms.tickStorm(save, false, 1 / 30, config).includes("storm-caught")) return { isSafe: false, least };
    least = Math.min(least, storms.secondsToStorm(save, config));
  }
  return { isSafe: false, least };
}
test("whoever steers home soon enough always escapes the storm, from everywhere", () => {
  for (const engine of [0, 3]) for (const player of [
    { surprise: 4, wobble: 0.6 },
    { surprise: 3, wobble: 0.6, isSailingAway: true },
  ]) for (let x = 20; x <= 600; x += 58) for (let y = 60; y <= 1500; y += 72) {
    if (onIsland({ x, y }) || distance({ x, y }, config.harbour) < config.storm.minDistance) continue;
    const save = inStorm({ x, y, engine });
    assert.ok(flee(save, player).isSafe, `caught from ${x},${y} engine ${engine} ${JSON.stringify(player)}`);
    assert.equal(save.gas, 600); // the wind pushes, so gas cannot run out on the way
  }
});
test("whoever ignores the storm is caught", () => {
  for (const isSailingAway of [false, true]) {
    assert.equal(flee(inStorm({ x: 310, y: 900 }), { surprise: 60, isSailingAway }).isSafe, false);
  }
});
test("no storm in the first days, near home, with a fish on the line, or when gas is low", () => {
  const save = atHome();
  save.weather = "hujan";
  for (const [days, expected] of [[config.storm.calmDays, false], [config.storm.calmDays + 1, true]]) {
    save.fisher.days = days;
    assert.equal(storms.rollStorm(save, config, () => 0) !== null, expected);
  }
  assert.equal(storms.rollStorm(save, config, () => 0.99), null);
  const tick = (change, isBusy = false) => {
    const one = atSea();
    Object.assign(one.trip, { y: 900, seconds: 100, storm: { startsAt: 50, y: null, isNear: false }, ...change });
    return storms.tickStorm(one, isBusy, 1 / 30, config);
  };
  assert.deepEqual(tick({}), ["storm-warning"]);
  for (const change of [{ seconds: 10 }, { y: 1500 }, { warnings: 1 }, { storm: null }]) assert.deepEqual(tick(change), []);
  assert.deepEqual(tick({}, true), []);
});
test("the storm warns twice, also while you are fishing", () => {
  const save = inStorm({ x: 310, y: 900 });
  voyage.dropAnchor(save);
  const seen = [];
  while (!seen.includes("storm-caught")) seen.push(...storms.tickStorm(save, true, 1 / 60, config));
  assert.deepEqual(seen, ["storm-near", "storm-caught"]);
});
test("escaping gives golden bait once", () => {
  const save = inStorm({ x: 310, y: 900 });
  assert.equal(storms.escapeStorm(save, config), config.storm.gift);
  assert.equal(storms.escapeStorm(save, config), 0);
  assert.deepEqual([save.bait.special, save.stats.storms], [config.storm.gift, 1]);
});
test("reloading does not stop a storm, and the grave remembers it", () => {
  const save = inStorm({ x: 310, y: 900 });
  assert.deepEqual(repairSave(structuredClone(save), config), save);
  home.loseFisher(save, "storm");
  assert.equal(repairSave(structuredClone(save), config).graves[0].cause, "storm");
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
const REST = { isHolding: false, reel: 0 };
// Holds the button for some seconds, then lets go.
function throwHook(save, holdSeconds, random = seeded()) {
  const session = fishing.newSession();
  fishing.press(save, session, config, random);
  for (let t = 0; t < holdSeconds; t += 1 / 60) fishing.tickFishing(save, session, { isHolding: true, reel: 0 }, 1 / 60, config, random);
  assert.deepEqual(fishing.tickFishing(save, session, REST, 1 / 60, config, random), ["cast"]);
  return session;
}
function fishOnce(save, random, holdWell = true) {
  const session = fishing.newSession();
  const seen = fishing.press(save, session, config, random);
  for (let i = 0; i < 60 * 200 && session.phase !== "ready" && session.phase !== "result"; i++) {
    if (session.phase === "bite") seen.push(...fishing.press(save, session, config, random));
    const g = session.game;
    const isHolding = holdWell && g && g.fish > g.bar + g.barSpeed * 0.35 + g.barSize / 2;
    seen.push(...fishing.tickFishing(save, session, { isHolding: Boolean(isHolding), reel: 0 }, 1 / 60, config, random));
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
  const session = throwHook(save, 0);
  const random = seeded(8);
  assert.deepEqual(fishing.press(save, session, config, random), []);
  assert.equal(session.phase, "waiting");
  const seen = [];
  for (let i = 0; i < 2000 && session.phase !== "ready"; i++) seen.push(...fishing.tickFishing(save, session, REST, 1 / 60, config, random));
  assert.deepEqual(seen, ["bite", "missed"]);
});
test("holding longer throws farther", () => {
  const far = [0, 0.4, 5].map((seconds) => throwHook(atSea(), seconds).hook.far);
  assert.ok(far[0] < 0.05 && far[1] > 0.25 && far[1] < 0.45 && far[2] === 1, String(far));
});
test("pulling the hook out of the water gives the bait back", () => {
  const save = atSea();
  const session = throwHook(save, 1);
  session.swarm = [];
  assert.equal(save.bait.basic, 11);
  const seen = [];
  for (let i = 0; i < 300 && session.phase === "waiting"; i++) seen.push(...fishing.tickFishing(save, session, { isHolding: false, reel: -1 }, 1 / 60, config, seeded()));
  assert.deepEqual([seen, session.phase, save.bait.basic], [["reeled-in"], "ready", 12]);
});
test("something always bites, also for a player who never moves the hook", () => {
  const waits = [];
  for (let seed = 1; seed <= 200; seed++) {
    const random = seeded(seed);
    const save = atSea(random);
    if (seed % 2) Object.assign(save.trip, { x: save.trip.spots[seed % 24].x, y: save.trip.spots[seed % 24].y });
    const session = throwHook(save, random() * 1.5, random);
    let seconds = 0;
    while (session.phase === "waiting") {
      fishing.tickFishing(save, session, REST, 1 / 30, config, random);
      seconds += 1 / 30;
      assert.ok(seconds < 45, `nothing came in game ${seed}`);
    }
    waits.push(seconds);
  }
  waits.sort((a, b) => a - b);
  assert.ok(waits[100] < 12, `half of them wait longer than ${waits[100]} seconds`);
});
test("moving the hook to a fish is quicker than waiting", () => {
  const time = (isActive) => {
    let total = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const random = seeded(seed);
      const save = atSea(random);
      Object.assign(save.trip, { x: save.trip.spots[0].x, y: save.trip.spots[0].y });
      const session = throwHook(save, 0.6, random);
      while (session.phase === "waiting") {
        const near = session.swarm.toSorted((a, b) => Math.abs(a.far - session.hook.far) - Math.abs(b.far - session.hook.far))[0];
        const reel = isActive ? Math.sign(near.depth - session.hook.depth) : 0;
        fishing.tickFishing(save, session, { isHolding: false, reel }, 1 / 30, config, random);
        total += 1 / 30;
      }
    }
    return total / 100;
  };
  const [active, idle] = [time(true), time(false)];
  assert.ok(active < idle, `${active} against ${idle}`);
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
  fishing.tickFishing(save, session, REST, 0.05, config, seeded());
  assert.equal(session.phase, "result");
  assert.equal(save.hold.length, 0);
  assert.ok(save.money >= money + FISH_BY_ID["raja-laut"].price);
  assert.ok(save.collection["raja-laut"]);
});

// ---------- Minigame balance ----------
test("easy fish are easy, hard fish need a better rod", () => {
  const [first, , , best] = config.upgrades.rod.values;
  assert.ok(winRate(FISH_BY_ID.teri, first) > 0.95);
  assert.ok(winRate(FISH_BY_ID.kembung, first) > 0.85);
  assert.ok(winRate(FISH_BY_ID.pari, first) < 0.9, "the first days must not be boring");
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

test("Mantap: only if the fish never leaves the green bar, and it adds a star", () => {
  const catchOne = (outsideAt) => {
    const save = atSea();
    const session = { ...fishing.newSession(), phase: "reeling", fishId: "teri", bait: "basic", game: newMinigame(FISH_BY_ID.teri, 0.3, false, seeded()) };
    const { game } = session;
    let seconds = 0;
    while (session.phase === "reeling") {
      // Put the bar on the fish, except for one very short moment.
      const isOutside = seconds >= outsideAt && seconds < outsideAt + 0.05;
      game.bar = isOutside ? (game.fish > 0.5 ? 0 : 0.7) : Math.max(0, Math.min(0.7, game.fish - 0.15));
      game.barSpeed = 0;
      fishing.tickFishing(save, session, REST, 1 / 60, config, () => 0.99); // 0.99: no lucky stars
      seconds += 1 / 60;
      assert.ok(seconds < 60);
    }
    return { ...session.result, count: save.stats.perfect };
  };
  const [clean, slipped, early] = [catchOne(Infinity), catchOne(2), catchOne(0.2)];
  assert.deepEqual([clean.isMantap, clean.quality, clean.count], [true, 1, 1]);
  assert.deepEqual([slipped.isMantap, slipped.quality, slipped.count], [false, 0, 0]);
  assert.equal(early.isMantap, true); // the first moment is free: you still have to find the fish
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
