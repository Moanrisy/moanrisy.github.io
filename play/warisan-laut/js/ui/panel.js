// The wooden window that every menu uses. Only one is open at a time.
import { el, icon } from "./dom.js";

const root = document.getElementById("panels");
const stage = document.getElementById("stage");
const hud = document.getElementById("hud");
let onClosed = null;

// On a phone, one tap sends "pointerdown" first and "click" when the finger lifts. If the first part
// opens a window, the second part would press something inside it. So a click only counts
// when its finger also went down inside the window, and not too soon after opening.
let isRealPress = false;
let readyAt = 0;
root.addEventListener("pointerdown", () => { isRealPress = !isTooSoon(); }, true);
root.addEventListener("click", (event) => {
  const isKeyboard = event.detail === 0;
  if (isTooSoon() || (!isRealPress && !isKeyboard)) event.stopPropagation();
  isRealPress = false;
}, true);

function isTooSoon() {
  return performance.now() < readyAt;
}

export function isPanelOpen() {
  return root.childElementCount > 0;
}

// `canClose: false` is for questions that need an answer.
// `closeAnywhere` closes with a tap on any place, also on the window itself.
// `waitSeconds` ignores taps at first, for windows that open while the player is tapping fast.
export function openPanel({ title, picture, canClose = true, className = "", whenClosed = null, waitSeconds = 0, closeAnywhere = false }, ...content) {
  root.replaceChildren();
  onClosed = whenClosed;
  isRealPress = false;
  readyAt = performance.now() + waitSeconds * 1000;
  const panel = el("section", { class: `panel ${className}`, role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1" },
    title && el("header", {},
      picture && icon(picture),
      el("h2", {}, title),
      canClose && el("button", { class: "close", "aria-label": "Tutup", onclick: closePanel }, icon("icon-close")),
    ),
    el("div", { class: "content" }, ...content),
  );
  const shade = el("div", { class: `shade ${className}-shade` }, panel);
  if (canClose) shade.addEventListener("click", (event) => { if (closeAnywhere || event.target === shade) closePanel(); });
  shade.dataset.canClose = canClose;
  root.append(shade);
  stage.classList.add("has-panel");
  hud.inert = true; // the keyboard must not press buttons behind the window
  panel.focus({ preventScroll: true });
  return panel;
}

export function closePanel() {
  root.replaceChildren();
  stage.classList.remove("has-panel");
  hud.inert = false;
  const callback = onClosed;
  onClosed = null; // first forget it, because the callback may open a new panel
  callback?.();
}

export function closeWithKey() {
  if (root.firstElementChild?.dataset.canClose !== "true") return false;
  if (!isTooSoon()) closePanel();
  return true;
}
