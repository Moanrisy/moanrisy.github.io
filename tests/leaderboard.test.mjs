import { test } from "node:test";
import assert from "node:assert/strict";
import { checkName } from "../netlify/leaderboard/name-filter.mjs";
import { handleScores, addScore } from "../netlify/leaderboard/scores.mjs";

// ---------- Names ----------

test("normal names are allowed, even when a bad word hides inside them", () => {
  for (const name of [
    "Budi", "Siti Aminah", "Asuna", "Pantai", "Taiga", "Hassan", "Titin", "Titik", "Nazila", "Nazira", "Peacock",
    "Kanal 7", "Ashita", "Yoshito", "Babilonia", "Cokro", "Cucuk", "Essex", "Perekat", "Nigeria", "Dickson", "Analisa",
    "Homer", "Kasur", "Masuk", "Tetekan", "Moanrisy", "SPPG 01", "Ibu Dapur", "Raka99", "Ewening", "Banciro", "Coklat",
  ]) assert.equal(checkName(name), "ok", name);
});
test("Indonesian and English bad words are blocked", () => {
  for (const name of [
    "kontol", "Memek", "anjing", "ngentot", "BANGSAT", "goblok", "tolol", "jancok", "asu", "babi", "tai", "bajingan",
    "pepek", "lonte", "kntl", "ajg", "bgst", "fuck", "FUCKER", "shit", "shithead", "bitch", "asshole", "dick", "pussy",
    "nigger", "nigga", "faggot", "cunt", "porn", "nazi", "hitler", "TesClaude",
  ]) assert.equal(checkName(name), "blocked", name);
});
test("common tricks do not get around the filter", () => {
  for (const name of [
    "k0nt0l", "K O N T O L", "kon tol", "kooontoool", "4njing", "anj1ng", "b4b1", "asu123", "a s u", "4su99", "asuuu",
    "si babi", "fuuuck", "f u c k", "sh1t", "b1tch", "d1ck", "n1gg3r", "g0bl0k", "t0l0l", "kont0l69", "Mr Asu",
  ]) assert.equal(checkName(name), "blocked", name);
});
test("names must be 2 to 12 simple letters and numbers, and never a phone number", () => {
  for (const name of ["", " ", "a", "abcdefghijklm", "<b>hi</b>", "a@b.com", "0812345678", "халло", "😀😀", null, 42, {}])
    assert.equal(checkName(name), "format", String(name));
});

// ---------- Scores ----------

// Works like Netlify's storage. `clash` makes the first writes fail, as if someone else saved first.
function fakeStore({ clash = 0 } = {}) {
  let data = null, version = 0;
  return {
    writes: 0,
    async getWithMetadata() { return data && { data: structuredClone(data), etag: String(version) }; },
    async setJSON(key, value, { onlyIfMatch, onlyIfNew }) {
      this.writes++;
      if (clash-- > 0) return { modified: false };
      if (onlyIfNew ? data : onlyIfMatch !== String(version)) return { modified: false };
      data = structuredClone(value); version++;
      return { modified: true };
    },
    fill(value) { data = value; version++; },
  };
}
const send = async (store, body, headers = { "content-type": "application/json" }) => {
  const response = await handleScores(new Request("https://x/api", {
    method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body),
  }), store);
  return { status: response.status, ...(await response.json()) };
};
const read = async (store) => (await (await handleScores(new Request("https://x/api"), store)).json()).scores;

test("a score can be saved and read again", async () => {
  const store = fakeStore();
  assert.deepEqual(await read(store), []);
  const saved = await send(store, { name: "  Budi   S ", day: 2, portions: 700 });
  assert.equal(saved.status, 200); assert.equal(saved.rank, 1);
  assert.deepEqual(await read(store), [{ name: "Budi S", day: 2, portions: 700 }]);
});
test("the list is sorted, has 20 places, and each name appears once with its best score", () => {
  let scores = [];
  for (let i = 1; i <= 25; i++) ({ scores } = addScore(scores, { name: `P${i}`, day: 9, portions: i * 50 }));
  assert.equal(scores.length, 20); assert.equal(scores[0].name, "P25"); assert.equal(scores.at(-1).name, "P6");
  assert.equal(addScore(scores, { name: "Low", day: 1, portions: 50 }).rank, null);
  const lower = addScore(scores, { name: "p25", day: 1, portions: 100 });
  assert.equal(lower.scores[0].portions, 1250); assert.equal(lower.rank, 1);
  const higher = addScore(scores, { name: "p 6", day: 9, portions: 5000 });
  assert.equal(higher.rank, 1); assert.equal(higher.scores.length, 20);
});
test("bad names and impossible scores are refused", async () => {
  const store = fakeStore();
  assert.equal((await send(store, { name: "k0nt0l", day: 1, portions: 100 })).error, "name-blocked");
  assert.equal((await send(store, { name: "<b>", day: 1, portions: 100 })).error, "name-format");
  for (const score of [
    { day: 1, portions: 550 }, { day: 2, portions: 3250 }, { day: 1, portions: 75 }, { day: 1, portions: 0 }, { day: 0, portions: 50 },
    { day: 1.5, portions: 50 }, { day: 1, portions: "100" }, { day: 9999, portions: 100 }, { portions: 100 }, { day: 1, portions: -50 },
  ]) assert.equal((await send(store, { name: "Budi", ...score })).error, "score", JSON.stringify(score));
  for (const body of ["{oops", "null", "[]", "x".repeat(5000)]) assert.equal((await send(store, body)).status, 400);
  assert.equal((await send(store, { name: "Budi", day: 1, portions: 100 }, { "content-type": "text/plain" })).status, 400);
  assert.equal(store.writes, 0);
});
test("two players saving at the same time do not erase each other", async () => {
  const store = fakeStore({ clash: 2 });
  assert.equal((await send(store, { name: "Ani", day: 1, portions: 200 })).status, 200);
  assert.equal((await send(fakeStore({ clash: 99 }), { name: "Ani", day: 1, portions: 200 })).status, 503);
});
test("a word added to the filter later also hides old names", async () => {
  const store = fakeStore();
  store.fill([{ name: "kontol", day: 1, portions: 500 }, { name: "Budi", day: 1, portions: 100 }]);
  assert.deepEqual((await read(store)).map((s) => s.name), ["Budi"]);
});
test("other request types are refused", async () => {
  assert.equal((await handleScores(new Request("https://x/api", { method: "DELETE" }), fakeStore())).status, 405);
});
