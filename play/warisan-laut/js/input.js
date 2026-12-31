// Turns fingers, the mouse and the keyboard into a few simple things:
//   input.isHolding   is somebody holding right now?
//   input.place       where on the screen, in game pixels (null when only a key is held)
//   input.arrow       which way the arrow keys (or WASD) point, or null
//   input.reel        1 while TURUN is held (or arrow down), -1 for NAIK (or arrow up), else 0
//   input.isBailing   TIMBA (or the space bar) is held
import { toGamePlace } from "./stage.js";

export const input = { isHolding: false, place: null, arrow: null, reel: 0, isBailing: false };

const fingers = new Set(); // two thumbs may overlap, so we count fingers instead of using true/false
const reelFingers = new Map(); // finger -> 1 or -1
const bailFingers = new Set();
let isKeyHeld = false;

const ARROWS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};
const heldArrows = new Set();

function update() {
  input.isHolding = fingers.size > 0 || isKeyHeld;
  if (fingers.size === 0) input.place = null;
  let [x, y] = [0, 0];
  for (const code of heldArrows) {
    x += ARROWS[code][0];
    y += ARROWS[code][1];
  }
  input.arrow = x || y ? { x, y } : null; // left and right together mean: do not move
  input.reel = [...reelFingers.values()].at(-1) ?? y;
  input.isBailing = bailFingers.size > 0 || isKeyHeld;
}

export function letGo() {
  fingers.clear();
  reelFingers.clear();
  bailFingers.clear();
  heldArrows.clear();
  isKeyHeld = false;
  update();
}

// `onPress` is called once for every new press on `area`.
export function listenForPresses(area, onPress) {
  area.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    fingers.add(event.pointerId);
    input.place = toGamePlace(event);
    update();
    onPress();
  });
  // Enter and screen readers send a click without a finger (detail is 0).
  area.addEventListener("click", (event) => { if (event.detail === 0) onPress(); });
}

// For TURUN and NAIK, which work for as long as they are held.
export function holdToReel(button, direction) {
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    reelFingers.set(event.pointerId, direction);
    update();
  });
}

// TIMBA must not steer the boat, so its finger is counted apart. That way, one thumb can sail and one can bail.
export function holdToBail(button) {
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    bailFingers.add(event.pointerId);
    update();
  });
}

window.addEventListener("pointermove", (event) => {
  if (fingers.has(event.pointerId)) input.place = toGamePlace(event);
});
for (const name of ["pointerup", "pointercancel"]) {
  window.addEventListener(name, (event) => {
    fingers.delete(event.pointerId);
    reelFingers.delete(event.pointerId);
    bailFingers.delete(event.pointerId);
    update();
  });
}

// The space bar works like the big button. `onKey` tells what to do for a new press,
// and returns true if it used the key. `isPlaying` says if we are at sea, without an open menu.
export function listenForKeys(isPlaying, onKey) {
  window.addEventListener("keydown", (event) => {
    if (event.target.tagName === "INPUT" || event.repeat) return;
    if (ARROWS[event.code] && isPlaying()) {
      event.preventDefault();
      heldArrows.add(event.code);
      update();
    }
    if (event.key === " ") {
      // Menus use the space bar in the normal way: it presses the button that has the focus.
      if (!isPlaying()) return;
      event.preventDefault();
      isKeyHeld = true;
      update();
    }
    // The website closes the game with Escape. If we already used the key, it must not hear it too.
    if (onKey(event.key)) event.stopImmediatePropagation();
  });
  window.addEventListener("keyup", (event) => {
    if (heldArrows.delete(event.code)) update();
    if (event.key !== " ") return;
    if (isPlaying()) event.preventDefault(); // or the browser would also press the focused button
    isKeyHeld = false;
    update();
  });
}

// If the page loses the player's attention, we never hear the finger lift. So let go now.
window.addEventListener("blur", letGo);
document.addEventListener("visibilitychange", letGo);
window.addEventListener("contextmenu", (event) => event.preventDefault());
