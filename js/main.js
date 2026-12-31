import { move, parseHash, swipeDir } from "./nav.js";
import { blip, sound } from "./sound.js";

const GITHUB = "https://github.com/Moanrisy";
const SECTIONS = ["games", "apps", "about"];
const ABOUT_COLOR = "#ff8cc3";
const TEXT = {
  en: {
    games: "Games", apps: "Apps", about: "About", play: "Play", back: "Back", loading: "Loading", soon: "Next one soon",
    soundOn: "Sound on", soundOff: "Sound off", otherLang: "Bahasa Indonesia", shelf: "Choose a project",
    hello: "Hi, I'm Moanrisy",
    aboutText: ["I make small games and tools, a lot of them together with Claude. Everything here is free to play or try.",
      "Why 1002045? In 2045, Indonesia turns 100."],
    github: "My GitHub", hintChoose: "choose", hintOpen: "open", hintSection: "section", hintBack: "back from a game",
    failed: "The project list didn't load.", failedHelp: "Reload the page, or find everything on my GitHub.",
  },
  id: {
    games: "Game", apps: "Aplikasi", about: "Tentang", play: "Main", back: "Kembali", loading: "Memuat", soon: "Segera menyusul",
    soundOn: "Suara nyala", soundOff: "Suara mati", otherLang: "English", shelf: "Pilih karya",
    hello: "Hai, aku Moanrisy",
    aboutText: ["Aku membuat game dan alat kecil, banyak di antaranya bareng Claude. Semua di sini gratis untuk dimainkan atau dicoba.",
      "Kenapa 1002045? Karena tahun 2045 Indonesia genap 100 tahun."],
    github: "GitHub-ku", hintChoose: "pilih", hintOpen: "buka", hintSection: "bagian", hintBack: "keluar dari game",
    failed: "Daftar karya gagal dimuat.", failedHelp: "Muat ulang halaman ini, atau lihat semuanya di GitHub-ku.",
  },
};

const $ = (id) => document.getElementById(id);
const bar = $("bar"), tabs = $("tabs"), stage = $("stage"), shelf = $("shelf"), hints = $("hints"), player = $("player");

// Storage can be blocked. Then choices simply aren't remembered.
const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* not remembered */ } };

let projects = [];
let failed = false;
// Indonesian first. English only for visitors who chose it with the EN button.
let lang = recall("lang") === "en" ? "en" : "id";
let now = { section: "games", id: null, playing: false };
const lastIn = {};
sound.on = recall("sound") === "on";

const t = (key) => TEXT[lang][key];
const inSection = (section) => projects.filter((p) => p.section === section);
const current = () => projects.find((p) => p.id === now.id);

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

/* ---------- drawing ---------- */

function drawBar() {
  document.documentElement.lang = lang;
  tabs.replaceChildren(...SECTIONS.map((s) => {
    const b = el("button", { type: "button", textContent: t(s), onclick: () => goSection(s) });
    if (s === now.section) b.setAttribute("aria-current", "page");
    return b;
  }));
  const langButton = $("lang"), soundButton = $("sound");
  langButton.textContent = lang === "en" ? "ID" : "EN";
  langButton.title = t("otherLang");
  langButton.setAttribute("aria-label", t("otherLang"));
  soundButton.textContent = sound.on ? "♪" : "♪̸";
  soundButton.className = sound.on ? "on" : "";
  soundButton.title = sound.on ? t("soundOn") : t("soundOff");
  soundButton.setAttribute("aria-label", soundButton.title);
  const hint = (keys, label) => el("span", {}, ...keys.map((k) => el("kbd", { textContent: k })), ` ${label}`);
  hints.replaceChildren(hint(["←", "→"], t("hintChoose")), hint(["Enter"], t("hintOpen")), hint(["Q", "E"], t("hintSection")), hint(["Esc"], t("hintBack")));
}

function drawStage() {
  if (failed) return drawFailed();
  const p = current();
  document.documentElement.style.setProperty("--c", p?.color ?? ABOUT_COLOR);
  document.querySelector("meta[name=theme-color]").content = p?.color ?? ABOUT_COLOR;
  if (!p) return drawAbout();
  const actions = el("div", { className: "actions" });
  if (p.play) actions.append(el("button", { type: "button", className: "go", textContent: `▶ ${t("play")}`, onclick: openGame }));
  p.links.forEach((l, i) => actions.append(el("a", { href: l.url, className: !p.play && i === 0 ? "go" : "", textContent: l.label[lang] })));
  const words = el("div", { className: "words" },
    el("h1", { textContent: p.title }),
    el("p", { className: "pitch", textContent: p.pitch[lang] }),
    el("ul", { className: "facts" }, ...p.facts.map((f) => el("li", { textContent: f[lang] }))),
    actions);
  if (p.credit) words.append(el("p", { className: "credit" }, el("a", { href: p.credit.url, textContent: p.credit.text[lang] })));
  stage.replaceChildren(words, el("div", { className: "screen" }, el("img", { src: p.cover, alt: "", width: 960, height: 720 })));
}

function drawAbout() {
  stage.replaceChildren(
    el("div", { className: "words" },
      el("h1", { textContent: t("hello") }),
      ...t("aboutText").map((text) => el("p", { className: "pitch", textContent: text })),
      el("div", { className: "actions" }, el("a", { href: GITHUB, className: "go", textContent: t("github") }))),
    el("div", { className: "screen hundred", ariaHidden: "true" }, el("span", { textContent: "100" }), el("span", { textContent: "2045" })));
}

function drawFailed() {
  stage.replaceChildren(el("div", { className: "words" },
    el("h1", { textContent: t("failed") }),
    el("p", { className: "pitch", textContent: t("failedHelp") }),
    el("div", { className: "actions" }, el("a", { className: "go", href: GITHUB, textContent: t("github") }))));
}

function drawShelf() {
  const list = inSection(now.section);
  shelf.hidden = !list.length;
  shelf.setAttribute("role", "group");
  shelf.setAttribute("aria-label", t("shelf"));
  shelf.replaceChildren(...list.map((p) => {
    const tile = el("button", { type: "button", className: "tile", onclick: () => (p.id === now.id ? launch() : select(p)) },
      el("img", { src: p.cover, alt: "", width: 960, height: 720 }), el("span", { textContent: p.title }));
    tile.dataset.id = p.id;
    tile.style.setProperty("--tile", p.color);
    return tile;
  }));
  if (list.length && now.section === "games") shelf.append(el("div", { className: "tile soon", textContent: t("soon") }));
  markTile();
}

function markTile() {
  for (const tile of shelf.querySelectorAll("button")) {
    const chosen = tile.dataset.id === now.id;
    tile.tabIndex = chosen ? 0 : -1;
    if (chosen) tile.setAttribute("aria-current", "true"); else tile.removeAttribute("aria-current");
    if (chosen) {
      const left = tile.offsetLeft - (shelf.clientWidth - tile.offsetWidth) / 2;
      shelf.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
}

/* ---------- moving around ---------- */

const hashOf = (s) => `#${s.section}${s.id ? `/${s.id}` : ""}${s.playing ? "/play" : ""}`;

function apply(next) {
  const was = now;
  now = next;
  if (now.id) lastIn[now.section] = now.id;
  if (was.section !== now.section) { drawBar(); drawShelf(); drawStage(); }
  else if (was.id !== now.id) { markTile(); drawStage(); }
  if (now.playing && !was.playing) showPlayer();
  if (!now.playing && was.playing) hidePlayer();
}

function select(p) {
  blip("move");
  apply({ section: p.section, id: p.id, playing: false });
  history.replaceState(null, "", hashOf(now));
}

function goSection(section) {
  if (section === now.section) return;
  blip("section");
  const hadTabFocus = tabs.contains(document.activeElement);
  apply({ section, id: lastIn[section] ?? inSection(section)[0]?.id ?? null, playing: false });
  history.replaceState(null, "", hashOf(now));
  if (hadTabFocus) tabs.children[SECTIONS.indexOf(section)].focus();
  else (shelf.querySelector("[aria-current]") ?? stage.querySelector(".go"))?.focus({ preventScroll: true });
}

const launch = () => stage.querySelector(".go")?.click();

const zones = () => [[...bar.querySelectorAll("button")], [...stage.querySelectorAll(".actions > *")], [...shelf.querySelectorAll("button")]];

function go(dir) {
  const items = zones();
  const chosen = Math.max(0, items[2].findIndex((x) => x.dataset.id === now.id));
  let zone = items.findIndex((list) => list.includes(document.activeElement));
  // Nothing focused yet: act as if the chosen tile were.
  if (zone < 0) zone = items[2].length ? 2 : 1;
  const index = zone === 2 ? chosen : Math.max(0, items[zone].indexOf(document.activeElement));
  const to = move({ zone, index }, dir, items.map((l) => l.length), [SECTIONS.indexOf(now.section), 0, chosen]);
  const target = items[to.zone][to.index];
  if (to.zone === 2 && target.dataset.id !== now.id) select(projects.find((p) => p.id === target.dataset.id));
  else if (to.zone !== zone || to.index !== index) blip("move");
  target?.focus({ preventScroll: to.zone === 2 });
}

function shiftSection(step) {
  const s = SECTIONS[SECTIONS.indexOf(now.section) + step];
  if (s) goSection(s);
}

/* ---------- playing ---------- */

let wasFull = false, closing = false;

function openGame() {
  blip("open");
  history.pushState({ opened: true }, "", hashOf({ ...now, playing: true }));
  apply({ ...now, playing: true });
}

function closeGame() {
  if (!now.playing || closing) return;
  closing = true;
  blip("back");
  if (history.state?.opened) return history.back(); // popstate does the rest
  const next = { ...now, playing: false };
  history.replaceState(null, "", hashOf(next));
  apply(next);
}

function showPlayer() {
  const p = current();
  const frame = el("iframe", { src: p.play, title: p.title, allow: "fullscreen; gamepad; autoplay" });
  frame.addEventListener("load", () => {
    frame.focus();
    // Only games on this site let us hear Esc from inside them.
    try { frame.contentWindow.addEventListener("keydown", (e) => { if (e.key === "Escape") closeGame(); }); } catch { /* another site */ }
  });
  player.replaceChildren(
    el("div", { className: "player-bar" }, el("button", { type: "button", textContent: `← ${t("back")}`, onclick: closeGame }), el("strong", { textContent: p.title })),
    el("div", { className: "player-screen" }, el("p", { textContent: `${t("loading")}…` }), frame));
  player.hidden = false;
  $("console").inert = true;
  wasFull = closing = false;
  player.requestFullscreen?.({ navigationUI: "hide" }).catch(() => { /* refused: it still fills the window */ });
}

function hidePlayer() {
  closing = false;
  player.hidden = true;
  player.replaceChildren();
  $("console").inert = false;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  (shelf.querySelector("[aria-current]") ?? stage.querySelector(".go"))?.focus({ preventScroll: true });
}

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) wasFull = true;
  else if (wasFull) { wasFull = false; closeGame(); } // Esc leaves full screen, and the game with it
});

/* ---------- input ---------- */

const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (now.playing) { if (e.key === "Escape") closeGame(); return; }
  if (KEYS[e.key]) { e.preventDefault(); go(KEYS[e.key]); }
  else if (e.key === "q" || e.key === "Q") shiftSection(-1);
  else if (e.key === "e" || e.key === "E") shiftSection(1);
  else if (e.key === "Enter" && !e.repeat && document.activeElement === document.body) launch();
});

let touch = null;
stage.addEventListener("touchstart", (e) => { touch = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
stage.addEventListener("touchend", (e) => {
  if (!touch) return;
  const end = e.changedTouches[0], dir = swipeDir(end.clientX - touch.clientX, end.clientY - touch.clientY);
  touch = null;
  const list = inSection(now.section);
  const next = dir && list[list.findIndex((p) => p.id === now.id) + (dir === "right" ? 1 : -1)];
  if (next) select(next);
});

// Gamepad: act on press, and repeat directions while held.
const held = new Map();
let polling = false;
function pollPads(time) {
  const pads = [...navigator.getGamepads()].filter(Boolean);
  if (!pads.length) { polling = false; held.clear(); return; }
  const down = (...buttons) => pads.some((p) => buttons.some((b) => p.buttons[b]?.pressed));
  const axis = (i, sign) => pads.some((p) => (p.axes[i] ?? 0) * sign > 0.6);
  const press = (name, isDown, action, repeats) => {
    if (!isDown) return held.delete(name);
    const due = held.get(name);
    if (due !== undefined && (!repeats || time < due)) return;
    held.set(name, time + (due === undefined ? 400 : 140));
    action();
  };
  const menu = (action) => () => { if (!now.playing) action(); };
  press("left", down(14) || axis(0, -1), menu(() => go("left")), true);
  press("right", down(15) || axis(0, 1), menu(() => go("right")), true);
  press("up", down(12) || axis(1, -1), menu(() => go("up")), true);
  press("down", down(13) || axis(1, 1), menu(() => go("down")), true);
  press("lb", down(4), menu(() => shiftSection(-1)));
  press("rb", down(5), menu(() => shiftSection(1)));
  press("a", down(0), menu(() => (document.activeElement === document.body ? launch() : document.activeElement.click())));
  press("select", down(8), closeGame);
  requestAnimationFrame(pollPads);
}
const startPads = () => { if (!polling) { polling = true; requestAnimationFrame(pollPads); } };
addEventListener("gamepadconnected", startPads);

$("lang").addEventListener("click", () => {
  lang = lang === "en" ? "id" : "en";
  remember("lang", lang);
  drawBar(); drawShelf(); drawStage();
});
$("sound").addEventListener("click", () => {
  sound.on = !sound.on;
  remember("sound", sound.on ? "on" : "off");
  drawBar();
  blip("open");
});

/* ---------- start ---------- */

const follow = () => apply(parseHash(location.hash, projects));

try {
  const res = await fetch("projects.json");
  if (!res.ok) throw new Error(res.status);
  projects = await res.json();
  now = { section: null, id: null, playing: false };
  follow();
  addEventListener("popstate", follow);
} catch (err) {
  console.error(err);
  failed = true;
  drawBar(); drawShelf(); drawStage();
}
