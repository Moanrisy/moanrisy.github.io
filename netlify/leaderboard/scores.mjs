// The leaderboard's rules. `store` is passed in, so tests can use a fake one.
import { checkName, tidyName } from "./name-filter.mjs";

const KEY = "top-scores";
const PLACES = 20;
const LONGEST_REQUEST = 500; // characters; a real one is under 100
const TRIES = 6;

// The highest score that the game's own rules allow. Keep these the same as in play/jangan-basi/js/config.js.
const FIRST_DAY_PORTIONS = 5 * 100;
const MOST_PORTIONS_A_DAY = 9 * 300;
const PORTION_STEP = 50;
const LAST_DAY = 200;

export async function handleScores(request, store) {
  if (request.method === "GET") return reply(200, { scores: (await readBoard(store)).scores });
  if (request.method === "POST") return saveScore(request, store);
  return reply(405, { error: "method" });
}

async function saveScore(request, store) {
  const entry = await readEntry(request);
  if (!entry) return reply(400, { error: "request" });

  const nameCheck = checkName(entry.name);
  if (nameCheck !== "ok") return reply(400, { error: `name-${nameCheck}` });
  if (!isPossible(entry)) return reply(400, { error: "score" });
  const score = { name: tidyName(entry.name), day: entry.day, portions: entry.portions };

  // Two players can save at the same moment. The storage only accepts our list if nobody
  // changed it since we read it. If somebody did, we read again and retry.
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const board = await readBoard(store);
    const { scores, rank } = addScore(board.scores, score);
    const condition = board.version ? { onlyIfMatch: board.version } : { onlyIfNew: true };
    const { modified } = await store.setJSON(KEY, scores, condition);
    if (modified) return reply(200, { scores, rank });
  }
  return reply(503, { error: "busy" });
}

async function readEntry(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  try {
    const text = await request.text();
    if (text.length > LONGEST_REQUEST) return null;
    const entry = JSON.parse(text);
    return entry && typeof entry === "object" && !Array.isArray(entry) ? entry : null;
  } catch {
    return null;
  }
}

async function readBoard(store) {
  const found = await store.getWithMetadata(KEY, { type: "json", consistency: "strong" });
  if (!found) return { scores: [], version: null };
  // Check the names again, so a word added to the filter later also hides old names.
  return { scores: found.data.filter(({ name }) => checkName(name) === "ok"), version: found.etag };
}

// This stops silly numbers. It cannot stop a clever cheater, because the game runs on their own phone.
function isPossible({ day, portions }) {
  return Number.isInteger(day) && day >= 1 && day <= LAST_DAY
    && Number.isInteger(portions) && portions > 0 && portions % PORTION_STEP === 0
    && portions <= FIRST_DAY_PORTIONS + (day - 1) * MOST_PORTIONS_A_DAY;
}

// Each name has one place, with its best score. Otherwise one good player could fill the whole list.
export function addScore(scores, score) {
  const sameName = (other) => nameKey(other) === nameKey(score);
  const old = scores.find(sameName);
  const best = old && !isBetter(score, old) ? old : score;
  const sorted = [...scores.filter((other) => !sameName(other)), best]
    .sort((a, b) => b.portions - a.portions || b.day - a.day)
    .slice(0, PLACES);
  const place = sorted.indexOf(best);
  return { scores: sorted, rank: place === -1 ? null : place + 1 };
}

const nameKey = ({ name }) => name.toLowerCase().replace(/ /g, "");
const isBetter = (a, b) => a.portions > b.portions || (a.portions === b.portions && a.day > b.day);

function reply(status, body) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
