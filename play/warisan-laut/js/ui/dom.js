// Small helpers to make HTML from JavaScript.
import { pictureUrl } from "../art/load-art.js";

// el("button", { class: "big", onclick: sell }, "Jual") makes <button class="big">Jual</button>.
// Text always goes in as text, never as HTML, so a strange fisher name cannot break the page.
export function el(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(options)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function icon(name, className = "") {
  return el("img", { src: pictureUrl(name), alt: "", class: `pixel ${className}`, draggable: "false" });
}

export function fishPicture(id, className = "") {
  return el("img", { src: `fish/${id}.svg`, alt: "", class: `fish ${className}`, draggable: "false" });
}

export function stars(quality) {
  return quality > 0 ? icon(`icon-star-${quality}`, "star") : null;
}

export function rupiah(amount) {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

// Changing the page is slow, and the HUD runs on every frame. So only write when the text is new.
export function setText(node, text) {
  if (node.textContent !== String(text)) node.textContent = text;
}
