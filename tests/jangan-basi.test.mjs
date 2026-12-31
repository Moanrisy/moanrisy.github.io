import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Loaded as text, like nav.test.mjs, so the site needs no package.json.
const load = (file) => {
  const source = readFileSync(new URL(`../play/jangan-basi/js/${file}`, import.meta.url), "utf8");
  return import(`data:text/javascript,${encodeURIComponent(source)}`);
};
const { CONFIG } = await load("config.js");
const {
  newGame, tap, tick, sideFromX, makeRows, makeSchools, startPhase, obstacleChanceFor, chaserSpeedFor, canRestart, weatherFor, loseReason,
} = await load("rules.js");
const { loadBest, saveBest, betterScore } = await load("storage.js");

const half = () => 0.5;
const calmGame = () => {
  const s = newGame(CONFIG, half);
  s.rows.forEach((r) => (r.obstacle = null));
  return s;
};
const putSchool = () => {
  const s = calmGame();
  s.rows[1] = { school: { side: "left", portions: 100 }, obstacle: null };
  return s;
};
const playPhase = (s) => {
  const { phase } = s;
  while (s.phase === phase && !s.lost) {
    const next = s.rows[s.rowIndex + 1];
    tap(s, next.school?.side ?? (next.obstacle === "left" ? "right" : "left"), CONFIG, Math.random);
  }
};

test("each tap moves one row, into the chosen lane", () => {
  const s = newGame(CONFIG, half);
  assert.deepEqual(tap(s, "right", CONFIG, half), ["hop"]);
  assert.equal(s.rowIndex, 1); assert.equal(s.side, "right"); assert.equal(s.started, true);
});
test("the screen is split in half", () => {
  assert.equal(sideFromX(89, 180), "left"); assert.equal(sideFromX(90, 180), "right");
});

test("no row is unfair, on any day", () => {
  for (let day = 1; day <= 30; day++) {
    const schools = Array.from({ length: 9 }, (_, i) => ({ side: i % 2 ? "left" : "right", portions: 100 }));
    const rows = makeRows(schools, day, CONFIG, Math.random);
    assert.equal(rows.filter((r) => r.school).length, 9);
    assert.ok(rows.at(-1).school);
    for (const r of rows) {
      assert.ok([null, "left", "right"].includes(r.obstacle));
      if (r.school) assert.notEqual(r.obstacle, r.school.side);
    }
    for (const r of rows.slice(0, CONFIG.safeStartRows)) assert.equal(r.obstacle, null);
  }
});
test("a new phase starts with 4 safe taps, because its road has only just appeared", () => {
  const rows = makeRows(makeSchools(9, CONFIG, Math.random), 99, CONFIG, Math.random);
  assert.ok(rows.slice(1, 5).every((r) => r.obstacle === null));
});
test("obstacles get more common, up to a limit", () => {
  assert.equal(obstacleChanceFor(1, CONFIG), 0.6); assert.equal(obstacleChanceFor(100, CONFIG), 0.9);
});
test("driving into an obstacle loses, and later taps do nothing", () => {
  const s = newGame(CONFIG, half);
  s.rows[1] = { school: null, obstacle: "left" };
  assert.deepEqual(tap(s, "left", CONFIG, Math.random), ["crash"]);
  assert.equal(s.lost, "crash");
  assert.deepEqual(tap(s, "right", CONFIG, Math.random), []);
  assert.equal(s.rowIndex, 1);
});

test("the chaser waits for the first tap", () => {
  const s = newGame(CONFIG, half);
  tick(s, 0.1, CONFIG); assert.equal(s.gap, 5);
});
test("a tap gains one row, but never more than the maximum", () => {
  const s = calmGame();
  s.gap = 3; tap(s, "left", CONFIG, Math.random); assert.equal(s.gap, 4);
  s.gap = 4.5; tap(s, "left", CONFIG, Math.random); assert.equal(s.gap, 5);
});
test("waiting too long loses", () => {
  const s = newGame(CONFIG, half); s.started = true; s.gap = 0.05;
  assert.deepEqual(tick(s, 0.1, CONFIG), ["caught"]); assert.equal(s.lost, "caught");
  assert.deepEqual(tick(s, 0.1, CONFIG), []);
});
test("returning from another app does not jump the chaser", () => {
  const s = newGame(CONFIG, half); s.started = true;
  tick(s, 60, CONFIG); assert.ok(s.gap > 4.6);
});
test("speed rises to a limit", () => {
  assert.equal(chaserSpeedFor(1, CONFIG), 2.6); assert.equal(chaserSpeedFor(100, CONFIG), 4.6);
});

test("day 1 is 5 schools and 500 portions", () => {
  const s = makeSchools(1, CONFIG, Math.random);
  assert.equal(s.length, 5); assert.equal(s.reduce((n, x) => n + x.portions, 0), 500);
});
test("later days stay inside the limits", () => {
  for (let day = 2; day < 40; day++) {
    const s = makeSchools(day, CONFIG, Math.random);
    assert.ok(s.length >= 4 && s.length <= 9);
    for (const x of s) assert.ok(x.portions >= 50 && x.portions <= 300 && x.portions % 50 === 0);
  }
});
test("reaching a school delivers and pushes the chaser back", () => {
  const s = putSchool(); s.gap = 2;
  assert.deepEqual(tap(s, "left", CONFIG, Math.random), ["hop", "school-reached"]);
  assert.equal(s.phasePortions, 100); assert.equal(s.totalPortions, 100);
  assert.equal(s.gap, 4); assert.equal(s.served.length, 1);
});
test("missing a school brings the chaser closer", () => {
  const s = putSchool(); s.gap = 3;
  assert.deepEqual(tap(s, "right", CONFIG, Math.random), ["hop", "school-missed"]);
  assert.equal(s.gap, 2.5); assert.equal(s.phasePortions, 0);
});
test("missing four schools in a row always loses, however fast you tap", () => {
  const s = calmGame();
  while (!s.lost && s.missStreak < 4) {
    const next = s.rows[s.rowIndex + 1];
    tap(s, next.school?.side === "left" ? "right" : "left", CONFIG, Math.random);
  }
  assert.equal(s.lost, "caught");
});

test("delivery, pickup, then a new day, without stopping", () => {
  const s = newGame(CONFIG, Math.random);
  playPhase(s);
  assert.equal(s.phase, "pickup"); assert.equal(s.target, 500); assert.equal(s.totalPortions, 500);
  playPhase(s);
  assert.equal(s.phase, "deliver"); assert.equal(s.day, 2);
  assert.equal(s.totalPortions, 500); // ompreng are not counted as portions
  assert.equal(s.served.length, 0);
});
test("rows keep counting across phases, so trees and chickens stay in place", () => {
  const s = newGame(CONFIG, Math.random);
  assert.equal(s.rowsBefore, 0);
  const lastRow = s.rows.length - 1;
  playPhase(s);
  assert.equal(s.rowsBefore, lastRow);
});
test("the chaser never pauses or moves away when a phase or a day changes", () => {
  const s = newGame(CONFIG, Math.random);
  for (const nextPhase of ["pickup", "deliver", "pickup"]) {
    // Stand just before the last school, with the chaser close behind.
    s.rowIndex = s.rows.length - 2; s.started = true; s.gap = 1;
    const { school } = s.rows.at(-1);
    s.served = [school];
    tap(s, school.side, CONFIG, Math.random);
    assert.equal(s.phase, nextPhase);
    assert.equal(s.gap, 3); // 1, plus the step, plus the school. Not back to the maximum.
    assert.equal(s.started, true);
    tick(s, 0.1, CONFIG);
    assert.ok(s.gap < 3);
  }
});
test("the game knows why you lost", () => {
  assert.equal(loseReason({ lost: "crash", phase: "deliver" }, "cat"), "cat");
  assert.equal(loseReason({ lost: "crash", phase: "pickup" }, "chicken"), "chicken");
  assert.equal(loseReason({ lost: "caught", phase: "deliver" }, "cat"), "cloud");
  assert.equal(loseReason({ lost: "caught", phase: "pickup" }, null), "flies");
  assert.equal(loseReason({ lost: null, phase: "deliver" }, "cat"), null);
});
test("weather changes every day, and stays the same for delivery and pickup", () => {
  assert.equal(weatherFor(1, CONFIG), "sunny");
  for (let day = 1; day < 20; day++) assert.notEqual(weatherFor(day, CONFIG), weatherFor(day + 1, CONFIG));
  const s = newGame(CONFIG, Math.random);
  playPhase(s);
  assert.equal(s.phase, "pickup"); assert.equal(s.day, 1);
});
test("pickup only visits schools that received food", () => {
  const s = newGame(CONFIG, Math.random);
  s.served = [{ side: "left", portions: 100 }, { side: "right", portions: 50 }];
  startPhase(s, "pickup", CONFIG, Math.random);
  assert.equal(s.rows.filter((r) => r.school).length, 2); assert.equal(s.target, 150);
});
test("a perfect player can reach day 30", () => {
  const s = newGame(CONFIG, Math.random);
  while (s.day < 30) { playPhase(s); assert.equal(s.lost, null); }
});

test("blocked or damaged storage gives an empty best score", () => {
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadBest(blocked), { day: 0, portions: 0 });
  assert.deepEqual(loadBest(null), { day: 0, portions: 0 });
  assert.doesNotThrow(() => saveBest(blocked, { day: 1, portions: 100 }));
  for (const bad of ["{oops", "null", '{"day":"x"}'])
    assert.deepEqual(loadBest({ getItem: () => bad }), { day: 0, portions: 0 });
});
test("a saved best score comes back, and more portions wins", () => {
  const box = {}, storage = { getItem: (key) => box[key] ?? null, setItem: (key, v) => { box[key] = v; } };
  saveBest(storage, { day: 3, portions: 900 });
  assert.deepEqual(loadBest(storage), { day: 3, portions: 900 });
  assert.deepEqual(betterScore({ day: 2, portions: 950 }, { day: 3, portions: 900 }), { day: 2, portions: 950 });
  assert.deepEqual(betterScore({ day: 2, portions: 900 }, { day: 3, portions: 900 }), { day: 3, portions: 900 });
});
test("fast tapping does not skip the game-over screen", () => {
  // People tap about 4 times a second, so half a second is still part of the old game.
  assert.equal(canRestart(0.5, CONFIG), false); assert.equal(canRestart(0.8, CONFIG), true);
});
