// Netlify runs this file on its servers when the game asks for /api/jangan-basi/scores.
import { getStore } from "../leaderboard/blobs.mjs";
import { handleScores } from "../leaderboard/scores.mjs";

export default async (request) => {
  try {
    return await handleScores(request, getStore({ name: "jangan-basi", consistency: "strong" }));
  } catch (error) {
    console.error(error); // visible in Netlify under Logs, not to players
    return Response.json({ error: "server" }, { status: 500 });
  }
};

export const config = {
  path: "/api/jangan-basi/scores",
  // At most 60 requests a minute from one address. Many phones can share one address, so this is not very low.
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
