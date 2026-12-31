// A small server for trying the family code at home: the whole site, and the real save rules.
//   node tests/browser/online-server.mjs 4546
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleFamilySave } from "../../netlify/warisan-laut/family-save.mjs";
import { memoryStore } from "../memory-store.mjs";

const SITE = fileURLToPath(new URL("../../", import.meta.url));
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2",
};

// `trouble` lets a test break things: "server" answers 500, and "lost" saves but never tells the phone.
export function startServer(port, host = "127.0.0.1") {
  const state = { store: memoryStore(), requests: [], trouble: null };
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    if (path === "/api/warisan-laut/save") return answerGame(request, response, state);
    const file = normalize(join(SITE, path.endsWith("/") ? `${path}index.html` : path));
    if (!file.startsWith(SITE) || file.includes(`${sep}.git`)) return response.writeHead(404).end();
    try {
      const data = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" }).end(data);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(port, host, () => done({ state, port: server.address().port, close: () => { server.closeAllConnections(); server.close(); } })));
}

async function answerGame(request, response, state) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  state.requests.push({ url: request.url, body: body.toString() });
  if (state.trouble === "server") return response.writeHead(500, { "content-type": "application/json" }).end('{"error":"server"}');
  const answer = await handleFamilySave(new Request("http://x/api", {
    method: request.method, headers: { "content-type": request.headers["content-type"] ?? "" }, body: body.length ? body : undefined,
  }), state.store);
  if (state.trouble === "lost") return response.destroy();
  response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(Number(process.argv[2] ?? 4546), process.env.HOST);
  console.log(`http://localhost:${port}/play/warisan-laut/`);
}
