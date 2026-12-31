import { CONFIG } from "../config.js";
import { cleanName } from "../rules/home.js";
import { el, icon } from "./dom.js";
import { openPanel } from "./panel.js";

// Asks for the fisher's name: first yours, later your child's.
// `onHasCode` is only for a new phone: it opens the window for a family code.
export function openNameForm(save, onName, onHasCode) {
  const parent = save.graves.at(-1);
  const message = el("p", { class: "error", role: "alert" });
  const field = el("input", {
    type: "text", name: "fisher", maxlength: CONFIG.longestName, autocomplete: "off", autocapitalize: "words",
    spellcheck: "false", enterkeyhint: "go", placeholder: "Tulis nama", "aria-label": "Nama nelayan",
  });
  const form = el("form", {
    onsubmit: (event) => {
      event.preventDefault();
      if (!cleanName(field.value, CONFIG)) {
        message.textContent = "Tulis namanya dulu, ya.";
        field.focus();
        return;
      }
      field.blur(); // closes the phone keyboard
      onName(field.value);
    },
  }, field, message, el("button", { class: "big green", type: "submit" }, parent ? "Lanjutkan" : "Mulai"));

  const panel = openPanel({ className: "name-form", canClose: false },
    el("h1", { class: "logo" }, "Warisan", el("br"), "Laut"),
    icon("icon-person", "portrait"),
    parent
      ? el("p", {}, `Siapa nama anak ${parent.name}?`, el("br"), "Semua warisan keluarga ada di tangannya.")
      : el("p", {}, "Siapa nama nelayan kita?"),
    form,
    !parent && el("button", { class: "quiet-link", onclick: onHasCode }, "Punya kode keluarga?"),
  );
  // Make room for the phone keyboard. It never changes back: if the button moved while
  // the keyboard closes, a tap on it would miss.
  field.addEventListener("focus", () => panel.classList.add("typing"));
}
