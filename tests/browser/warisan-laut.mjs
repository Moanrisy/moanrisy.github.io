// Plays Warisan Laut in a real browser, at phone size, with real touches.
//
//   npm install --no-save playwright     (once)
//   python -m http.server 4545           (in another terminal)
//   node tests/browser/warisan-laut.mjs
//
// It uses the Chrome on your computer. Add a folder name to also save a picture of every step.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const GAME_URL = process.env.GAME_URL ?? "http://localhost:4545/play/warisan-laut/";
const pictureFolder = process.argv[2];
if (pictureFolder) mkdirSync(pictureFolder, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];

// Each story gets its own browser storage, so they can run at the same time.
// More than three games at once are too much for the graphics of a small laptop.
let free = 3;
const queue = [];
async function play(name, story) {
  if (free > 0) free--;
  else await new Promise((start) => queue.push(start));
  try {
    await playNow(name, story);
  } finally {
    const next = queue.shift();
    if (next) next();
    else free++;
  }
}

async function playNow(name, story) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.stack}`));
  const touchscreen = await context.newCDPSession(page);
  let step = 0;

  const player = {
    page,
    // Runs a function inside the page, with the game's own state.
    look: (code, value) => page.evaluate(
      `import("./js/main.js").then((module) => (${code})(module.game, ${JSON.stringify(value ?? null)}))`),
    touch: (x, y) => touchscreen.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }),
    lift: () => touchscreen.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    async tap(selector) {
      await page.waitForSelector(selector); // the buttons change one frame after a tap
      await page.waitForTimeout(selector === ".action" ? 0 : 500);
      const box = await page.locator(selector).boundingBox();
      await player.touch(box.x + box.width / 2, box.y + box.height / 2);
      await player.lift();
    },
    async waitFor(code, value) {
      for (let i = 0; i < 800; i++) {
        if (await player.look(code, value)) return;
        await page.waitForTimeout(25);
      }
      assert.fail(`${name}: waited too long for ${code}`);
    },
    async picture(title) {
      if (pictureFolder) await page.screenshot({ path: join(pictureFolder, `${name}-${++step}-${title}.png`) });
    },
    async begin(fisherName, hash = "") {
      await page.goto(GAME_URL + hash);
      await page.fill("input", fisherName);
      await player.press("button[type=submit]");
      await page.waitForSelector(".start");
    },
  };

  // New buttons ignore taps for a moment (see restHud), so tap at the speed of a person.
  player.press = async (selector) => {
    await page.waitForSelector(selector);
    await page.waitForTimeout(500);
    await page.tap(selector);
  };

  try {
    await story(player);
    console.log(`ok   ${name}`);
  } catch (error) {
    errors.push(`${name}: ${error.message}`);
    if (pictureFolder) await page.screenshot({ path: join(pictureFolder, `${name}-FAILED.png`) });
  }
  await context.close();
}

async function middleOf(page, selector) {
  const box = await page.locator(selector).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

// Holds a finger behind the boat, so that it sails to the closest fishing spot.
async function sailToSpot({ look, touch, lift, page }) {
  for (let i = 0; i < 60; i++) {
    const way = await look((game) => {
      const { trip } = game.save;
      const far = (spot) => Math.hypot(spot.x - trip.x, spot.y - trip.y);
      const spot = trip.spots.toSorted((a, b) => far(a) - far(b))[0];
      const box = document.getElementById("world").getBoundingClientRect();
      const scale = box.width / 180;
      const part = 45 / far(spot); // the finger goes behind the boat, on the other side than the spot
      return {
        distance: far(spot),
        x: (trip.x + (trip.x - spot.x) * part - game.view.camera.x) * scale + box.left,
        y: (trip.y + (trip.y - spot.y) * part - game.view.camera.y) * scale + box.top,
      };
    });
    if (way.distance < 15) return;
    await touch(way.x, way.y);
    await page.waitForTimeout(250);
    await lift();
  }
  assert.fail("never reached a fishing spot");
}

// Plays the green-bar game like a person: look, then hold or let go.
async function reelIn({ look, touch, lift }) {
  let isHolding = false;
  for (let i = 0; i < 2500; i++) {
    const { phase, wantsUp } = await look(({ session: { phase, game } }) => ({
      phase, wantsUp: phase === "reeling" && game.fish > game.bar + game.barSpeed * 0.3 + game.barSize / 2,
    }));
    if (phase !== "reeling") break;
    if (wantsUp !== isHolding) await (wantsUp ? touch(150, 500) : lift());
    isHolding = wantsUp;
  }
  if (isHolding) await lift();
}

await Promise.all([
  play("a-whole-day", async (player) => {
    const { page, look, tap, touch, lift, waitFor, picture } = player;
    await player.begin("Pak Budi");
    await picture("home");
    await player.press(".start");
    await player.press("text=Siap!");
    await sailToSpot(player);
    await picture("spot");
    await tap(".action");
    await player.press("text=Siap!");

    for (let attempt = 0; attempt < 5 && (await look((game) => game.save.hold.length)) === 0; attempt++) {
      const [x, y] = await middleOf(page, ".action");
      await touch(x, y); // hold for a long throw
      await waitFor((game) => game.session.power > 0.6);
      await picture("throw");
      await lift();
      await waitFor((game) => game.session.hook?.depth > 0.1);
      const [downX, downY] = await middleOf(page, ".reel.down");
      await touch(downX, downY);
      await waitFor((game) => game.session.hook.depth > 0.4 || game.session.phase === "bite");
      await lift();
      await picture("hook");
      await waitFor((game) => game.session.phase === "bite");
      await picture("bite");
      await tap(".action");
      const lesson = page.locator("text=Siap!");
      if (await lesson.count()) await lesson.tap();
      await reelIn(player);
    }
    await page.waitForSelector(".catch");
    await picture("catch");
    await page.waitForTimeout(800); // the card ignores very early taps
    await page.tap(".catch h2"); // a tap on the card itself must work
    await page.waitForSelector(".catch", { state: "detached" });

    await tap(".lift");
    await tap(".go-home");
    await waitFor((game) => game.save.screen === "home");
    await picture("evening");
    const before = await look((game) => game.save.money);
    await player.press("text=Ikan");
    await player.press("text=Jual semua");
    assert.ok((await look((game) => game.save.money)) > before);
    await page.touchscreen.tap(...await middleOf(page, ".start"));
    await page.touchscreen.tap(195 + 85, 330); // a nervous second tap must not start the next trip
    assert.deepEqual(await look((game) => [game.save.day, game.save.screen]), [2, "home"]);
    await picture("next-day");
  }),

  play("lost-at-sea", async (player) => {
    const { page, look, touch, lift, waitFor, picture } = player;
    await player.begin("<b>Joko</b>"); // a strange name must stay plain text
    assert.equal(await page.locator(".who b").count(), 0);
    await player.press(".start");
    await player.press("text=Siap!");
    await look((game) => { game.save.trip.y = 1200; game.save.gas = 400; game.save.upgrades.rod = 2; });
    await touch(195, 700);
    await waitFor((game) => game.save.trip.warnings === 2); // the boat stops at the last safe moment
    await page.waitForTimeout(600);
    assert.ok(await look((game) => game.save.gas > 100 && !game.view.isMoving));
    await picture("last-chance");
    await lift();
    await look((game) => { game.save.gas = 20; }); // skip the long way
    await touch(195, 700); // sail on anyway
    await waitFor((game) => game.save.screen === "lost");
    await lift();
    await picture("lost");
    await page.reload(); // closing the page must not bring the fisher back
    await player.press("text=Teruskan warisan");
    await page.fill("input", "Sari");
    await player.press("button[type=submit]");
    const { graves, fisher, upgrades } = await look((game) => game.save);
    assert.deepEqual([graves.length, fisher.name, fisher.generation, upgrades.rod], [1, "Sari", 2, 2]);
    await player.press("text=Makam");
    await picture("cemetery");
  }),

  play("escape-the-storm", async (player) => {
    const { page, look, touch, lift, waitFor, picture } = player;
    await player.begin("Dewi", "#badai");
    await player.press(".start");
    await player.press("text=Siap!");
    await touch(195, 700);
    await page.waitForSelector("text=Badai mengejar!", { timeout: 20000 });
    await lift();
    await picture("lesson");
    await player.press("text=Siap!");
    await page.tap(".go-home"); // in a storm, the player must steer
    assert.equal(await look((game) => game.view.isGoingHome), false);
    const gas = await look((game) => game.save.gas);
    await page.waitForTimeout(3500);
    await picture("chase");
    await touch(195, 200);
    await waitFor((game) => game.save.screen === "home");
    await lift();
    assert.deepEqual(await look((game) => [game.save.bait.special, game.save.stats.storms, Boolean(game.save.achievements["storm-1"])]), [2, 1, true]);
    assert.ok((await look((game) => game.save.gas)) >= gas - 0.01);
    await picture("safe");
  }),

  play("caught-by-the-storm", async (player) => {
    const { page, look, tap, waitFor, picture } = player;
    await player.begin("Hadi");
    await player.press(".start");
    await player.press("text=Siap!");
    await look((game) => {
      Object.assign(game.save.trip, { x: 310, y: 900, seconds: 50, storm: { startsAt: 0, y: null, isNear: false } });
      game.save.hasSeenHelp.fish = game.save.hasSeenHelp.storm = true;
    });
    await tap(".action");
    await waitFor((game) => game.save.trip.storm.y !== null);
    await tap(".action"); // fishing on is a bad idea
    await waitFor((game) => game.save.trip.storm.isNear);
    await picture("fishing");
    assert.ok(await page.locator(".lift").isEnabled());
    await page.reload(); // cannot be dodged, but it starts with a pause
    await player.press("text=Siap!");
    await waitFor((game) => game.save.screen === "lost");
    await page.waitForTimeout(400);
    await picture("lost");
    assert.equal(await look((game) => game.save.graves[0].cause), "storm");
  }),

  play("keyboard-only", async (player) => {
    const { page, waitFor } = player;
    await player.begin("Ayu");
    await page.waitForTimeout(500);
    await page.focus(".start");
    await page.keyboard.press("Enter");
    await page.focus("text=Siap!");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    await page.keyboard.down("ArrowUp");
    await waitFor((game) => game.save.trip.y < 1500);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.press(" "); // drop the anchor
    await page.waitForSelector("text=Memancing");
    await page.focus("text=Siap!");
    await page.keyboard.press(" ");
    await page.waitForTimeout(500);
    await page.keyboard.press(" "); // cast
    await waitFor((game) => game.session.phase === "bite");
  }),

  play("close-the-page-at-sea", async (player) => {
    const { page, look, touch, lift } = player;
    await player.begin("Wati");
    await player.press(".start");
    await player.press("text=Siap!");
    await touch(195, 700);
    await page.waitForTimeout(1500);
    await lift();
    const before = await look((game) => ({ gas: game.save.gas, y: game.save.trip.y }));
    await page.reload();
    await page.waitForSelector(".action");
    const after = await look((game) => ({ gas: game.save.gas, y: game.save.trip.y }));
    assert.ok(Math.abs(before.gas - after.gas) < 5 && Math.abs(before.y - after.y) < 5);
  }),
]);

await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
