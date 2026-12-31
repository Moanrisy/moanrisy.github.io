import { test } from "node:test";
import assert from "node:assert/strict";
import { CODE_LETTERS, handleFamilySave, keyOf } from "../netlify/warisan-laut/family-save.mjs";
import { CONFIG as config } from "../play/warisan-laut/js/config.js";
import { ACHIEVEMENTS } from "../play/warisan-laut/js/data/achievements.js";
import { FISH } from "../play/warisan-laut/js/data/fish.js";
import { tidyCode } from "../play/warisan-laut/js/online/api.js";
import { fingerprint, portable, readOnline } from "../play/warisan-laut/js/online/copies.js";
import { COPIES_KEY, LINK_KEY, newSync } from "../play/warisan-laut/js/online/sync.js";
import * as home from "../play/warisan-laut/js/rules/home.js";
import { KEY, newSave, readSave, repairSave } from "../play/warisan-laut/js/rules/save.js";
import * as voyage from "../play/warisan-laut/js/rules/voyage.js";
import { memoryStore } from "./memory-store.mjs";

function family(name = "Budi") {
  const save = newSave(config);
  home.nameFisher(save, name, config);
  return save;
}
const id = (number) => number.toString(16).padStart(32, "0");
const post = async (store, body, headers = { "content-type": "application/json" }) => {
  const response = await handleFamilySave(new Request("https://x/api", {
    method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body),
  }), store);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return { status: response.status, ...(await response.json()) };
};

// The biggest save a very long family could have.
function bigSave(graves) {
  const save = family("Pak Budiman");
  const fish = { id: "kakap-merah", size: 9999, quality: 3, price: 100000 };
  save.hold = Array(26).fill(fish);
  save.upgrades = { rod: 3, engine: 3, tank: 3, box: 3 };
  for (const { id } of FISH) save.collection[id] = { count: 999999, size: 9999, quality: 3, day: 99999 };
  for (const { id } of ACHIEVEMENTS) save.achievements[id] = 99999;
  save.graves = Array.from({ length: graves }, (_, i) => ({
    name: "Pak Budiman", generation: i + 1, days: 9999, caught: 99999, best: fish, day: 99999, fishLost: 26, cause: "storm",
  }));
  return save;
}

// ---------- Server ----------

test("a family can be created, loaded and saved", async () => {
  const store = memoryStore();
  const save = portable(family(), config);
  const { status, code } = await post(store, { action: "create", save, id: id(1) });
  assert.equal(status, 200);
  assert.match(code, new RegExp(`^[${CODE_LETTERS}]{8}$`));
  assert.deepEqual(await post(store, { action: "load", code }), { status: 200, id: id(1), save });
  save.money = 777;
  assert.equal((await post(store, { action: "save", code, save, id: id(2), seen: [id(1)] })).status, 200);
  assert.equal((await post(store, { action: "load", code })).save.money, 777);
});
test("the storage only sees a hash of the code", async () => {
  const store = memoryStore();
  const { code } = await post(store, { action: "create", save: family(), id: id(1) });
  assert.deepEqual([...store.records.keys()], [keyOf(code)]);
  assert.ok(!JSON.stringify([...store.records]).includes(code));
});
test("a new family never lands on an existing one", async () => {
  const store = memoryStore();
  store.setJSON = async () => ({ modified: false });
  assert.equal((await post(store, { action: "create", save: family(), id: id(1) })).status, 503);
});
test("a wrong code opens nothing and creates nothing", async () => {
  const store = memoryStore();
  for (const code of ["22222222", "2222", "", null, 5, {}, ["22222222"], "2222-2222", "__proto__"]) {
    assert.equal((await post(store, { action: "load", code })).error, "code");
    assert.equal((await post(store, { action: "save", code, save: family(), id: id(1), seen: [] })).error, "code");
  }
  assert.equal(store.writes, 0);
});
test("bad requests are refused", async () => {
  const store = memoryStore();
  for (const body of ["{oops", "null", "[]", "5", {}, { action: "delete" }, { action: "constructor" }]) {
    assert.equal((await post(store, body)).status, 400, JSON.stringify(body));
  }
  const good = { action: "create", save: family(), id: id(1) };
  assert.equal((await post(store, good, { "content-type": "text/plain" })).status, 400);
  assert.equal((await post(store, { ...good, id: "1" })).status, 400);
  for (const change of [
    { version: 2 }, { screen: "sea" }, { screen: 1 }, { day: 0 }, { day: "1" }, { money: -1 }, { money: null }, { graves: {} },
    { hold: null }, { collection: [] }, { upgrades: null }, { fisher: null },
  ]) assert.equal((await post(store, { ...good, save: { ...good.save, ...change } })).status, 400, JSON.stringify(change));
  const { code } = await post(store, good);
  for (const seen of [undefined, "x", [5], Array(41).fill(id(1))]) {
    assert.equal((await post(store, { action: "save", code, save: family(), id: id(2), seen })).status, 400);
  }
  assert.equal((await handleFamilySave(new Request("https://x/api"), store)).status, 405);
  assert.equal(store.writes, 1);
});
test("a huge family fits, and more than that is refused", async (t) => {
  const store = memoryStore();
  t.diagnostic(`characters: ${[0, 100, 400].map((graves) => `${graves} graves ${JSON.stringify(bigSave(graves)).length}`)}`);
  assert.equal((await post(store, { action: "create", save: bigSave(400), id: id(1) })).status, 200);
  assert.equal((await post(store, { action: "create", save: bigSave(1000), id: id(1) })).status, 413);
});
test("a copy that the phone has not seen is never overwritten", async () => {
  const store = memoryStore();
  const { code } = await post(store, { action: "create", save: family("A"), id: id(1) });
  await post(store, { action: "save", code, save: family("B"), id: id(2), seen: [id(1)] });
  const late = await post(store, { action: "save", code, save: family("C"), id: id(3), seen: [id(1)] });
  assert.deepEqual([late.status, late.error, late.id, late.save.fisher.name], [409, "conflict", id(2), "B"]);
  assert.equal((await post(store, { action: "load", code })).save.fisher.name, "B");
});
test("two phones saving at the same moment: one wins, the other is told", async () => {
  const store = memoryStore();
  const { code } = await post(store, { action: "create", save: family("A"), id: id(1) });
  let first;
  store.beforeWrite = async () => { first = await post(store, { action: "save", code, save: family("B"), id: id(2), seen: [id(1)] }); };
  const second = await post(store, { action: "save", code, save: family("C"), id: id(3), seen: [id(1)] });
  assert.deepEqual([first.status, second.status, second.save.fisher.name], [200, 409, "B"]);
});
test("sending the same copy twice is fine", async () => {
  const store = memoryStore();
  const { code } = await post(store, { action: "create", save: family(), id: id(1) });
  const question = { action: "save", code, save: family("B"), id: id(2), seen: [id(1)] };
  assert.equal((await post(store, question)).status, 200);
  assert.equal((await post(store, question)).status, 200);
});

// ---------- Two phones ----------

test("a code can be typed in many ways", () => {
  for (const text of ["ACD5-EF82", "acd5ef82", " acd5 ef82 ", "ACDS-EFBZ"]) assert.equal(tidyCode(text), "ACD5EF82");
});
test("equal saves have equal fingerprints, also after closing the page", () => {
  const save = family();
  save.collection = { teri: { count: 1, size: 5, quality: 0, day: 1 }, badut: { count: 1, size: 5, quality: 0, day: 1 } };
  const after = repairSave(JSON.parse(JSON.stringify(save)), config);
  assert.equal(fingerprint(portable(save, config)), fingerprint(portable(after, config)));
  save.isMuted = true;
  assert.equal(fingerprint(portable(save, config)), fingerprint(portable(after, config)));
  save.money++;
  assert.notEqual(fingerprint(portable(save, config)), fingerprint(portable(after, config)));
});

// A phone with its own storage and clock. `reload()` is like closing and opening the page.
function phone(store, save) {
  const files = new Map();
  const storage = { getItem: (key) => files.get(key) ?? null, setItem: (key, value) => files.set(key, value) };
  if (save) storage.setItem(KEY, JSON.stringify(save));
  const one = {
    storage, trouble: null, requests: 0, choices: [], problems: 0, replaced: 0, canInterrupt: true, isStopped: false, now: 1000,
    reload() {
      one.timers = new Map();
      one.save = readSave(storage, config);
      let nextTimer = 0;
      one.sync = newSync({
        save: one.save, storage, config,
        async ask(question) {
          one.requests++;
          if (one.trouble === "offline") throw new Error("offline");
          const { status, ...answer } = await post(store, question);
          if (one.trouble === "lost") throw new Error("offline");
          if (status !== 200) throw Object.assign(new Error(answer.error), { answer });
          return answer;
        },
        game: {
          isStopped: () => one.isStopped,
          canInterrupt: () => one.canInterrupt,
          showReplaced() { one.replaced++; one.sync.saved(); },
          showChoice: (choice) => one.choices.push(choice),
          showProblem: () => one.problems++,
        },
        clock: {
          now: () => one.now,
          later(action, wait) { one.timers.set(++nextTimer, { action, at: one.now + wait }); return nextTimer; },
          cancel: (timer) => one.timers.delete(timer),
        },
      });
      one.sync.start();
    },
    async wait(seconds) {
      const end = one.now + seconds * 1000;
      while (true) {
        const [key, next] = [...one.timers].sort((a, b) => a[1].at - b[1].at)[0] ?? [];
        if (!next || next.at > end) break;
        one.timers.delete(key);
        one.now = Math.max(one.now, next.at);
        await next.action();
        await new Promise(setImmediate);
      }
      one.now = end;
    },
    earn(money) { one.save.money += money; one.keep(); },
    keep() { storage.setItem(KEY, JSON.stringify(one.save)); one.sync.saved(); },
    join: async (code) => one.sync.join(await one.sync.find(code)),
    copies: () => JSON.parse(storage.getItem(COPIES_KEY) ?? "[]").map((copy) => copy.save),
  };
  one.reload();
  return one;
}
async function twoPhones() {
  const store = memoryStore();
  const a = phone(store, family());
  await a.sync.create();
  const b = phone(store);
  await b.join(a.sync.code);
  return { store, a, b, online: async () => (await post(store, { action: "load", code: a.sync.code })).save };
}

test("without a code, nothing is ever sent", async () => {
  const a = phone(memoryStore(), family());
  a.earn(5); a.sync.hurry(); a.sync.cameBack();
  await a.wait(1000);
  assert.equal(a.requests, 0);
  assert.equal(a.storage.getItem(LINK_KEY), null);
});
test("a second phone continues the family, and the first one gets it back", async () => {
  const { a, b } = await twoPhones();
  assert.equal(b.save.fisher.name, "Budi");
  b.save.isMuted = true;
  b.earn(500);
  await b.wait(60);
  a.reload();
  await a.wait(1);
  assert.equal(a.save.money, b.save.money);
  assert.equal(a.save.isMuted, false); // sound belongs to the phone
  assert.equal(a.choices.length, 0);
});
test("many changes become few requests, and trips are not sent", async () => {
  const { a } = await twoPhones();
  a.requests = 0;
  for (let i = 0; i < 10; i++) { a.earn(1); await a.wait(0.3); }
  await a.wait(30);
  assert.equal(a.requests, 1);
  a.keep();
  await a.wait(300);
  assert.equal(a.requests, 1); // nothing new
  voyage.startTrip(a.save, config, Math.random);
  for (let i = 0; i < 50; i++) { a.save.gas -= 1; a.keep(); await a.wait(2); }
  assert.equal(a.requests, 1);
});
test("without internet the game goes on, and it is sent later", async () => {
  const { a, online } = await twoPhones();
  a.trouble = "offline";
  a.requests = 0;
  for (let i = 0; i < 60; i++) { a.earn(10); await a.wait(60); }
  assert.ok(a.requests < 25, String(a.requests));
  assert.equal(a.sync.status.problem, "offline");
  assert.equal(a.problems, 0); // no messages about something that passes by itself
  a.reload();
  a.trouble = null;
  await a.wait(1);
  assert.equal((await online()).money, a.save.money);
  assert.equal(a.sync.status.problem, null);
  assert.equal(a.choices.length, 0);
});
test("a lost answer is not a conflict, also after playing on and closing the page", async () => {
  const { a, online } = await twoPhones();
  a.trouble = "lost";
  a.earn(100); await a.wait(60);
  a.earn(100); await a.wait(200);
  a.reload();
  a.trouble = null;
  a.earn(100); await a.wait(60);
  assert.equal(a.choices.length, 0);
  assert.equal((await online()).money, a.save.money);
});
test("two phones that both played: the player chooses, and the other copy is kept", async () => {
  for (const isOnline of [true, false]) {
    const { a, b, online } = await twoPhones();
    a.earn(100); b.earn(900);
    await b.wait(60); await a.wait(60);
    const [choice] = a.choices;
    assert.deepEqual([choice.here.money, choice.online.money], [10100, 10900]);
    assert.equal((await online()).money, 10900);
    await a.wait(300);
    assert.equal(a.choices.length, 1); // asked once, and nothing sent in the meantime
    choice.choose(isOnline);
    choice.choose(!isOnline); // a second tap does nothing
    await a.wait(60);
    assert.equal(a.save.money, isOnline ? 10900 : 10100);
    assert.equal((await online()).money, a.save.money);
    assert.ok(a.copies().some((copy) => copy.money === (isOnline ? 10100 : 10900)));
  }
});
test("closing the page instead of choosing asks again", async () => {
  const { a, b } = await twoPhones();
  a.earn(100); b.earn(900);
  await b.wait(60); await a.wait(60);
  a.reload();
  await a.wait(5);
  assert.equal(a.choices.length, 2);
  assert.equal(a.save.money, 10100);
});
test("the choice waits for a good moment, and looks again at what is new", async () => {
  const { a, b } = await twoPhones();
  b.earn(900); await b.wait(60);
  a.canInterrupt = false;
  a.reload(); await a.wait(10);
  assert.equal(a.save.money, 10000);
  a.earn(1); // now there is something to lose
  a.canInterrupt = true;
  await a.wait(1);
  assert.equal(a.choices.length, 1);
});
test("a lost fisher stays lost, whatever you choose", async () => {
  for (const isOnline of [true, false]) {
    // The first phone loses the fisher without internet, and the second one plays on.
    const { a, b, online } = await twoPhones();
    a.trouble = "offline";
    home.loseFisher(a.save, "storm"); a.keep(); await a.wait(1);
    b.earn(900); await b.wait(60);
    a.trouble = null;
    await a.wait(400);
    assert.equal(a.choices[0].lost, "Budi");
    a.choices[0].choose(isOnline);
    await a.wait(60);
    assert.deepEqual([a.save.screen, a.save.graves.length, a.save.graves[0].cause], ["lost", 1, "storm"]);
    assert.equal((await online()).graves.length, 1);
    // The second phone cannot bring Budi back either.
    b.earn(1); await b.wait(60);
    assert.equal(b.choices[0].lost, "Budi");
    b.choices[0].choose(false);
    assert.equal(b.save.screen, "lost");
  }
});
test("a loss is sent at once, and leaving and coming back does not undo it", async () => {
  const { a, online } = await twoPhones();
  a.trouble = "offline";
  home.loseFisher(a.save, "gas"); a.keep(); await a.wait(0);
  const { code } = a.sync;
  a.sync.leave();
  assert.ok(!a.storage.getItem(LINK_KEY).includes(code)); // the code itself is forgotten
  a.trouble = null;
  a.reload();
  const found = await a.sync.find(code);
  assert.equal(found.mustConfirm, false);
  a.sync.join(found);
  await a.wait(60);
  assert.equal(a.save.screen, "lost");
  assert.equal((await online()).screen, "lost");
});
test("a phone with its own game must confirm, keeps a copy, and never changes the family", async () => {
  const { store, a, online } = await twoPhones();
  const c = phone(store, family("Joko"));
  const found = await c.sync.find(a.sync.code);
  assert.deepEqual([found.mustConfirm, found.here.name, found.online.name], [true, "Joko", "Budi"]);
  assert.equal(c.sync.code, null);
  c.sync.join(found);
  assert.equal(c.save.fisher.name, "Budi");
  assert.equal(c.copies()[0].fisher.name, "Joko");
  await c.wait(60);
  assert.equal((await online()).fisher.name, "Budi");
});
test("a wrong code changes nothing", async () => {
  const a = phone(memoryStore(), family());
  await assert.rejects(a.sync.find("22222222"), /code/);
  assert.equal(a.sync.code, null);
  assert.equal(a.save.fisher.name, "Budi");
});
test("a family that disappeared online is reported, and the phone keeps its game", async () => {
  const { store, a } = await twoPhones();
  store.records.clear();
  a.requests = 0;
  a.earn(5); await a.wait(1000);
  assert.deepEqual([a.sync.status.problem, a.problems, a.requests, a.save.money], ["code", 1, 1, 10005]);
});
test("junk from the server never replaces a family", async () => {
  for (const junk of [null, 5, [], {}, { version: 2 }, { version: 1 }, { version: 1, screen: "home", fisher: { name: 5 } }]) {
    assert.equal(readOnline(junk, config), null, JSON.stringify(junk));
  }
  const half = readOnline({ version: 1, screen: "sea", money: "lots", day: -5, fisher: { name: "Budi" }, graves: [null, 3] }, config);
  assert.deepEqual([half.screen, half.money, half.day, half.graves], ["home", config.startMoney, 1, []]);

  const { store, a } = await twoPhones();
  const [key] = store.records.keys();
  store.records.set(key, { etag: "x", text: JSON.stringify({ id: id(9), save: { version: 2, future: true } }) });
  a.requests = 0;
  a.earn(5); await a.wait(1000);
  assert.deepEqual([a.sync.status.problem, a.save.money, a.requests], ["unreadable", 10005, 1]);
});
test("a tab that stopped does not touch the online save", async () => {
  const { a } = await twoPhones();
  a.requests = 0;
  a.earn(5);
  a.isStopped = true;
  await a.wait(100);
  assert.equal(a.requests, 0);
});
