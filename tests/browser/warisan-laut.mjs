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
async function play(name, story) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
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
      for (let i = 0; i < 400; i++) {
        if (await player.look(code, value)) return;
        await page.waitForTimeout(25);
      }
      assert.fail(`${name}: waited too long for ${code}`);
    },
    async picture(title) {
      if (pictureFolder) await page.screenshot({ path: join(pictureFolder, `${name}-${++step}-${title}.png`) });
    },
    async begin(fisherName) {
      await page.goto(GAME_URL);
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

// Holds a finger towards the closest fishing spot until the boat is there.
async function sailToSpot({ look, touch, lift, page }) {
  for (let i = 0; i < 60; i++) {
    const way = await look((game) => {
      const { trip } = game.save;
      const far = (spot) => Math.hypot(spot.x - trip.x, spot.y - trip.y);
      const spot = trip.spots.toSorted((a, b) => far(a) - far(b))[0];
      const box = document.getElementById("world").getBoundingClientRect();
      const scale = box.width / 180;
      return {
        distance: far(spot),
        x: Math.max(20, Math.min(box.width - 20, (spot.x - game.view.camera.x) * scale)) + box.left,
        y: Math.max(100, Math.min(box.height - 150, (spot.y - game.view.camera.y) * scale)) + box.top,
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
    const { page, look, tap, waitFor, picture } = player;
    await player.begin("Pak Budi");
    await picture("home");
    await player.press(".start");
    await player.press("text=Siap!");
    await sailToSpot(player);
    await picture("spot");
    await tap(".action");
    await player.press("text=Siap!");

    for (let attempt = 0; attempt < 5 && (await look((game) => game.save.hold.length)) === 0; attempt++) {
      await tap(".action");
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
    await touch(195, 200);
    await waitFor((game) => game.save.trip.warnings === 2); // the boat stops at the last safe moment
    await page.waitForTimeout(600);
    assert.ok(await look((game) => game.save.gas > 100 && !game.view.isMoving));
    await picture("last-chance");
    await lift();
    await look((game) => { game.save.gas = 20; }); // skip the long way
    await touch(195, 200); // sail on anyway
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
    await touch(195, 200);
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
