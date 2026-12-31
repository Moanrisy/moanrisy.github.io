// Keeps one save per family code. `store` is passed in, so tests can use a fake one.
//
// Every saved copy has an id, made by the phone that sent it. A phone also says which copies it has
// already seen. If the copy we have is not one of those, another phone saved in between, and we refuse.
// The phone knows the ids it sent even when our answer got lost, so trying again is never a conflict.
import { createHash, randomInt } from "node:crypto";

// Without 0 O 1 I L, and without S B Z, which look like 5 8 2 in the font of the game.
export const CODE_LETTERS = "23456789ACDEFGHJKMNPQRTUVWXY";
const CODE_LENGTH = 8;
const LONGEST_REQUEST = 100_000; // characters; a family with 100 graves needs about 20,000
const MOST_SEEN = 40;
const TRIES = 5;
const CODE = new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`);
const ID = /^[0-9a-f]{32}$/;

const ACTIONS = { create, load, save };

export async function handleFamilySave(request, store) {
  if (request.method !== "POST") return reply(405, { error: "method" });
  const { body, error } = await readBody(request);
  if (error) return reply(error === "too-large" ? 413 : 400, { error });
  if (!Object.hasOwn(ACTIONS, body.action)) return reply(400, { error: "request" });
  return ACTIONS[body.action](body, store);
}

async function create({ save, id }, store) {
  if (!isId(id) || !looksLikeSave(save)) return reply(400, { error: "request" });
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const code = newCode();
    // onlyIfNew: a new family can never land on the save of another one.
    const { modified } = await store.setJSON(keyOf(code), record(id, save), { onlyIfNew: true });
    if (modified) return reply(200, { code });
  }
  return reply(503, { error: "busy" });
}

async function load({ code }, store) {
  const found = await find(code, store);
  if (!found) return reply(404, { error: "code" });
  return reply(200, { id: found.data.id, save: found.data.save });
}

async function save({ code, save, id, seen }, store) {
  const isRight = isId(id) && looksLikeSave(save) && Array.isArray(seen) && seen.length <= MOST_SEEN && seen.every(isId);
  if (!isRight) return reply(400, { error: "request" });

  for (let attempt = 0; attempt < TRIES; attempt++) {
    const found = await find(code, store);
    if (!found) return reply(404, { error: "code" });
    if (found.data.id === id) return reply(200, { id }); // it already arrived, only our answer got lost
    if (!seen.includes(found.data.id)) {
      return reply(409, { error: "conflict", id: found.data.id, save: found.data.save });
    }
    // The storage only accepts it if nobody saved since we looked. Otherwise look again.
    const { modified } = await store.setJSON(keyOf(code), record(id, save), { onlyIfMatch: found.etag });
    if (modified) return reply(200, { id });
  }
  return reply(503, { error: "busy" });
}

function find(code, store) {
  if (typeof code !== "string" || !CODE.test(code)) return null;
  return store.getWithMetadata(keyOf(code), { type: "json", consistency: "strong" });
}

function record(id, save) {
  return { id, save, savedAt: Date.now() }; // the time only helps to clean up very old saves one day
}

function newCode() {
  return Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
}

// The storage only sees a hash, so its list of names is not a list of working codes.
export function keyOf(code) {
  return createHash("sha256").update(`warisan-laut:${code}`).digest("hex");
}

async function readBody(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return { error: "request" };
  if (Number(request.headers.get("content-length")) > LONGEST_REQUEST * 4) return { error: "too-large" };
  try {
    const text = await request.text();
    if (text.length > LONGEST_REQUEST) return { error: "too-large" };
    const body = JSON.parse(text);
    return isObject(body) ? { body } : { error: "request" };
  } catch {
    return { error: "request" };
  }
}

// Only a rough check. The game repairs every value itself (repairSave), because it can never trust a file.
function looksLikeSave(save) {
  return isObject(save) && save.version === 1
    && ["name", "home", "lost"].includes(save.screen) // never at sea: see js/online/sync.js in the game
    && Number.isInteger(save.day) && save.day >= 1
    && Number.isFinite(save.money) && save.money >= 0
    && Array.isArray(save.graves) && Array.isArray(save.hold)
    && isObject(save.collection) && isObject(save.upgrades)
    && (isObject(save.fisher) || save.graves.length > 0); // an empty game is not worth a code
}

function isId(value) {
  return typeof value === "string" && ID.test(value);
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function reply(status, body) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
