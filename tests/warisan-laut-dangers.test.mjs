// The dangers of Warisan Laut must be fair: whoever reacts in time always survives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIG as config } from "../play/warisan-laut/js/config.js";
import { activeDanger, KINDS, newDanger, rollDanger, tickDanger } from "../play/warisan-laut/js/rules/dangers.js";
import * as home from "../play/warisan-laut/js/rules/home.js";
import { repairBoat, tickLeak } from "../play/warisan-laut/js/rules/leak.js";
import { newSave, repairSave } from "../play/warisan-laut/js/rules/save.js";
import { distance } from "../play/warisan-laut/js/rules/sea.js";
import { tickStorm } from "../play/warisan-laut/js/rules/storm.js";
import * as voyage from "../play/warisan-laut/js/rules/voyage.js";

const STEP = 1 / 30;
const NIGHT = config.secondsPerTime * 2 + 5;
const FREE = { isBusy: false, isAutopilot: false };
const { whirl, ship, squid, leak } = config.dangers;

function seeded(value = 1) {
  return () => (value = (value * 1664525 + 1013904223) % 4294967296) / 4294967296;
}
function atSea(change = {}, engine = 0) {
  const save = newSave(config);
  home.nameFisher(save, "Budi", config, seeded());
  save.fisher.days = 5;
  save.upgrades.engine = engine;
  save.upgrades.tank = 3;
  save.gas = 3700;
  voyage.startTrip(save, config, seeded());
  Object.assign(save.trip, { storm: null, danger: null }, change);
  return save;
}
const withDanger = (kind, change, engine, random = seeded(3)) => {
  const save = atSea(change, engine);
  save.trip.danger = { ...newDanger(kind, config, random), wait: 0 };
  return save;
};

// ---------- All of them ----------
test("a trip has at most one danger, and the first days have none", () => {
  const random = seeded(9);
  const seen = {};
  for (let i = 0; i < 4000; i++) {
    const save = newSave(config);
    home.nameFisher(save, "Budi", config, random);
    save.fisher.days = i % 2 ? 2 : 6;
    save.weather = i % 3 ? "cerah" : "hujan";
    voyage.startTrip(save, config, random);
    const { storm, danger } = save.trip;
    assert.ok(!(storm && danger));
    if (i % 2) assert.ok(!storm && !danger);
    else seen[danger?.kind ?? (storm ? "storm" : "calm")] = (seen[danger?.kind ?? (storm ? "storm" : "calm")] ?? 0) + 1;
  }
  for (const kind of KINDS) assert.ok(seen[kind] > 50, JSON.stringify(seen));
  assert.ok(seen.calm / 2000 > 0.6, JSON.stringify(seen));
});
test("a second danger waits until the first one is over", () => {
  const save = withDanger("squid", { y: 300, seconds: NIGHT, isAnchored: true, storm: { startsAt: 0, y: null, isNear: false } });
  tickDanger(save, FREE, STEP, config);
  assert.equal(activeDanger(save), "squid");
  assert.deepEqual(tickStorm(save, false, STEP, config), []);
  const wet = withDanger("ship", { y: 830, seconds: NIGHT, leak: { water: 0, isNear: false } });
  assert.deepEqual(tickDanger(wet, FREE, STEP, config), []);
  const empty = withDanger("ship", { y: 830, seconds: NIGHT, warnings: 1 });
  assert.deepEqual(tickDanger(empty, FREE, STEP, config), []);
});
test("closing the page changes nothing", () => {
  for (const kind of KINDS) {
    const save = withDanger(kind, { y: 830, seconds: NIGHT, leak: { water: 0.5, isNear: false }, bumps: 2, isTouching: true });
    save.trip.danger.age = 3;
    assert.deepEqual(repairSave(structuredClone(save), config), save);
  }
  for (const junk of [5, "x", [], {}, { kind: "ufo" }, { kind: "ship", x: "a" }]) {
    const save = atSea();
    save.trip.danger = junk;
    save.trip.leak = junk;
    const { danger, leak: water } = repairSave(save, config).trip;
    assert.equal(danger, null);
    assert.ok(water === null || water.water === 0);
  }
});

// ---------- Whirlpool ----------
test("every whirlpool can be escaped, with the slowest engine, from any side", () => {
  for (let seed = 1; seed <= 25; seed++) for (let turn = 0; turn < 8; turn++) {
    const save = withDanger("whirl", {}, 0, seeded(seed));
    const { danger } = save.trip;
    // The worst case: the boat is in the exact middle, and the player needs 2 seconds to react.
    Object.assign(save.trip, { x: danger.x, y: danger.y });
    const angle = (turn * Math.PI) / 4;
    for (let t = 0; t < 20 && save.trip.danger; t += STEP) {
      if (t > 2) voyage.steer(save, { x: danger.x + Math.cos(angle) * 200, y: danger.y + Math.sin(angle) * 200 }, STEP, config);
      const events = tickDanger(save, FREE, STEP, config);
      assert.ok(!events.includes("whirl-caught"), `seed ${seed}, turn ${turn}`);
      if (events.includes("whirl-survived")) break;
      assert.ok(t < 15, "never got out");
    }
  }
});
test("a boat that does nothing in a whirlpool is lost, after a warning", () => {
  const save = withDanger("whirl");
  Object.assign(save.trip, { x: save.trip.danger.x + 50, y: save.trip.danger.y });
  const seen = [];
  let seconds = 0;
  while (!seen.includes("whirl-caught")) {
    seen.push(...tickDanger(save, FREE, STEP, config));
    seconds += STEP;
    assert.ok(seconds < 60);
  }
  assert.deepEqual(seen, ["whirl-warning", "whirl-near", "whirl-caught"]);
  assert.ok(seconds > 5, String(seconds));
});
test("PULANG always gets home past a whirlpool, and the gas bar tells the truth", () => {
  for (let seed = 1; seed <= 60; seed++) for (const dx of [-60, -10, 0, 25, 80]) for (const dy of [-90, -30, 0]) {
    const save = withDanger("whirl", {}, seed % 4, seeded(seed));
    const { danger } = save.trip;
    Object.assign(save.trip, { x: Math.max(15, Math.min(600, danger.x + dx)), y: Math.max(45, danger.y + dy) });
    if (config.islands.some((one) => distance(one, save.trip) < one.radius + 8)) continue;
    save.gas = voyage.gasToGetHome(save.trip, config) + 8;
    for (let t = 0; !voyage.isInHarbour(save.trip, config); t += STEP) {
      assert.ok(!voyage.sail(save, config.harbour, STEP, config).includes("out-of-gas"), `seed ${seed} ${dx} ${dy}`);
      assert.ok(!tickDanger(save, { isBusy: false, isAutopilot: true }, STEP, config).includes("whirl-caught"));
      assert.ok(t < 90, "stuck");
    }
  }
});
test("a whirlpool never steals the gas you need to get home", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const random = seeded(seed);
    const save = withDanger("whirl", {}, seed % 4, random);
    const { danger } = save.trip;
    Object.assign(save.trip, { x: danger.x, y: danger.y + 65 });
    save.gas = voyage.gasToGetHome(save.trip, config) + 15 + random() * 60;
    let events = [];
    for (let i = 0; i < 1500 && !events.includes("last-chance"); i++) {
      const isMoving = i % 40 < 20;
      events = isMoving ? voyage.steer(save, { x: random() * 600, y: danger.y - 100 }, STEP, config) : [];
      if (!events.includes("last-chance")) events.push(...tickDanger(save, FREE, STEP, config));
      if (events.includes("whirl-caught")) break;
    }
    if (!events.includes("last-chance")) continue;
    while (!voyage.isInHarbour(save.trip, config)) assert.ok(!voyage.sail(save, config.harbour, STEP, config).includes("out-of-gas"), `seed ${seed}`);
  }
});

// ---------- Ship ----------
const LANE_Y = 830;
test("the ship warns early, and moving out of its way is enough", () => {
  for (const engine of [0, 3]) for (const x of [15, 200, 420, 605]) for (const side of [-1, 1]) {
    const save = withDanger("ship", { x, y: LANE_Y, seconds: NIGHT, isAnchored: true }, engine);
    assert.deepEqual(tickDanger(save, FREE, STEP, config), ["ship-warning"]);
    let events = [];
    for (let t = 0; !events.includes("ship-survived"); t += STEP) {
      if (t > 7) { // slow: 7 of the 10 seconds are already gone
        voyage.liftAnchor(save);
        if (Math.abs(save.trip.y - LANE_Y) < 40) voyage.steer(save, { x, y: LANE_Y + side * 90 }, STEP, config);
      }
      events = tickDanger(save, FREE, STEP, config);
      assert.ok(!events.includes("ship-caught"), `engine ${engine}, x ${x}`);
      assert.ok(t < 30);
    }
    assert.equal(save.trip.danger, null);
  }
});
test("a boat that stays in front of the ship is hit when the countdown ends", () => {
  const save = withDanger("ship", { x: 200, y: LANE_Y, seconds: NIGHT });
  const seen = [];
  let seconds = 0;
  while (!seen.includes("ship-caught")) { seen.push(...tickDanger(save, FREE, STEP, config)); seconds += STEP; }
  assert.deepEqual(seen, ["ship-warning", "ship-near", "ship-caught"]);
  assert.ok(seconds > ship.warnSeconds - 1 && seconds < ship.warnSeconds + 0.5, String(seconds));
});
test("the ship only comes at night in Laut Lepas, and never through an island", () => {
  const starts = (change) => tickDanger(withDanger("ship", change), FREE, STEP, config).length > 0;
  assert.ok(starts({ y: LANE_Y, seconds: NIGHT }));
  assert.ok(!starts({ y: LANE_Y, seconds: 10 }));
  assert.ok(!starts({ y: 1450, seconds: NIGHT }));
  assert.ok(!starts({ y: 900, seconds: NIGHT }));
});

// ---------- Squid ----------
test("the squid gives 10 seconds, and leaving always works", () => {
  const save = withDanger("squid", { y: 300, seconds: NIGHT, isAnchored: true });
  const seen = [];
  let seconds = 0;
  while (!seen.includes("squid-caught")) { seen.push(...tickDanger(save, { isBusy: seconds > 1, isAutopilot: false }, STEP, config)); seconds += STEP; }
  assert.deepEqual(seen, ["squid-warning", "squid-near", "squid-caught"]);
  assert.ok(Math.abs(seconds - squid.attackSeconds) < 0.2);

  const quick = withDanger("squid", { y: 300, seconds: NIGHT, isAnchored: true });
  for (let t = 0; t < 9.5; t += STEP) tickDanger(quick, FREE, STEP, config);
  voyage.liftAnchor(quick);
  assert.deepEqual(tickDanger(quick, FREE, STEP, config), ["squid-survived"]);
});
test("the squid does not come by day, near the beach, to a moving boat, or during a bite", () => {
  const good = { y: 300, seconds: NIGHT, isAnchored: true };
  const starts = (change, hands = FREE) => tickDanger(withDanger("squid", { ...good, ...change }), hands, STEP, config).length > 0;
  assert.ok(starts({}));
  for (const change of [{ seconds: 5 }, { y: 1500 }, { isAnchored: false }]) assert.ok(!starts(change));
  assert.ok(!starts({}, { isBusy: true, isAutopilot: false }));
});

// ---------- Leak ----------
const rock = config.islands.find((one) => one.kind === "rock" && one.y < 1200);
function ram(save, times) {
  const seen = [];
  for (let i = 0; i < times; i++) {
    Object.assign(save.trip, { x: rock.x, y: rock.y + 60 });
    for (let t = 0; t < 4; t += STEP) seen.push(...voyage.sail(save, { x: rock.x, y: rock.y - 100 }, STEP, config));
  }
  return seen.filter((event) => ["bump", "leak-warning"].includes(event));
}
test("the first rock is a scare, the second one makes a hole", () => {
  const save = atSea();
  assert.deepEqual(ram(save, 1), ["bump"]);
  assert.equal(save.trip.leak, null);
  assert.deepEqual(ram(save, 1), ["leak-warning"]);
  assert.deepEqual(ram(save, 2), []); // it cannot get worse
  const young = atSea();
  young.fisher.days = 1;
  assert.deepEqual(ram(young, 3), ["bump", "bump", "bump"]);
});
test("big islands and PULANG never damage the boat", () => {
  for (const island of config.islands) {
    const save = atSea({ x: island.x, y: Math.max(45, island.y - 70) });
    save.trip.bumps = 5;
    const target = island.kind === "rock" ? config.harbour : { x: island.x, y: island.y + 200 };
    for (let t = 0; t < 40 && !voyage.isInHarbour(save.trip, config); t += STEP) {
      const events = voyage.sail(save, target, STEP, config);
      const isOtherRock = island.kind !== "rock" && events.includes("leak-warning");
      if (isOtherRock) assert.ok(config.islands.some((one) => one.kind === "rock" && distance(one, save.trip) < 20));
      else assert.ok(!events.includes("leak-warning"), JSON.stringify(island));
    }
  }
});
test("with a hole, bailing and sailing home always works, from the farthest rock", () => {
  for (const one of config.islands.filter((island) => island.kind === "rock")) for (const engine of [0, 3]) {
    const save = atSea({ x: one.x, y: one.y - 20, leak: { water: 0, isNear: false } }, engine);
    let isBailing = false;
    for (let t = 0; !voyage.isInHarbour(save.trip, config); t += STEP) {
      if (t > 5) voyage.sail(save, config.harbour, STEP, config);
      // A lazy player: only bails after the second warning, and stops early.
      if (save.trip.leak.water > 0.75) isBailing = true;
      if (save.trip.leak.water < 0.3) isBailing = false;
      assert.ok(!tickLeak(save, isBailing, STEP, config).includes("leak-caught"));
    }
    assert.ok(repairBoat(save));
    assert.deepEqual([save.trip.leak, save.stats.leaks, repairBoat(save)], [null, 1, false]);
  }
});
test("nobody bails: the boat sinks after a warning", () => {
  const save = atSea({ leak: { water: 0, isNear: false } });
  const seen = [];
  let seconds = 0;
  while (!seen.includes("leak-caught")) { seen.push(...tickLeak(save, false, STEP, config)); seconds += STEP; }
  assert.deepEqual(seen, ["leak-near", "leak-caught"]);
  assert.ok(Math.abs(seconds - leak.sinkSeconds) < 0.2);
});

// ---------- Old age ----------
test("a fisher lives 10 to 13 days, then dies in peace, and nothing is lost", () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const random = seeded(seed * 7919);
    const save = newSave(config);
    home.nameFisher(save, "Budi", config, random);
    save.hold = [{ id: "teri", size: 5, quality: 0, price: 3000 }];
    const { money } = save;
    let nights = 0;
    while (save.screen === "home") {
      save.isEvening = true;
      home.sleep(save, config, random);
      nights++;
      if (save.screen === "home" && nights < 5) assert.ok(!home.isOld(save.fisher, config));
    }
    seen.add(nights);
    assert.equal(save.graves[0].cause, "age");
    assert.equal(save.graves[0].days, nights);
    assert.equal(save.graves[0].fishLost, 0);
    assert.deepEqual([save.hold.length, save.money, save.stats.elders], [1, money + config.oldAge.gift, 1]);
    assert.ok(home.startNextGeneration(save, config, random).length > 0);
    home.nameFisher(save, "Sari", config, random);
    assert.equal(save.fisher.days, 1);
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [10, 11, 12, 13]);
});
test("a fisher from an older version of the game is not gone on the first evening", () => {
  const save = atSea();
  save.fisher.days = 40;
  delete save.fisher.lifespan;
  assert.ok(repairSave(save, config).fisher.lifespan >= 43);
  assert.deepEqual(repairSave(save, config), repairSave(save, config)); // the same on every phone
});
