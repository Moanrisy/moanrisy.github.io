// Short messages that disappear by themselves.
import { el, icon } from "./dom.js";

const root = document.getElementById("toasts");

// Old news does not belong on a new screen.
export function clearToasts() {
  root.replaceChildren();
}

export function toast(text, { picture = null, kind = "", seconds = 2.4 } = {}) {
  // The same message twice would only cover the screen.
  for (const old of root.children) if (old.dataset.text === text) old.remove();
  while (root.childElementCount >= 3) root.firstElementChild.remove();
  const node = el("div", { class: `toast ${kind}` }, picture && icon(picture), el("span", {}, text));
  node.dataset.text = text;
  root.append(node);
  setTimeout(() => node.remove(), seconds * 1000);
}
