// The stage is the phone-shaped box that holds the game. It is always 180 game pixels wide.
// CSS uses the variable --u (one game pixel), so text and buttons grow together with the art.
import { CONFIG } from "./config.js";

const stage = document.getElementById("stage");
const canvas = document.getElementById("world");

// Tall phones get a taller game, so there are no empty bars.
export const SCREEN = {
  width: CONFIG.screenWidth,
  height: Math.round(Math.min(400, Math.max(300, (CONFIG.screenWidth * window.innerHeight) / window.innerWidth))),
};

// How many real screen pixels fit in one game pixel.
function bestScale() {
  return Math.min(window.innerWidth / SCREEN.width, window.innerHeight / SCREEN.height);
}
export const startScale = bestScale();

export function fitStage() {
  // While somebody types, a phone may report a smaller window because of the keyboard. Do not shrink then.
  if (document.activeElement?.tagName === "INPUT") return;
  const scale = bestScale();
  stage.style.setProperty("--u", `${scale}px`);
  stage.style.width = canvas.style.width = `${SCREEN.width * scale}px`;
  stage.style.height = canvas.style.height = `${SCREEN.height * scale}px`;
}

window.addEventListener("resize", fitStage);
document.addEventListener("focusout", () => setTimeout(fitStage, 300)); // after the keyboard has closed

// Where is this touch, in game pixels?
export function toGamePlace(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - box.left) / box.width) * SCREEN.width,
    y: ((event.clientY - box.top) / box.height) * SCREEN.height,
  };
}
