import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Loaded as text so the site needs no package.json to mark its .js files as modules.
const source = readFileSync(new URL("../js/nav.js", import.meta.url), "utf8");
const { move, parseHash, swipeDir } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

const counts = [3, 2, 4];
test("left and right stop at the ends, however long a key is held", () => {
  let p = { zone: 2, index: 0 };
  for (let i = 0; i < 20; i++) p = move(p, "right", counts);
  assert.deepEqual(p, { zone: 2, index: 3 });
  for (let i = 0; i < 20; i++) p = move(p, "left", counts);
  assert.deepEqual(p, { zone: 2, index: 0 });
});
test("up and down change zone and start at the remembered item", () => {
  assert.deepEqual(move({ zone: 2, index: 3 }, "up", counts, [1, 0, 3]), { zone: 1, index: 0 });
  assert.deepEqual(move({ zone: 1, index: 1 }, "up", counts, [1, 0, 3]), { zone: 0, index: 1 });
  assert.deepEqual(move({ zone: 1, index: 1 }, "down", counts, [1, 0, 3]), { zone: 2, index: 3 });
});
test("up and down stay put at the edges and skip empty zones", () => {
  assert.deepEqual(move({ zone: 0, index: 2 }, "up", counts), { zone: 0, index: 2 });
  assert.deepEqual(move({ zone: 1, index: 0 }, "down", [3, 1, 0]), { zone: 1, index: 0 });
  assert.deepEqual(move({ zone: 2, index: 0 }, "up", [3, 0, 2]), { zone: 0, index: 0 });
});

const list = [
  { id: "bubble", section: "games", play: "/play/b/" }, { id: "tank", section: "games", play: "https://t" },
  { id: "drt", section: "apps" },
];
test("a hash picks the section, project and player", () => {
  assert.deepEqual(parseHash("#games/tank", list), { section: "games", id: "tank", playing: false });
  assert.deepEqual(parseHash("#games/tank/play", list), { section: "games", id: "tank", playing: true });
  assert.deepEqual(parseHash("#apps", list), { section: "apps", id: "drt", playing: false });
  assert.deepEqual(parseHash("#about", list), { section: "about", id: null, playing: false });
});
test("unknown hashes fall back instead of breaking", () => {
  for (const h of ["", "#", "#nope", "#games/gone", "#games/drt", "#%E0%A4%A"])
    assert.deepEqual(parseHash(h, list), { section: "games", id: "bubble", playing: false }, h);
  assert.equal(parseHash("#apps/drt/play", list).playing, false);
});
test("a swipe is sideways and long enough", () => {
  assert.equal(swipeDir(-80, 10), "right");
  assert.equal(swipeDir(80, -10), "left");
  assert.equal(swipeDir(-20, 0), null);
  assert.equal(swipeDir(-80, 90), null);
});
