// Two phones share one family through a family code, in a real browser and with the real save rules.
//
//   npm install --no-save playwright     (once)
//   node tests/browser/warisan-laut-online.mjs
//
// It starts its own server and uses the Chrome on your computer.
// Add a folder name to also save a picture of every step. For a small phone, set PHONE=360x640 first.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { startServer } from "./online-server.mjs";

const pictureFolder = process.argv[2];
if (pictureFolder) mkdirSync(pictureFolder, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const [width, height] = (process.env.PHONE ?? "390x844").split("x").map(Number);

// Every story has its own server, so it can break the connection without disturbing the others.
async function play(name, story) {
  const server = await startServer(0);
  const contexts = [];
  let step = 0;

  async function newPhone(fisherName) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    contexts.push(context);
    // http on a home network has no clipboard, so test the way that works everywhere.
    await context.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    // Do not wait as long as in the real game.
    await context.route("**/js/config.js", async (route) => {
      const response = await route.fetch();
      const faster = (await response.text()).replace("groupSeconds: 4", "groupSeconds: 0.2").replace("restSeconds: 20", "restSeconds: 0.2").replace("firstRetry: 30", "firstRetry: 1");
      await route.fulfill({ response, body: faster });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(30000); // a busy computer loads slowly
    page.on("pageerror", (error) => errors.push(`${name}: ${error.stack}`));
    const phone = {
      page, context,
      look: (code, value) => page.evaluate(
        `import("./js/main.js").then((module) => (${code})(module.game, ${JSON.stringify(value ?? null)}))`),
      open: () => page.goto(`http://127.0.0.1:${server.port}/play/warisan-laut/`),
      // New buttons and windows ignore taps for a moment, so tap at the speed of a person.
      async press(selector) {
        await page.waitForSelector(selector);
        await page.waitForTimeout(500);
        await page.tap(selector);
      },
      async waitFor(code, value) {
        for (let i = 0; i < 600; i++) {
          if (await phone.look(code, value)) return;
          await page.waitForTimeout(25);
        }
        assert.fail(`${name}: waited too long for ${code}`);
      },
      async makeCode() {
        await phone.press(".family-button");
        await phone.press("text=Buat kode");
        return page.locator(".family-code").textContent();
      },
      async typeCode(code) {
        await page.fill("input[name=family-code]", code);
        await phone.press("button[type=submit]");
      },
      async buyBait() {
        await phone.press("text=Toko");
        await phone.press(".price.green >> nth=0");
        await phone.press(".close");
      },
      async picture(title) {
        if (!pictureFolder) return;
        await page.waitForTimeout(250); // the window opens with a small animation
        await page.screenshot({ path: join(pictureFolder, `${name}-${++step}-${title}.png`) });
      },
    };
    await phone.open();
    if (fisherName) {
      await page.fill("input", fisherName);
      await phone.press("button[type=submit]");
      await page.waitForSelector(".start");
    }
    return phone;
  }

  const online = () => JSON.parse([...server.state.store.records.values()][0].text).save;
  const untilOnline = async (isRight) => {
    for (let i = 0; i < 600; i++) {
      if (server.state.store.records.size && isRight(online())) return;
      await new Promise((done) => setTimeout(done, 25));
    }
    assert.fail(`${name}: waited too long for ${isRight}`);
  };

  try {
    await story({ newPhone, server: server.state, online, untilOnline });
    console.log(`ok   ${name}`);
  } catch (error) {
    errors.push(`${name}: ${error.stack}`);
    for (const [i, context] of contexts.entries()) {
      if (pictureFolder) await context.pages()[0].screenshot({ path: join(pictureFolder, `${name}-FAILED-${i}.png`) });
    }
  }
  for (const context of contexts) await context.close();
  server.close();
}

const twoPhones = async ({ newPhone, server, untilOnline }) => {
  const a = await newPhone("Pak Budi");
  assert.equal(server.requests.length, 0); // nothing is sent without a code
  await a.picture("home");
  await a.press(".family-button");
  await a.picture("no-code");
  await a.press("text=Buat kode");
  const code = await a.page.locator(".family-code").textContent();
  assert.match(code, /^\w{4}-\w{4}$/);
  await a.page.waitForSelector("text=Tersimpan online baru saja.");
  await a.press("text=Salin kode");
  await a.page.waitForSelector(".toast");
  await a.picture("code");
  await a.press(".close");

  const b = await newPhone();
  await b.picture("name");
  await b.press("text=Punya kode keluarga?");
  await b.picture("join");
  await b.typeCode("2222-2222");
  await b.page.waitForSelector("text=Kode tidak ditemukan");
  await b.picture("wrong-code");
  await b.press(".close");
  await b.press("text=Punya kode keluarga?"); // closing goes back to the name
  await b.typeCode(` ${code.toLowerCase().replace("-", "  ")} `);
  await b.page.waitForSelector(".start");
  assert.equal(await b.page.locator(".who strong").textContent(), "Pak Budi");
  await b.picture("joined");

  await b.buyBait();
  await untilOnline((save) => save.bait.basic === 17);
  await a.page.reload();
  await a.waitFor((game) => game.save.bait.basic === 17);
  await a.picture("updated");
  for (const { url } of server.requests) assert.equal(url, "/api/warisan-laut/save"); // no code in an address
};

const offline = async ({ newPhone, server, untilOnline }) => {
  const a = await newPhone("Wati");
  await a.context.setOffline(true);
  await a.press(".family-button");
  await a.press("text=Buat kode");
  await a.page.waitForSelector("text=Tidak ada koneksi internet.");
  await a.picture("no-connection");
  await a.context.setOffline(false);
  await a.press("text=Buat kode");
  await a.page.waitForSelector(".family-code");
  await a.press(".close");

  await a.context.setOffline(true);
  await a.look((game) => { game.save.money = 50000; });
  await a.buyBait(); // the game goes on
  await a.page.waitForTimeout(500);
  await a.press(".family-button");
  await a.page.waitForSelector("text=Nanti dicoba lagi");
  await a.picture("waiting");
  await a.context.setOffline(false);
  await untilOnline((save) => save.bait.basic === 17);
  await a.page.waitForSelector("text=Tersimpan online baru saja.");

  // The save arrives, but the answer gets lost, and the page closes.
  server.trouble = "lost";
  await a.press(".close");
  await a.buyBait();
  await untilOnline((save) => save.bait.basic === 22);
  server.trouble = null;
  await a.open();
  await a.buyBait();
  await untilOnline((save) => save.bait.basic === 27);
  assert.equal(await a.page.locator("text=Pilih permainan").count(), 0);

  await a.press(".family-button");
  await a.press("text=Berhenti memakai kode");
  await a.picture("leave");
  await a.press("text=Ya, berhenti");
  await a.page.waitForSelector("text=Buat kode");
  assert.equal(await a.look((game) => game.save.fisher.name), "Wati");
};

const conflict = async ({ newPhone, online, untilOnline }) => {
  const a = await newPhone("Pak Budi");
  const code = await a.makeCode();
  await a.press(".close");
  const b = await newPhone("Joko"); // a phone with its own game
  await b.press(".family-button");
  await b.press("text=Punya kode");
  await b.typeCode(code);
  await b.page.waitForSelector("text=Ganti permainan?");
  await b.picture("replace");
  await b.press("text=Ya, ganti");
  await b.waitFor((game) => game.save.fisher.name === "Pak Budi");

  // Both play on. The second one to save must choose.
  await b.look((game) => { game.save.day = 4; game.save.money = 250000; });
  await b.buyBait();
  await untilOnline((save) => save.money === 245000);
  await a.buyBait();
  await a.page.waitForSelector("text=Pilih permainan");
  await a.picture("choice");
  await a.page.waitForTimeout(400); // this window ignores quick taps a bit longer
  await a.press("text=Pakai yang online");
  await a.waitFor((game) => game.save.money === 245000);
  await a.picture("chosen");

  // A fisher who is lost on one phone cannot be saved by the other one.
  await a.context.setOffline(true);
  await a.look(async (game) => {
    const [home, voyage, { CONFIG }] = await Promise.all([import("./js/rules/home.js"), import("./js/rules/voyage.js"), import("./js/config.js")]);
    game.save.isEvening = false;
    voyage.startTrip(game.save, CONFIG, Math.random);
    home.loseFisher(game.save, "storm");
  });
  await a.page.evaluate(() => window.dispatchEvent(new Event("pagehide"))); // saves the game
  await b.buyBait();
  await untilOnline((save) => save.money === 240000);
  await a.context.setOffline(false);
  await a.open();
  await a.press("text=Teruskan warisan");
  await a.page.waitForSelector("text=Pilih permainan");
  await a.picture("choice-lost");
  await a.page.waitForTimeout(400); // this window ignores quick taps a bit longer
  await a.press("text=Pakai yang online");
  await a.page.waitForSelector("text=Selamat jalan, Pak Budi");
  await a.picture("still-lost");
  await untilOnline((save) => save.graves.length === 1);
  assert.equal(online().screen, "lost");
};

// One after the other: every story already draws two games at the same time.
await play("two-phones", twoPhones);
await play("offline", offline);
await play("conflict", conflict);

await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
