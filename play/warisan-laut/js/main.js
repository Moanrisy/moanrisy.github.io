// Start reading here. This file connects the parts:
//   a finger or a button -> a rule changes `save` -> react() plays sounds and shows messages
//   every frame          -> the rules move the boat or the fish -> a scene draws what is in `save`
//
// save.screen says where we are: "name" -> "home" -> "sea" -> "home" ... or "lost" -> "name"
import kaplay from "../lib/kaplay.js";
import { loadArt } from "./art/load-art.js";
import { CONFIG as config } from "./config.js";
import { FISH_BY_ID } from "./data/fish.js";
import { holdToBail, holdToReel, input, letGo, listenForKeys, listenForPresses } from "./input.js";
import { unlockAchievements } from "./rules/achievements.js";
import { timeOfDay } from "./rules/calendar.js";
import { activeDanger, newDanger, tickDanger } from "./rules/dangers.js";
import * as fishing from "./rules/fishing.js";
import * as home from "./rules/home.js";
import { repairBoat, tickLeak } from "./rules/leak.js";
import { KEY, readSave, writeSave } from "./rules/save.js";
import { areaAt } from "./rules/sea.js";
import { escapeStorm, isStormy, tickStorm } from "./rules/storm.js";
import * as voyage from "./rules/voyage.js";
import { drawFishing, drawLostAtSea, fishingZoom } from "./scenes/fishing.js";
import { drawHarbour } from "./scenes/harbour.js";
import { cameraFor, drawSail } from "./scenes/sail.js";
import { playSound, setEngine, setMusic, setMuted, setRain, setReel } from "./sound.js";
import { SCREEN, fitStage, hasNewShape, startScale } from "./stage.js";
import { connectOnline } from "./online/connect.js";
import { openAchievements, openBox, openCemetery, openCollection } from "./ui/books.js";
import { el, rupiah } from "./ui/dom.js";
import { restHud, showHomeHud, showNoHud, showSeaHud, updateSeaHud } from "./ui/hud.js";
import { openNameForm } from "./ui/name-form.js";
import { closePanel, closeWithKey, isPanelOpen, openPanel } from "./ui/panel.js";
import { openShop } from "./ui/shop.js";
import { openCatchCard, openLesson, openLostStory } from "./ui/story.js";
import { clearToasts, toast } from "./ui/toast.js";

// ---------- State ----------

let storage = null;
try { storage = window.localStorage; } catch { /* blocked: save.js handles null */ }

// Exported so that automatic browser tests can look at the game.
export const game = {
  save: readSave(storage, config), // everything that must be remembered
  session: fishing.newSession(), // the fishing that is happening right now
  view: newView(), // only for showing things
};
const { save, view } = game;

function newView() {
  return { camera: { x: 0, y: 0 }, zoom: 1, isMoving: false, isGoingHome: false, sailTarget: null, areaName: "", secondsToSave: 0 };
}

let isPlayedElsewhere = false;

function keep() {
  if (isPlayedElsewhere) return;
  writeSave(storage, save);
  online.saved(); // does nothing without a family code
}

const online = connectOnline({ save, storage, isStopped: () => isPlayedElsewhere, canInterrupt, showScreen });

// May the online save change the screen now? `isSafe`: this phone has nothing new that could be lost.
function canInterrupt(isSafe) {
  if (document.querySelector(".panel.family")) return true;
  if (save.screen === "lost") return isSafe;
  if (save.screen === "name") return !document.querySelector("input")?.value && document.activeElement?.tagName !== "INPUT";
  return !isPanelOpen() && !(save.screen === "sea" && (isBusyFishing() || activeDanger(save) || input.isHolding));
}

// Phones can close a page without warning, so save when it is hidden.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  keep();
  if (activeDanger(save) && !isPanelOpen()) openLesson(save, activeDanger(save), keep); // a pause, for when you come back
});
window.addEventListener("pagehide", keep);

// This event only comes when ANOTHER tab saves. Two tabs would write over each other, so this one stops.
window.addEventListener("storage", (event) => {
  if (event.key !== KEY || isPlayedElsewhere) return;
  isPlayedElsewhere = true;
  openPanel({ title: "Terbuka di tab lain", canClose: false },
    el("p", {}, "Game ini sedang dimainkan di tab lain."),
    el("button", { class: "big green", onclick: () => window.location.reload() }, "Main di sini"));
});

// ---------- Screen ----------

fitStage();
const k = kaplay({
  canvas: document.getElementById("world"),
  width: SCREEN.width,
  height: SCREEN.height,
  scale: startScale,
  texFilter: "nearest", // keeps pixel art crisp
  background: "#2b8ec4",
  pixelDensity: Math.min(window.devicePixelRatio || 1, 2), // 2 looks sharp, and 3 is twice the work
  global: false,
  debug: false,
});
document.getElementById("world").tabIndex = -1; // or the Tab key gets stuck on the canvas
fitStage(); // KAPLAY sets its own size on the canvas, so set ours again
loadArt(k);

// Load again to fit a new shape. Everything is saved, but only do it when it interrupts nothing.
window.addEventListener("resize", () => {
  const isTyping = document.querySelector("input")?.value || document.activeElement?.tagName === "INPUT";
  const isQuiet = (save.screen === "name" && !isTyping) || (save.screen === "home" && !isPanelOpen());
  if (!isQuiet || !hasNewShape()) return;
  keep();
  window.location.reload();
});

// ---------- Moving between screens ----------

function showScreen() {
  letGo();
  restHud();
  closePanelQuietly();
  clearToasts();
  Object.assign(view, { isMoving: false, isGoingHome: false, sailTarget: null, areaName: "" });
  if (save.screen === "home") {
    showHomeHud(save, homeActions);
  } else if (save.screen === "sea") {
    game.session = fishing.newSession();
    view.camera = cameraFor(save.trip, config, SCREEN);
    showSeaHud(save, seaActions);
    // Coming back in the middle of a danger: the lesson is also a pause, so nobody is surprised.
    if (activeDanger(save)) openLesson(save, activeDanger(save), keep);
    else showLessonOnce(save.trip.isAnchored ? "fish" : "steer");
  } else {
    showNoHud();
    if (save.screen === "name") openNameForm(save, nameChosen, () => online.openJoin(showScreen));
    if (save.screen === "lost") openLostStory(save, continueFamily);
  }
  keep();
}

// Changing the screen must not run the "after closing" step of an old panel.
function closePanelQuietly() {
  if (!isPanelOpen()) return;
  openPanel({});
  closePanel();
}

function showLessonOnce(id) {
  if (!save.hasSeenHelp[id]) openLesson(save, id, keep);
}

function nameChosen(text) {
  if (!home.nameFisher(save, text, config)) return;
  playSound("day-start");
  showScreen();
  toast(`Selamat pagi, ${save.fisher.name}!`, { picture: "icon-person" });
  if (!writeSave(storage, save)) toast("Browser ini tidak bisa menyimpan permainanmu.", { kind: "bad", seconds: 6 });
}

function continueFamily() {
  playSound("button");
  home.startNextGeneration(save, config, Math.random);
  showScreen();
}

// ---------- Home buttons ----------

const refreshHome = () => showHomeHud(save, homeActions);

const openMenu = (open) => () => {
  playSound("button");
  clearToasts();
  open();
};

// To try a danger without waiting for bad luck, add one of these to the address:
// #badai #pusaran #kapal #cumi #bocor #tua
function tryDanger() {
  const { trip } = save;
  const wish = window.location.hash;
  if (!["#badai", "#pusaran", "#kapal", "#cumi", "#bocor"].includes(wish)) return;
  Object.assign(trip, { storm: null, danger: null });
  save.fisher.days = Math.max(save.fisher.days, config.dangers.calmDays + 1);
  if (wish === "#badai") trip.storm = { startsAt: 5, y: null, isNear: false };
  if (wish === "#bocor") Object.assign(trip, { x: 330, y: 1300, bumps: 1 }); // a rock is straight ahead
  const kind = { "#pusaran": "whirl", "#kapal": "ship", "#cumi": "squid" }[wish];
  if (!kind) return;
  trip.danger = { ...newDanger(kind, config, Math.random), wait: 4 };
  save.gas = config.upgrades.tank.values.at(-1); // enough for a visit far away, also with a small tank
  // Start close to the right place, at night.
  if (kind === "whirl") {
    Object.assign(trip.danger, { x: 430, y: 1270 });
    Object.assign(trip, { x: 430, y: 1400 });
  }
  if (kind === "ship") Object.assign(trip, { y: 830, seconds: config.secondsPerTime * 2 + 12 });
  if (kind === "squid") Object.assign(trip, { ...pick(trip.spots.filter((spot) => spot.id.startsWith("dalam"))), seconds: config.secondsPerTime * 2 + 12 });
}

const pick = ([{ x, y }]) => ({ x, y });

const homeActions = {
  start() {
    voyage.startTrip(save, config, Math.random);
    tryDanger();
    playSound("start");
    showScreen();
  },
  sleep() {
    if (window.location.hash === "#tua") save.fisher.lifespan = save.fisher.days;
    if (home.sleep(save, config, Math.random).includes("passed-away")) {
      playSound("lost");
      showScreen();
      checkAchievements();
      keep();
      return;
    }
    playSound("day-start");
    showScreen();
    const weather = save.weather === "hujan" ? "Pagi ini hujan." : "Pagi yang cerah!";
    toast(`Hari ${save.day}. ${weather}`, { picture: `icon-${save.weather}` });
    if (save.fisher.days === save.fisher.lifespan) toast(`${save.fisher.name} merasa sangat tua hari ini.`, { picture: "icon-person", seconds: 5 });
    checkAchievements();
    refreshHome();
    keep();
  },
  box: openMenu(() => openBox(save, sell, refreshHome)),
  shop: openMenu(() => openShop(save, { bought, closed: refreshHome })),
  collection: openMenu(() => openCollection(save, refreshHome)),
  achievements: openMenu(() => openAchievements(save, refreshHome)),
  cemetery: openMenu(() => openCemetery(save, refreshHome)),
  family: openMenu(() => online.openPanel(refreshHome)),
  toggleSound,
};

function sell() {
  const money = home.sellAll(save);
  if (money === 0) return;
  playSound("coin");
  closePanel();
  toast(`Terjual! +${rupiah(money)}`, { picture: "icon-coin", kind: "good" });
  checkAchievements();
  refreshHome();
  keep();
}

function bought(didWork, sound) {
  playSound(didWork ? sound : "no");
  if (!didWork) toast("Uangmu belum cukup.", { picture: "icon-coin", kind: "bad" });
  checkAchievements();
  keep();
}

function toggleSound() {
  save.isMuted = !save.isMuted;
  setMuted(save.isMuted);
  keep();
}

// ---------- Sea buttons ----------

const seaActions = {
  goHome() {
    if (isStormy(save)) {
      playSound("no");
      toast("Badai! Kemudikan sendiri, ikuti panah.", { picture: "icon-hujan" });
      return;
    }
    if (voyage.isInHarbour(save.trip, config)) dockBoat();
    else view.isGoingHome = !view.isGoingHome;
    playSound("button");
  },
  liftAnchor() {
    voyage.liftAnchor(save);
    restHud();
    game.session = fishing.newSession();
    playSound("anchor");
    keep();
  },
  nextBait() {
    const ids = Object.keys(save.bait);
    const now = ids.indexOf(fishing.usableBait(save));
    // Look at the other baits in order, and take the first one we still have.
    for (let step = 1; step <= ids.length; step++) {
      const id = ids[(now + step) % ids.length];
      if (save.bait[id] === 0 || id === ids[now]) continue;
      save.selectedBait = id;
      game.session.swarm = null; // other bait attracts other fish
      playSound("button");
      return;
    }
    playSound("no");
    toast("Umpan lain ada di toko.");
  },
  box: () => { if (!isBusyFishing()) openBox(save, null, null); },
  connectAction: (button) => listenForPresses(button, mainPress),
  connectReel(down, up) {
    holdToReel(down, 1);
    holdToReel(up, -1);
  },
  connectBail: holdToBail,
  toggleSound,
};

function isBusyFishing() {
  return save.trip?.isAnchored && ["charging", "bite", "reeling", "result"].includes(game.session.phase);
}

function dockBoat() {
  const wasStormy = isStormy(save);
  const gift = escapeStorm(save, config);
  const wasLeaking = repairBoat(save);
  voyage.dock(save, config);
  playSound("anchor");
  showScreen();
  if (save.hold.length > 0) toast("Kotak ikanmu siap dijual!", { picture: "icon-box" });
  if (!wasStormy && !wasLeaking) return;
  playSound("achievement");
  if (wasStormy) toast(`Selamat dari badai! +${gift} Umpan Emas`, { picture: "icon-bait-special", kind: "good", seconds: 5 });
  if (wasLeaking) toast("Perahumu sudah diperbaiki. Gratis!", { picture: "icon-check", kind: "good", seconds: 5 });
  checkAchievements();
  refreshHome();
  keep();
}

// The big button, the space bar, and (while fishing) a tap anywhere.
function mainPress() {
  if (save.screen !== "sea" || isPanelOpen()) return;
  if (save.trip.isAnchored) {
    react(fishing.press(save, game.session, config, Math.random));
    return;
  }
  if (save.trip.leak) return; // the space bar bails now
  if (activeDanger(save) === "whirl") {
    playSound("no");
    toast("Arusnya terlalu kuat untuk jangkar!", { picture: "icon-anchor", kind: "bad" });
    return;
  }
  voyage.dropAnchor(save);
  Object.assign(view, { isGoingHome: false, isMoving: false, sailTarget: null });
  restHud();
  letGo(); // the finger that dropped the anchor must not start fishing
  playSound("anchor");
  if (!voyage.currentSpot(save, config)) toast("Di sini sepi. Cari tanda ikan!", { picture: "icon-fish" });
  showLessonOnce("fish");
  keep();
}

listenForPresses(document.getElementById("world"), () => {
  if (save.screen === "sea" && save.trip.isAnchored) mainPress();
  view.isGoingHome = false; // steering yourself always wins
});
listenForKeys(() => save.screen === "sea" && !isPanelOpen(), (key) => {
  if (key === "Escape") return closeWithKey();
  if (key === " ") mainPress();
  return false;
});

// ---------- Reactions ----------

const MESSAGES = {
  "missed": ["Terlambat! Umpannya dimakan.", { kind: "bad" }],
  "escaped": ["Yah, ikannya lepas!", { kind: "bad" }],
  "box-full": ["Kotak ikan penuh. Ayo pulang!", { picture: "icon-box" }],
  "no-bait": ["Cacing habis. Ganti umpan, atau pulang.", { picture: "icon-bait-basic" }],
  "treasure": ["Peti harta didapat!", { picture: "chest", kind: "good" }],
  "low-gas": ["Bensin menipis. Sebentar lagi harus pulang!", { picture: "icon-gas", seconds: 3 }],
  "last-chance": ["Bensin hanya cukup untuk pulang! Tekan PULANG.", { picture: "icon-gas", kind: "bad", seconds: 6 }],
  "storm-warning": ["Badai datang! Kemudikan ke pelabuhan!", { picture: "icon-hujan", kind: "bad", seconds: 4 }],
  "storm-near": ["Badai sudah dekat!", { picture: "icon-hujan", kind: "bad" }],
  "whirl-warning": ["Pusaran air! Kemudikan keluar!", { picture: "icon-anchor", kind: "bad", seconds: 3 }],
  "whirl-near": ["Perahumu di tengah pusaran! Cepat!", { picture: "icon-anchor", kind: "bad" }],
  "whirl-survived": ["Lolos dari pusaran!", { picture: "icon-check", kind: "good" }],
  "ship-warning": ["Kapal besar datang! Menyingkir!", { picture: "icon-anchor", kind: "bad", seconds: 4 }],
  "ship-near": ["Awas, kapalnya sudah dekat!", { picture: "icon-anchor", kind: "bad" }],
  "ship-survived": ["Kapalnya sudah lewat. Aman!", { picture: "icon-check", kind: "good" }],
  "squid-warning": ["Ada sesuatu yang besar di bawah...", { picture: "icon-hook", kind: "bad", seconds: 4 }],
  "squid-near": ["Cumi raksasa! Tekan Berlayar!", { picture: "icon-hook", kind: "bad", seconds: 3 }],
  "squid-survived": ["Kamu berhasil kabur!", { picture: "icon-check", kind: "good" }],
  "bump": ["Awas karang! Sekali lagi, perahumu bisa bocor.", { picture: "icon-anchor", kind: "bad", seconds: 3 }],
  "leak-warning": ["Perahu bocor! Tahan TIMBA, lalu pulang.", { picture: "icon-tank", kind: "bad", seconds: 4 }],
  "leak-near": ["Airnya makin tinggi! Tahan TIMBA!", { picture: "icon-tank", kind: "bad" }],
};
const SOUNDS = { "missed": "escaped", "box-full": "no", "no-bait": "no", "last-chance": "low-gas", "reeled-in": "plop", "storm-warning": "thunder", "storm-near": "thunder", "storm-caught": "thunder",
  "whirl-warning": "splash", "whirl-near": "splash", "whirl-caught": "splash", "ship-warning": "horn", "ship-near": "horn", "ship-caught": "crack",
  "squid-warning": "deep", "squid-near": "deep", "squid-caught": "splash", "bump": "crack", "leak-warning": "crack", "leak-near": "splash", "leak-caught": "splash",
}; // the others have their own sound

function react(events) {
  for (const event of events) {
    playSound(SOUNDS[event] ?? event);
    if (event === "last-chance") clearToasts(); // nothing may hide this one
    if (MESSAGES[event]) toast(...MESSAGES[event]);
    if (event === "bite") navigator.vibrate?.(120);
    if (event === "hooked") showLessonOnce("reel");
    if (event === "caught") showCatch();
    if (event === "last-chance") letGo(); // the player must choose again to sail on
    if (event === "saved-by-harbour") dockBoat();
    const [cause, news] = event.split("-"); // "ship-warning" is the kind of danger, and what it does
    if (news === "warning") meetDanger(cause);
    if (news === "caught") loseFisher(cause);
    if (news === "survived") surviveDanger(cause);
    if (event === "out-of-gas") loseFisher("gas");
    if (["missed", "escaped", "caught", "cast", "reeled-in"].includes(event)) keep();
  }
}

function showCatch() {
  const { result } = game.session;
  letGo();
  if (result.isMantap) playSound("mantap");
  if (result.isNew) playSound(FISH_BY_ID[result.id].isProtected ? "legendary" : "new-fish");
  openCatchCard(result, () => {
    game.session = fishing.newSession();
    checkAchievements();
    keep();
  });
}

// The first time that a family meets a danger, it also gets a short lesson.
function meetDanger(kind) {
  if (kind === "storm") view.isGoingHome = false; // from now on, the player steers
  navigator.vibrate?.([200, 100, 200]);
  if (!save.hasSeenHelp[kind]) letGo();
  showLessonOnce(kind);
  keep();
}

function surviveDanger(kind) {
  save.stats[`${kind}s`] += 1;
  playSound("coin");
  checkAchievements();
  keep();
}

function loseFisher(cause) {
  home.loseFisher(save, cause);
  playSound("lost");
  showScreen();
}

function checkAchievements() {
  for (const one of unlockAchievements(save)) {
    playSound("achievement");
    toast(`${one.name}! +${rupiah(one.prize)}`, { picture: "icon-trophy", kind: "good", seconds: 4 });
  }
}

// ---------- Every frame ----------

k.onUpdate(() => {
  const seconds = Math.min(k.dt(), config.longestFrame);
  view.isMoving = false;
  if (save.screen === "sea" && !isPanelOpen()) {
    if (save.trip.isAnchored) fishOneFrame(seconds);
    else sailOneFrame(seconds);
    if (save.trip && !isPanelOpen()) dangerOneFrame(seconds);
    saveSometimes(seconds);
  }
  updateSounds();
  if (save.screen === "sea") {
    showAreaName();
    updateSeaHud(save, game.session, view);
  }
});

function fishOneFrame(seconds) {
  react(fishing.tickFishing(save, game.session, input, seconds, config, Math.random));
  // The camera zooms out for long throws, so you always see the boat and the hook.
  view.zoom += (fishingZoom(game.session, SCREEN) - view.zoom) * (1 - Math.exp(-6 * seconds));
}

function dangerOneFrame(seconds) {
  const isBusy = isBusyFishing();
  if (["storm", "leak"].includes(activeDanger(save)) && voyage.isInHarbour(save.trip, config)) return dockBoat(); // safe!
  react(tickStorm(save, isBusy, seconds, config));
  // Each step can end the trip or open a lesson, and then the rest must wait.
  if (save.trip && !isPanelOpen()) react(tickLeak(save, input.isBailing, seconds, config));
  if (save.trip && !isPanelOpen()) react(tickDanger(save, { isBusy, isAutopilot: view.isGoingHome }, seconds, config));
}

function sailOneFrame(seconds) {
  view.sailTarget = null;
  if (input.isHolding && input.place) {
    // The camera moves with the boat, so a finger that stays still keeps pushing the same way.
    const finger = { x: input.place.x + view.camera.x, y: input.place.y + view.camera.y };
    view.sailTarget = voyage.pushedFrom(save.trip, finger, config);
  } else if (input.arrow) {
    view.isGoingHome = false;
    view.sailTarget = { x: save.trip.x + input.arrow.x * 100, y: save.trip.y + input.arrow.y * 100 };
  } else if (view.isGoingHome) {
    view.sailTarget = config.harbour;
  }
  if (view.sailTarget) {
    const before = { x: save.trip.x, y: save.trip.y };
    const move = view.sailTarget === config.harbour ? voyage.sail : voyage.steer; // PULANG or the player
    const events = move(save, view.sailTarget, seconds, config);
    react(events.filter((event) => event !== "arrived"));
    if (!save.trip) return; // the trip ended in this frame
    view.isMoving = Math.hypot(save.trip.x - before.x, save.trip.y - before.y) > 0.01;
    if (view.isGoingHome && voyage.isInHarbour(save.trip, config)) {
      dockBoat();
      return;
    }
  }
  // Follow the boat smoothly: quick when far away, gentle when close.
  const goal = cameraFor(save.trip, config, SCREEN);
  const part = 1 - Math.exp(-6 * seconds);
  view.camera.x += (goal.x - view.camera.x) * part;
  view.camera.y += (goal.y - view.camera.y) * part;
}

function saveSometimes(seconds) {
  view.secondsToSave -= seconds;
  if (view.secondsToSave > 0) return;
  view.secondsToSave = config.autosaveSeconds;
  keep();
}

function showAreaName() {
  const { name } = areaAt(save.trip.y, config);
  if (view.areaName && view.areaName !== name) toast(`Memasuki ${name}`);
  view.areaName = name;
}

function updateSounds() {
  const isAtSea = save.screen === "sea";
  const isReeling = isAtSea && game.session.phase === "reeling" && !isPanelOpen();
  setEngine(view.isMoving ? 0.5 + save.upgrades.engine * 0.15 : 0);
  setReel(isReeling && input.isHolding);
  setRain((save.weather === "hujan" && save.screen !== "name") || isStormy(save));
  if (save.screen === "lost") setMusic("lost");
  else if (!isAtSea) setMusic("home");
  else if (isReeling) setMusic("fishing");
  else setMusic(timeOfDay(save.trip.seconds, config) === "malam" ? "night" : "sea");
}

k.onDraw(() => {
  const time = k.time();
  const isAtPeace = save.screen === "lost" && save.graves.at(-1)?.cause === "age";
  if (save.screen === "lost" && !isAtPeace) drawLostAtSea(k, save, config, SCREEN, time);
  else if (save.screen !== "sea") drawHarbour(k, save, config, SCREEN, time);
  else if (save.trip.isAnchored) drawFishing(k, save, game.session, config, SCREEN, time, view);
  else drawSail(k, save, config, SCREEN, time, view);
});

document.getElementById("loading").remove();
setMuted(save.isMuted);
showScreen();
checkAchievements(); // the page may have closed just before a prize was given
online.start();
