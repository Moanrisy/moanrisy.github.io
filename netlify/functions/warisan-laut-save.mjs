// Netlify runs this file on its servers when the game asks for /api/warisan-laut/save.
import { getStore } from "../leaderboard/blobs.mjs";
import { handleFamilySave } from "../warisan-laut/family-save.mjs";

export default async (request) => {
  try {
    return await handleFamilySave(request, getStore({ name: "warisan-laut", consistency: "strong" }));
  } catch (error) {
    // Visible in Netlify under Logs. Only the message: a family code must never end up in a log.
    console.error("warisan-laut-save:", error?.message);
    return Response.json({ error: "server" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
};

export const config = {
  path: "/api/warisan-laut/save",
  // At most 30 requests a minute from one address: enough for a family on one Wi-Fi,
  // and far too few to guess one of the 378 billion codes.
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
