// Meets every danger of Warisan Laut in a real browser, at phone size.
//   node tests/browser/warisan-laut-dangers.mjs [folder for pictures]
// It starts its own server. It needs playwright, see warisan-laut.mjs. For a small phone, set PHONE=360x640 first.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { startServer } from "./online-server.mjs";

const folder = process.argv[2];
if (folder) mkdirSync(folder, { recursive: true });
const [width, height] = (process.env.PHONE ?? "390x844").split("x").map(Number);
const server = await startServer(0);
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];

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
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(`${name}: ${error.stack}`));
  const screen = await context.newCDPSession(page);
  const player = {
    page,
    look: (code) => page.evaluate(`import("./js/main.js").then((module) => (${code})(module.game))`),
    // Several fingers at once: touch([[x, y], [x, y]])
    touch: (places) => screen.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: places.map(([x, y], id) => ({ x, y, id })) }),
    lift: () => screen.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    async press(selector) {
      await page.waitForSelector(selector);
      await page.waitForTimeout(550);
      await page.tap(selector);
    },
    async middleOf(selector) {
      const box = await page.locator(selector).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    },
    async waitFor(code, tries = 800) {
      for (let i = 0; i < tries; i++) {
        if (await player.look(code)) return;
        await page.waitForTimeout(25);
      }
      assert.fail(`waited too long for ${code}`);
    },
    picture: (title) => folder && page.screenshot({ path: join(folder, `${name}-${title}.png`) }),
    async begin() {
      await page.goto(`http://127.0.0.1:${server.port}/play/warisan-laut/#${name.split("-")[0]}`);
      await page.fill("input", "Pak Budi");
      await player.press("button[type=submit]");
      await player.press(".start");
      await player.press("text=Siap!");
    },
  };
  try {
    await story(player);
    console.log(`ok   ${name}`);
  } catch (error) {
    errors.push(`${name}: ${error.message}`);
    if (folder) await page.screenshot({ path: join(folder, `${name}-FAILED.png`) });
  }
  await context.close();
}

const lastGrave = (game) => game.save.screen === "lost" && game.save.graves.at(-1).cause;
const isStat = (kind) => `(game) => game.save.stats.${kind} === 1`;

await Promise.all([
  play("pusaran", async ({ page, begin, touch, lift, press, waitFor, look, picture }) => {
    await begin();
    await picture("far");
    await touch([[width / 2, height - 130]]); // straight to it
    await page.waitForSelector("text=Pusaran air!");
    await lift();
    await press("text=Siap!");
    await page.waitForTimeout(700);
    await picture("inside");
    await page.tap(".action"); // no anchor here
    assert.equal(await look((game) => game.save.trip.isAnchored), false);
    await touch([[width / 2, 160]]);
    await waitFor(isStat("whirls"));
    await lift();
    await look((game) => { const { trip } = game.save; trip.x = trip.danger.x; trip.y = trip.danger.y; });
    await waitFor(lastGrave);
    await picture("lost");
    assert.equal(await look(lastGrave), "whirl");
  }),

  play("kapal", async ({ page, begin, press, waitFor, look, picture, touch, lift }) => {
    await begin();
    await page.tap(".action"); // anchor in its way
    await press("text=Siap!");
    await press("text=Siap!"); // the lesson about the ship
    await page.waitForTimeout(5800);
    await picture("side");
    await page.tap(".lift");
    await touch([[width / 2, 160]]);
    await page.waitForTimeout(900);
    await picture("above");
    await waitFor(isStat("ships")); // hold on: the boat needs time to turn around first
    await lift();
    assert.equal(await look((game) => game.save.screen), "sea");
  }),

  play("cumi", async ({ page, begin, press, waitFor, look, picture }) => {
    await begin();
    await page.tap(".action");
    await press("text=Siap!");
    await press("text=Siap!");
    await page.waitForTimeout(4500);
    await picture("shadow");
    await page.waitForTimeout(2000);
    await picture("arms");
    await page.reload(); // cannot be dodged, but it starts with a pause
    await page.waitForSelector("text=Ada yang besar");
    await press("text=Siap!");
    await page.tap(".lift");
    await waitFor(isStat("squids"));
    await look((game) => { Object.assign(game.save.trip, { isAnchored: true, danger: { kind: "squid", wait: 0, age: 9, x: 0, y: 0, direction: 1, eyeSeconds: 0, isNear: true } }); });
    await waitFor(lastGrave);
    assert.equal(await look(lastGrave), "squid");
  }),

  play("bocor", async ({ page, begin, press, waitFor, look, picture, touch, lift, middleOf }) => {
    await begin();
    await look((game) => { game.save.trip.x = 330; }); // exactly in front of the rock
    await page.waitForTimeout(1000); // the camera must catch up, because the finger pushes from behind
    await touch([[width / 2, height - 130]]);
    await page.waitForSelector("text=Perahu bocor!");
    await lift();
    await press("text=Siap!");
    await page.waitForTimeout(3000);
    await press(".go-home");
    const water = await look((game) => game.save.trip.leak.water);
    await touch([await middleOf(".bail")]); // bail while PULANG sails
    await page.waitForTimeout(500);
    await picture("bail");
    assert.ok((await look((game) => game.save.trip.leak.water)) < water);
    assert.ok(await look((game) => game.view.isGoingHome));
    await lift();
    await waitFor((game) => game.save.screen === "home");
    assert.equal(await look((game) => game.save.stats.leaks), 1);
    await picture("repaired");
  }),

  // Not a danger, but it needs the same helpers.
  play("mantap", async ({ page, begin, press, look, waitFor, picture }) => {
    await begin();
    await look((game) => {
      game.save.trip.isAnchored = true;
      game.save.hasSeenHelp.fish = game.save.hasSeenHelp.reel = true;
      Object.assign(game.session, { phase: "bite", seconds: 0, fishId: "kembung", bait: "basic", hook: { far: 0.3, depth: 0.4, seconds: 1 } });
    });
    await page.tap(".action:visible");
    await waitFor((game) => game.session.game !== null);
    // Hold the fish in the bar for the player.
    await look((game) => {
      const { game: reel } = game.session;
      const follow = () => { reel.bar = Math.max(0, Math.min(1 - reel.barSize, reel.fish - reel.barSize / 2)); reel.barSpeed = 0; if (!reel.result) requestAnimationFrame(follow); };
      follow();
    });
    await page.waitForTimeout(1500);
    await picture("reeling");
    await page.waitForSelector("text=MANTAP!");
    await page.waitForTimeout(600);
    await picture("card");
    assert.equal(await look((game) => game.save.stats.perfect), 1);
  }),

  play("tua", async ({ page, begin, press, look, picture }) => {
    await begin();
    await look((game) => { game.save.hold.push({ id: "teri", size: 5, quality: 0, price: 3000 }); game.save.fisher.days = 12; game.save.fisher.lifespan = 12; });
    await page.waitForTimeout(500);
    await page.tap(".go-home");
    await page.waitForSelector(".start.night");
    await picture("old");
    await press(".start");
    await page.waitForSelector("text=Selamat jalan, Pak Budi");
    await page.waitForTimeout(400);
    await picture("goodbye");
    await press("text=Teruskan warisan");
    await page.fill("input", "Sari");
    await press("button[type=submit]");
    assert.deepEqual(await look((game) => [game.save.hold.length, game.save.fisher.generation, game.save.fisher.days]), [1, 2, 1]);
    await press("text=Makam");
    await page.waitForSelector("text=Meninggal dengan tenang");
  }),
]);

await browser.close();
server.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
