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

// The space bar works like the big button. `onKey` tells what to do for a new press.
export function listenForKeys(onKey) {
  window.addEventListener("keydown", (event) => {
    if (event.target.tagName === "INPUT" || event.repeat) return;
    if (event.key === " ") {
      // A focused button would also be "clicked" by the space bar. One press must do one thing.
      if (event.target.tagName === "BUTTON" && event.target.closest("#panels")) return;
      event.preventDefault();
      isKeyHeld = true;
      update();
    }
    onKey(event.key);
  });
  window.addEventListener("keyup", (event) => {
    if (event.key !== " ") return;
    if (event.target.closest?.("#hud")) event.preventDefault();
    isKeyHeld = false;
    update();
  });
}

// If the page loses the player's attention, we never hear the finger lift. So let go now.
window.addEventListener("blur", letGo);
document.addEventListener("visibilitychange", letGo);
window.addEventListener("contextmenu", (event) => event.preventDefault());
