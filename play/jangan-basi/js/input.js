import { sideFromX } from "./rules.js";

// Turns touches, clicks and arrow keys into onSide("left") or onSide("right").
export function listenForTaps(onSide) {
  // "pointerdown" happens once for every finger, so two fast thumbs both count.
  // It also happens when the finger lands, not when it lifts, which feels faster.
  window.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return; // ignore right-clicks
    onSide(sideFromX(event.clientX, window.innerWidth));
  });

  window.addEventListener("keydown", (event) => {
    // A held key repeats by itself. We ignore repeats: one press is one move.
    if (event.repeat) return;
    if (event.key === "ArrowLeft") onSide("left");
    if (event.key === "ArrowRight") onSide("right");
  });

  // A long press must not open the phone's menu during the game.
  window.addEventListener("contextmenu", (event) => event.preventDefault());
}
