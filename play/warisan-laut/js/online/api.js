// Talks to our save server (netlify/functions/warisan-laut-save.mjs).
// The code travels inside the request and never in the address, because addresses end up in logs.
import { CONFIG } from "../config.js";

const ADDRESS = "/api/warisan-laut/save";

// If something goes wrong, this throws an Error. Its message is a short code, such as "offline" or "conflict".
export async function askServer(question) {
  const body = JSON.stringify(question);
  let response;
  try {
    response = await fetch(ADDRESS, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      // Lets a save finish while the page closes. Browsers only allow this for small requests.
      keepalive: body.length < CONFIG.online.longestKeepalive,
      signal: AbortSignal.timeout(CONFIG.online.longestWait * 1000),
    });
  } catch {
    throw new Error("offline");
  }
  let answer = null;
  try { answer = await response.json(); } catch { /* the answer was cut off, or did not come from our server */ }
  if (response.ok && answer) return answer;
  const code = response.status === 429 ? "busy" : answer?.error ?? "server";
  throw Object.assign(new Error(code), { answer });
}

// People type a code in many ways: lower case, with spaces, without the dash.
// S, B and Z are never in a code, so they must be a misread 5, 8 and 2.
export function tidyCode(text) {
  const twins = { S: "5", B: "8", Z: "2" };
  return String(text).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/[SBZ]/g, (letter) => twins[letter]);
}

export function showCode(code) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
