// The wooden window that every menu uses. Only one is open at a time.
import { el, icon } from "./dom.js";

const root = document.getElementById("panels");
let onClosed = null;

export function isPanelOpen() {
  return root.childElementCount > 0;
}

// `canClose: false` is for questions that need an answer.
export function openPanel({ title, picture, canClose = true, className = "", whenClosed = null }, ...content) {
  root.replaceChildren();
  onClosed = whenClosed;
  const panel = el("section", { class: `panel ${className}`, role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1" },
    title && el("header", {},
      picture && icon(picture),
      el("h2", {}, title),
      canClose && el("button", { class: "close", "aria-label": "Tutup", onclick: closePanel }, icon("icon-close")),
    ),
    el("div", { class: "content" }, ...content),
  );
  const shade = el("div", { class: "shade" }, panel);
  if (canClose) shade.addEventListener("click", (event) => { if (event.target === shade) closePanel(); });
  shade.dataset.canClose = canClose;
  root.append(shade);
  panel.focus({ preventScroll: true });
  return panel;
}

export function closePanel() {
  root.replaceChildren();
  const callback = onClosed;
  onClosed = null; // first forget it, because the callback may open a new panel
  callback?.();
}

export function closeWithKey() {
  if (root.firstElementChild?.dataset.canClose === "true") closePanel();
}
