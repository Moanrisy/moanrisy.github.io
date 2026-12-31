// Turns fingers, the mouse and the keyboard into two simple things:
//   input.isHolding   is somebody holding right now?
//   input.place       where on the screen, in game pixels (null when only a key is held)
import { toGamePlace } from "./stage.js";

export const input = { isHolding: false, place: null };

const fingers = new Set(); // two thumbs may overlap, so we count fingers instead of using true/false
let isKeyHeld = false;

function update() {
  input.isHolding = fingers.size > 0 || isKeyHeld;
  if (fingers.size === 0) input.place = null;
}

export function letGo() {
  fingers.clear();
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

window.addEventListener("pointermove", (event) => {
  if (fingers.has(event.pointerId)) input.place = toGamePlace(event);
});
for (const name of ["pointerup", "pointercancel"]) {
  window.addEventListener(name, (event) => {
    fingers.delete(event.pointerId);
    update();
  });
}

// The space bar works like the big button. `onKey` tells what to do for a new press,
// and returns true if it used the key. `isPlaying` says if we are at sea, without an open menu.
export function listenForKeys(isPlaying, onKey) {
  window.addEventListener("keydown", (event) => {
    if (event.target.tagName === "INPUT" || event.repeat) return;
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
