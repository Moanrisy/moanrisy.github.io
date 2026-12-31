// Talks to our score server (netlify/functions/jangan-basi-scores.mjs).
// The server checks the names. A check here could be skipped by anyone who knows how a browser works.
const ADDRESS = "/api/jangan-basi/scores";
export const PLACES = 20;
const LONGEST_WAIT = 8000; // milliseconds

export async function fetchScores() {
  const { scores } = await ask({ method: "GET" });
  return scores;
}

// Gives back { scores, rank }.
export function sendScore(score) {
  return ask({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(score) });
}

// If something goes wrong, this throws an Error. Its message is a short code, such as "name-blocked".
async function ask(options) {
  let response, answer;
  try {
    response = await fetch(ADDRESS, { ...options, signal: AbortSignal.timeout(LONGEST_WAIT) });
    answer = await response.json();
  } catch {
    throw new Error("offline");
  }
  if (!response.ok) throw new Error(answer.error ?? "server");
  return answer;
}

// Is this score good enough for the list? If we could not read the list, let the player try.
export function earnsPlace(scores, { day, portions }) {
  if (portions <= 0) return false;
  if (!scores || scores.length < PLACES) return true;
  const last = scores.at(-1);
  return portions > last.portions || (portions === last.portions && day > last.day);
}
