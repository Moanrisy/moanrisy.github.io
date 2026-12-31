// Start reading here. This file connects the parts:
//   a tap  -> input.js -> rules.js changes the state -> sounds and effects
//   a frame -> rules.js moves the chaser -> the drawing files show the state
import kaplay from "../lib/kaplay.js";
import { CONFIG } from "./config.js";
import { newGame, tap, tick, canRestart, weatherFor, loseReason } from "./rules.js";
import { listenForTaps } from "./input.js";
import { drawRoad, obstacleAt } from "./road.js";
import { drawLoseScene } from "./lose-scene.js";
import { drawCar } from "./car.js";
import { drawChaser } from "./chaser.js";
import { drawWeather } from "./weather.js";
import { startEffect, updateEffects, drawEffects } from "./effects.js";
import { drawHud } from "./hud.js";
import { playSound, playLoseSound, stopLoseSound, setSoundOn, getSpeaker } from "./sound.js";
import { updateMusic } from "./music.js";
import { loadBest, saveBest, betterScore } from "./storage.js";
import { setUpMenu } from "./menu.js";

// ---------- Screen ----------

// Tall phones get a taller game, so there are no empty bars. The limits keep it fair:
// nobody sees much further ahead than anybody else.
function bestScreenHeight() {
  const phoneShape = window.innerHeight / window.innerWidth;
  return Math.round(Math.min(400, Math.max(300, CONFIG.screenWidth * phoneShape)));
}
const config = { ...CONFIG, screenHeight: bestScreenHeight() };

const k = kaplay({
  width: config.screenWidth,
  height: config.screenHeight,
  letterbox: true,
  // Draw at the real size of the screen and smooth the edges. Otherwise curves look jagged.
  scale: Math.min(window.innerWidth / config.screenWidth, window.innerHeight / config.screenHeight),
  texFilter: "linear",
  background: "#79c267",
  pixelDensity: Math.min(window.devicePixelRatio || 1, 2), // 2 looks sharp, and 3 is twice the work
  global: false,
  debug: false,
});
k.loadFont("game", "../../fonts/dela-gothic-one-latin-400-normal.woff2", { size: 64 });

// ---------- State ----------

let storage = null;
try { storage = window.localStorage; } catch { /* blocked: storage.js handles null */ }

// Exported so that automatic browser tests can look at the game.
// `state` is the rules. `view` is what we show, and it never changes the rules.
export const game = { state: newGame(config, Math.random), view: freshView(loadBest(storage)) };

function freshView(best) {
  return {
    cameraRow: 0,
    gap: config.chaser.maxGap,
    fromX: config.laneX.left,
    secondsSinceTap: 1,
    secondsSincePhase: 0,
    secondsSinceLoss: 0,
    secondsSincePanel: 0, // the game-over panel comes after the losing scene
    loseReason: null, // "cat", "cloud" and so on
    popup: null,
    effects: [], // short animations, see effects.js
    weather: weatherFor(1, config),
    best,
    isNewBest: false,
    canRestart: false,
    isSaveOffered: false, // the player can still save this score
  };
}

function restart() {
  stopLoseSound();
  game.state = newGame(config, Math.random);
  game.view = freshView(game.view.best); // kept here too, in case the browser blocks storage
}

// Opening fullscreen or turning the phone changes the screen's shape.
// KAPLAY cannot change its size later, so we load again, but never during a game.
window.addEventListener("resize", () => {
  const { state } = game;
  const isWaiting = state.day === 1 && state.phase === "deliver" && !state.started;
  if (isWaiting && Math.abs(bestScreenHeight() - config.screenHeight) > 10) window.location.reload();
});

const menu = setUpMenu({ storage, onSoundChange: setSoundOn, onRestart: restart });

// The HTML buttons on the game-over panel must grow and move with the game.
// CSS uses these two numbers: the size of one game pixel, and where the game starts on the screen.
function placeButtons() {
  const scale = Math.min(window.innerWidth / config.screenWidth, window.innerHeight / config.screenHeight);
  const top = (window.innerHeight - config.screenHeight * scale) / 2;
  document.documentElement.style.setProperty("--game-pixel", `${scale}px`);
  document.documentElement.style.setProperty("--game-top", `${top}px`);
}
window.addEventListener("resize", placeButtons);
placeButtons();

// ---------- Input ----------

listenForTaps((side) => {
  const { state, view } = game;
  if (state.lost) {
    if (view.isSaveOffered) return; // a tap that misses the button must not throw the score away
    if (canRestart(view.secondsSincePanel, config)) restart();
    else if (view.secondsSinceLoss > config.skipSceneAfter) view.secondsSinceLoss = Math.max(view.secondsSinceLoss, config.loseSceneSeconds);
    return;
  }

  view.fromX = config.laneX[state.side];
  view.secondsSinceTap = 0;
  const rowBefore = state.rowIndex;
  const roadRow = state.rowsBefore + state.rowIndex + 1; // keeps counting across phases
  const events = tap(state, side, config, Math.random);
  view.weather = weatherFor(state.day, config);

  // A new phase counts rows from 0 again. Move the camera by the same amount, so nothing jumps.
  if (state.rowIndex === 0) {
    view.cameraRow -= rowBefore + 1;
    view.secondsSincePhase = 0;
  }
  react(events, side, roadRow);
});

// ---------- Effects ----------

function react(events, side, roadRow) {
  for (const event of events) {
    playSound(event);
    startEffect(game.view.effects, event, { side, roadRow });
    if (event === "school-reached") showPopup("Sip!", "#ffffff", side);
    if (event === "school-missed") showPopup("Terlewat!", "#ff8066", side);
    if (event === "crash" || event === "caught") finish();
  }
}

function showPopup(text, color, side) {
  game.view.popup = { text, color, x: config.laneX[side], age: 0 };
}

function finish() {
  const { state, view } = game;
  const score = { day: state.day, portions: state.totalPortions };
  view.isNewBest = score.portions > view.best.portions;
  view.best = betterScore(score, view.best);
  saveBest(storage, view.best);
  view.secondsSinceLoss = 0;
  view.loseReason = loseReason(state, obstacleAt(state.rowsBefore + state.rowIndex));
  playLoseSound(view.loseReason);
  k.shake(6);
}

// ---------- Slow phones ----------

// A smooth game matters more than falling rain. If frames take too long for a while,
// we stop drawing the moving weather. The day keeps its own colours.
const speedCheck = { averageFrame: 1 / 60, skipWeather: false };

function checkSpeed(seconds) {
  speedCheck.averageFrame += (seconds - speedCheck.averageFrame) * 0.02; // one slow frame changes little
  if (speedCheck.averageFrame > config.slowFrame) speedCheck.skipWeather = true;
}

// ---------- Every frame ----------

k.onUpdate(() => {
  const { state, view } = game;
  const seconds = Math.min(k.dt(), config.longestFrame);
  checkSpeed(seconds);
  react(tick(state, seconds, config), state.side, state.rowsBefore + state.rowIndex);
  updateEffects(view.effects, seconds);
  const { audio, output } = getSpeaker();
  updateMusic(audio, output, state);

  view.secondsSinceTap += seconds;
  view.secondsSincePhase += seconds;
  if (state.lost) view.secondsSinceLoss += seconds;
  view.secondsSincePanel = Math.max(0, view.secondsSinceLoss - config.loseSceneSeconds);
  view.canRestart = canRestart(view.secondsSincePanel, config);

  view.isSaveOffered = menu.update(state, view.canRestart);

  // Move part of the remaining distance each frame: fast at first, then gentle.
  const follow = 1 - Math.exp(-config.cameraSpeed * seconds);
  view.cameraRow += (state.rowIndex - view.cameraRow) * follow;
  view.gap += (state.gap - view.gap) * follow;

  if (view.popup) {
    view.popup.age += seconds;
    if (view.popup.age >= 1) view.popup = null;
  }
});

// Order matters: things drawn later appear on top.
k.onDraw(() => {
  const { state, view } = game;
  drawRoad(k, state, config, view);
  drawEffects(k, state, config, view, "ground");
  drawCar(k, state, config, view);
  drawEffects(k, state, config, view, "air");
  drawChaser(k, state, config, view);
  drawLoseScene(k, state, config, view);
  if (!speedCheck.skipWeather) drawWeather(k, state, config, view);
  drawHud(k, state, config, view);
});
