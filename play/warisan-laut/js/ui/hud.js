// The buttons and numbers on top of the world. main.js calls updateHud on every frame.
import { CONFIG } from "../config.js";
import { seasonOf, timeOfDay } from "../rules/calendar.js";
import { isBoxFull, usableBait } from "../rules/fishing.js";
import { upgradeValue } from "../rules/home.js";
import { activeDanger } from "../rules/dangers.js";
import { isInShipLane } from "../rules/night-dangers.js";
import { secondsToStorm } from "../rules/storm.js";
import { currentSpot, gasStatus, gasToGetHome, isInHarbour } from "../rules/voyage.js";
import { harbourLayout } from "../scenes/harbour.js";
import { SCREEN } from "../stage.js";
import { pictureUrl } from "../art/load-art.js";
import { el, icon, rupiah, setText } from "./dom.js";

const root = document.getElementById("hud");
const SEASON_NAMES = { kemarau: "Musim Kemarau", hujan: "Musim Hujan" };
let parts = {};

// When new buttons appear under a finger, a fast second tap would press them by accident.
// So after a big change, all buttons rest for a moment.
let readyAt = 0;
export function restHud() {
  readyAt = performance.now() + 450;
}
for (const name of ["click", "pointerdown"]) {
  root.addEventListener(name, (event) => { if (performance.now() < readyAt) event.stopPropagation(); }, true);
}

export function showNoHud() {
  root.replaceChildren();
  parts = {};
}

function setPicture(image, name) {
  if (image.dataset.name === name) return;
  image.dataset.name = name;
  image.src = pictureUrl(name);
}

function roundButton(className, picture, text, onclick) {
  return el("button", { class: `round ${className}`, onclick }, icon(picture), el("span", {}, text));
}

function soundButton(save, actions) {
  const button = el("button", { class: "sound", "aria-label": "Suara", onclick: () => {
    actions.toggleSound();
    setPicture(button.firstChild, save.isMuted ? "icon-sound-off" : "icon-sound-on");
  } }, icon(save.isMuted ? "icon-sound-off" : "icon-sound-on"));
  return button;
}

// ---------- Home ----------

export function showHomeHud(save, actions) {
  const { boat } = harbourLayout(SCREEN);
  const start = save.isEvening
    ? el("button", { class: "start night", onclick: actions.sleep }, icon("icon-sleep"), "TIDUR")
    : el("button", { class: "start", onclick: actions.start }, icon("icon-anchor"), "MULAI");
  // The button sits on top of the boat.
  start.style.left = `calc(var(--u) * ${boat.x})`;
  start.style.top = `calc(var(--u) * ${boat.y - 58})`;

  const fish = roundButton("", "icon-box", "Ikan", actions.box);
  if (save.hold.length > 0) fish.append(el("b", { class: "dot" }, String(save.hold.length)));

  root.replaceChildren(
    el("div", { class: "topbar" },
      el("div", { class: "who" }, el("strong", {}, save.fisher.name),
        el("small", {}, `Hari ${save.day} · ${SEASON_NAMES[seasonOf(save.day, CONFIG)]}`)),
      icon(`icon-${save.weather}`),
      el("div", { class: "purse" }, icon("icon-coin"), rupiah(save.money)),
      soundButton(save, actions),
    ),
    start,
    el("nav", { class: "home-menu" },
      el("p", { class: "supplies" },
        icon("icon-gas"), el("span", {}, `${Math.floor(save.gas / CONFIG.gas.unitsPerLiter)} L`),
        ...Object.keys(save.bait).flatMap((id) => [icon(`icon-bait-${id}`), el("span", {}, String(save.bait[id]))]),
      ),
      fish,
      roundButton("", "icon-shop", "Toko", actions.shop),
      roundButton("", "icon-book", "Koleksi", actions.collection),
      roundButton("", "icon-trophy", "Prestasi", actions.achievements),
      roundButton("", "icon-grave", "Makam", actions.cemetery),
      el("button", { class: "round family-button", onclick: actions.family }, icon("icon-home"), "Kode Keluarga"),
    ),
  );
}

// ---------- At sea ----------

export function showSeaHud(save, actions) {
  parts = {
    time: icon("icon-pagi"),
    area: el("strong", {}),
    gasFill: el("i", { class: "fill" }),
    gasMark: el("i", { class: "mark" }),
    gasBar: el("div", { class: "gas", role: "img", "aria-label": "Bensin" }),
    box: el("span", {}),
    arrow: icon("icon-compass-arrow"),
    homeText: el("span", {}, "Pulang"),
    baitIcon: icon("icon-bait-basic"),
    baitCount: el("span", {}),
    main: el("span", {}),
  };
  parts.gasBar.append(parts.gasFill, parts.gasMark);
  parts.home = el("button", { class: "round go-home", onclick: actions.goHome }, parts.arrow, parts.homeText);
  parts.lift = roundButton("lift", "icon-anchor", "Berlayar", actions.liftAnchor);
  parts.bait = el("button", { class: "round bait", "aria-label": "Ganti umpan", onclick: actions.nextBait }, parts.baitIcon, parts.baitCount);
  parts.down = roundButton("reel down", "icon-compass-arrow", "Turun", null);
  parts.up = roundButton("reel", "icon-compass-arrow", "Naik", null);
  actions.connectReel(parts.down, parts.up);
  parts.bail = el("button", { class: "bail red" }, "TIMBA");
  actions.connectBail(parts.bail);
  // pointerdown and not click: a bite needs a fast answer, and holding must start at once.
  parts.action = el("button", { class: "action" }, parts.main);
  actions.connectAction(parts.action);

  root.replaceChildren(
    el("div", { class: "topbar sea" },
      parts.time, icon(`icon-${save.weather}`), parts.area,
      icon("icon-gas"), parts.gasBar,
      el("button", { class: "count", "aria-label": "Kotak ikan", onclick: actions.box }, icon("icon-box"), parts.box),
      soundButton(save, actions),
    ),
    el("div", { class: "sea-buttons" }, parts.home, parts.lift, parts.bait, parts.down, parts.up, parts.action, parts.bail),
  );
}

export function updateSeaHud(save, session, view) {
  const { trip } = save;
  if (!parts.main || !trip) return;
  const tank = upgradeValue(save, "tank", CONFIG);
  const needed = gasToGetHome(trip, CONFIG);
  setPicture(parts.time, `icon-${timeOfDay(trip.seconds, CONFIG)}`);
  const danger = activeDanger(save);
  const isStorm = danger === "storm";
  setText(parts.area, dangerText(save, danger) ?? view.areaName);
  setClass(parts.area, danger ? "alarm" : "");
  setText(parts.box, `${save.hold.length}/${upgradeValue(save, "box", CONFIG)}`);
  parts.gasFill.style.width = `${Math.min(100, (save.gas / tank) * 100).toFixed(1)}%`;
  parts.gasMark.style.left = `${Math.min(100, (needed / tank) * 100).toFixed(1)}%`;
  parts.gasMark.hidden = needed === 0;
  setClass(parts.gasBar, `gas ${gasStatus(save, CONFIG)}`);

  const isHome = isInHarbour(trip, CONFIG);
  parts.home.hidden = trip.isAnchored;
  const isLineOut = session.phase === "waiting" || session.phase === "bite";
  // In danger you must be able to leave at once, even with a fish on the line.
  parts.lift.hidden = !trip.isAnchored || (isLineOut && !danger);
  parts.lift.disabled = session.phase === "reeling" && !danger;
  setClass(parts.lift, `round lift ${danger ? "red pulse" : ""}`);
  parts.bail.hidden = danger !== "leak";
  parts.action.hidden = danger === "leak"; // no fishing now, the boat must go home
  setClass(parts.bail, `bail red ${trip.leak?.water > 0.5 ? "pulse" : ""}`);
  parts.bait.hidden = !trip.isAnchored || isLineOut;
  parts.down.hidden = parts.up.hidden = !isLineOut || Boolean(danger);
  parts.bait.disabled = session.phase !== "ready";
  setText(parts.homeText, isStorm ? "Rumah" : isHome ? "Sandar" : view.isGoingHome ? "Berhenti" : "Pulang");
  const mustGoHome = !isStorm && gasStatus(save, CONFIG) !== "ok" && !view.isGoingHome;
  setClass(parts.home, `round go-home ${isHome ? "green" : ""} ${view.isGoingHome || isStorm ? "on" : ""} ${mustGoHome ? "red pulse" : ""}`);
  const toHome = Math.atan2(CONFIG.harbour.y - trip.y, CONFIG.harbour.x - trip.x);
  parts.arrow.style.transform = `rotate(${Math.round((toHome * 180) / Math.PI + 90)}deg)`;

  const bait = usableBait(save);
  setPicture(parts.baitIcon, `icon-bait-${bait ?? "basic"}`);
  setText(parts.baitCount, bait ? save.bait[bait] : 0);

  const isOnSpot = Boolean(currentSpot(save, CONFIG));
  const [text, look] = mainButton(save, session, trip, isOnSpot, bait);
  setText(parts.main, text);
  setClass(parts.action, `action ${look}`);
}

// The countdown stands where the name of the area normally is.
function dangerText(save, danger) {
  const { trip } = save;
  const left = (seconds) => `${Math.max(0, Math.ceil(seconds - trip.danger.age))} dtk`;
  if (danger === "storm") return `Badai ${Math.ceil(secondsToStorm(save, CONFIG))} dtk`;
  if (danger === "leak") return `Air ${Math.round(trip.leak.water * 100)}%`;
  if (danger === "whirl") return "Pusaran!";
  if (danger === "squid") return `Cumi ${left(CONFIG.dangers.squid.attackSeconds)}`;
  if (danger === "ship") return isInShipLane(save, CONFIG) ? `Kapal ${left(CONFIG.dangers.ship.warnSeconds)}` : "Kapal lewat";
  return null;
}

function mainButton(save, session, trip, isOnSpot, bait) {
  if (!trip.isAnchored) return ["JANGKAR", isOnSpot ? "green pulse" : ""];
  if (session.phase === "charging") return ["LEPAS!", "green"];
  if (session.phase === "waiting") return ["SENTAK!", "quiet"];
  if (session.phase === "bite") return ["SENTAK!", "red pulse"];
  if (session.phase === "reeling") return ["TAHAN", "green"];
  if (isBoxFull(save, CONFIG)) return ["Penuh", "quiet"];
  return bait ? ["LEMPAR", "green"] : ["Umpan habis", "quiet"];
}

function setClass(node, value) {
  if (node.className !== value) node.className = value;
}
