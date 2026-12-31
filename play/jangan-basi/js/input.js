import { sideFromX } from "./rules.js";

// Buttons and the leaderboard are normal HTML on top of the game. Taps on them must not move the car,
// and the keyboard belongs to the leaderboard while it is open.
function isForMenu(event) {
  const isBoardOpen = !document.querySelector("#board").hidden;
  return isBoardOpen || Boolean(event.target.closest?.("#menu, #save-offer"));
}

// Turns touches, clicks and arrow keys into onSide("left") or onSide("right").
export function listenForTaps(onSide) {
  // "pointerdown" happens once for every finger, so two fast thumbs both count.
  // It also happens when the finger lands, not when it lifts, which feels faster.
  window.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return; // ignore right-clicks
    if (isForMenu(event)) return;
    onSide(sideFromX(event.clientX, window.innerWidth));
  });

  window.addEventListener("keydown", (event) => {
    // A held key repeats by itself. We ignore repeats: one press is one move.
    if (event.repeat || isForMenu(event)) return;
    if (event.key === "ArrowLeft") onSide("left");
    if (event.key === "ArrowRight") onSide("right");
  });

  // A long press must not open the phone's menu during the game.
  window.addEventListener("contextmenu", (event) => event.preventDefault());
}
