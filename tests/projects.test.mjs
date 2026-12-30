import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const projects = JSON.parse(readFileSync(join(root, "projects.json"), "utf8"));
const both = (v, what) => { for (const l of ["en", "id"]) assert.ok(v?.[l]?.trim(), `${what} needs "${l}"`); };

test("ids are unique and usable in a link", () => {
  assert.equal(new Set(projects.map((p) => p.id)).size, projects.length);
  for (const p of projects) assert.match(p.id, /^[a-z0-9-]+$/);
});
for (const p of projects) test(`${p.id} is complete`, () => {
  assert.ok(["games", "apps"].includes(p.section));
  assert.ok(p.title);
  assert.match(p.color, /^#[0-9a-f]{6}$/i);
  both(p.pitch, "pitch");
  p.facts.forEach((f) => both(f, "fact"));
  if (p.credit) { both(p.credit.text, "credit"); assert.match(p.credit.url, /^https:/); }
  assert.ok(existsSync(join(root, p.cover)), p.cover);
  assert.ok(p.play || p.links.length, "needs something to open");
  if (p.play?.startsWith("/")) assert.ok(existsSync(join(root, p.play, "index.html")));
  for (const l of p.links) { both(l.label, "link"); assert.match(l.url, /^https:/); }
});
test("hosted games do not publish their source maps", () => {
  for (const f of readdirSync(join(root, "play"), { recursive: true }).map(String)) {
    assert.ok(!f.endsWith(".map"), f);
    if (f.endsWith(".js")) assert.ok(!readFileSync(join(root, "play", f), "utf8").includes("sourceMappingURL"), f);
  }
});
