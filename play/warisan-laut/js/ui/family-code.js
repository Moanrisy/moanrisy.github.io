// The windows of the online save: the family code, typing a code, and choosing between two copies.
import { CONFIG } from "../config.js";
import { showCode, tidyCode } from "../online/api.js";
import { el, icon, rupiah } from "./dom.js";
import { closePanel, openPanel } from "./panel.js";
import { toast } from "./toast.js";

const CODE_LENGTH = 8;
const PROBLEMS = {
  "offline": "Tidak ada koneksi internet.",
  "busy": "Server sedang sibuk.",
  "server": "Server sedang bermasalah.",
  "code": "Kode tidak ditemukan. Periksa lagi, ya.",
  "unreadable": "Simpanan online tidak terbaca. Coba muat ulang game ini.",
  "too-large": "Simpanan ini terlalu besar.",
};
const problemText = (code) => PROBLEMS[code] ?? PROBLEMS.server;

function open(title, whenClosed, ...content) {
  return openPanel({ title, picture: "icon-home", className: "family", whenClosed }, ...content);
}

// Runs a request from a button: no second tap while it is busy, and a clear message if it fails.
// `done` is skipped if the player closed the window in the meantime.
async function runButton(button, message, request, done) {
  button.disabled = true;
  message.classList.remove("error");
  message.textContent = "Sebentar...";
  try {
    const result = await request();
    if (button.isConnected) done(result);
  } catch (error) {
    message.classList.add("error");
    message.textContent = `${problemText(error.message)}${["offline", "busy", "server"].includes(error.message) ? " Coba lagi nanti." : ""}`;
    button.disabled = false;
  }
}

// ---------- The family code ----------

export function openFamilyCode(sync, whenClosed) {
  if (sync.code) openOwnCode(sync, whenClosed);
  else openWithoutCode(sync, whenClosed);
}

function openWithoutCode(sync, whenClosed) {
  const message = el("p", { class: "family-message", role: "status" });
  const make = el("button", { class: "big green", onclick: () =>
    runButton(make, message, () => sync.create(), () => openOwnCode(sync, whenClosed)) }, "Buat kode");
  open("Kode Keluarga", whenClosed,
    el("p", {}, "Lanjutkan permainan ini di HP lain, atau main bergantian dengan keluarga."),
    make,
    el("button", { class: "big", onclick: () => openJoin(sync, () => openFamilyCode(sync, whenClosed)) }, "Punya kode"),
    message,
    el("p", { class: "note" }, "Nama nelayan dan kemajuan game akan disimpan online."),
  );
}

function openOwnCode(sync, whenClosed) {
  const code = el("output", { class: "family-code", "aria-label": "Kode keluarga" }, showCode(sync.code));
  const status = el("p", { class: "family-message", role: "status" });
  const panel = open("Kode Keluarga", whenClosed,
    code,
    el("button", { class: "big green", onclick: () => copyCode(code) }, "Salin kode"),
    status,
    el("p", {}, "Bagikan hanya ke keluarga! Siapa pun yang punya kode ini bisa membuka dan mengubah permainanmu."),
    el("p", { class: "note" }, "Nama nelayan dan kemajuan game disimpan online setiap kali di pelabuhan, bukan di laut."),
    el("button", { class: "quiet-link", onclick: () => openLeave(sync, whenClosed) }, "Berhenti memakai kode di HP ini"),
  );
  const showStatus = () => {
    if (!panel.isConnected) return stop();
    const { problem, isWaiting, savedAt } = sync.status;
    status.classList.toggle("error", Boolean(problem));
    status.textContent = statusText(problem, isWaiting, savedAt);
  };
  const stop = sync.listen(showStatus);
  showStatus();
}

function statusText(problem, isWaiting, savedAt) {
  const last = savedAt ? ` Terakhir tersimpan ${timeAgo(savedAt)}.` : "";
  if (["offline", "busy", "server"].includes(problem)) return `${problemText(problem)} Nanti dicoba lagi.${last}`;
  if (problem === "code") return "Kode ini tidak ada lagi. Berhenti memakainya, lalu buat kode baru.";
  if (problem) return problemText(problem);
  return isWaiting || !savedAt ? `Sedang menyimpan...${last}` : `Tersimpan online ${timeAgo(savedAt)}.`;
}

function timeAgo(time) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} jam lalu`;
  return `${Math.floor(minutes / 60 / 24)} hari lalu`;
}

async function copyCode(node) {
  try {
    await navigator.clipboard.writeText(node.textContent); // does not exist on http, or can be blocked
  } catch {
    window.getSelection().selectAllChildren(node); // so the player can also copy it by hand
    if (!document.execCommand("copy")) {
      toast("Tekan lama kodenya untuk menyalin.", { seconds: 4 });
      return;
    }
  }
  toast("Kode disalin!", { picture: "icon-check", kind: "good" });
}

function openLeave(sync, whenClosed) {
  const code = showCode(sync.code);
  open("Berhenti?", () => openFamilyCode(sync, whenClosed),
    el("p", {}, "Permainan di HP ini tetap ada, tapi tidak lagi disimpan online."),
    el("p", {}, "Catat kodenya kalau nanti mau kembali:"),
    el("output", { class: "family-code" }, code),
    el("button", { class: "big red", onclick: () => { sync.leave(); closePanel(); } }, "Ya, berhenti"),
    el("button", { class: "big", onclick: closePanel }, "Batal"),
  );
}

// ---------- Typing a code ----------

export function openJoin(sync, whenClosed) {
  const message = el("p", { class: "family-message", role: "alert" });
  const field = el("input", {
    type: "text", name: "family-code", maxlength: 20, autocomplete: "off", autocapitalize: "characters",
    spellcheck: "false", enterkeyhint: "go", placeholder: "XXXX-XXXX", "aria-label": "Kode keluarga",
  });
  const button = el("button", { class: "big green", type: "submit" }, "Buka");
  const form = el("form", { onsubmit: (event) => {
    event.preventDefault();
    const code = tidyCode(field.value);
    if (button.disabled) return;
    if (code.length !== CODE_LENGTH) {
      message.classList.add("error");
      message.textContent = `Kodenya ${CODE_LENGTH} huruf dan angka.`;
      return;
    }
    field.blur(); // closes the phone keyboard
    runButton(button, message, () => sync.find(code), (found) => {
      if (found.mustConfirm) return openReplace(sync, found, whenClosed);
      sync.join(found);
      if (button.isConnected) openFamilyCode(sync, null); // nothing to load, and nothing to choose
    });
  } }, field, message, button);
  open("Punya kode?", whenClosed,
    el("p", {}, "Tulis kode dari HP lain untuk melanjutkan permainan keluarga."), form);
}

// This phone has a game of its own. It must not go over the family's save, so there is only one way.
function openReplace(sync, found, whenClosed) {
  open("Ganti permainan?", whenClosed,
    el("p", {}, "Permainan di HP ini akan diganti dengan permainan keluarga."),
    copyCard("Di HP ini", found.here),
    copyCard("Permainan keluarga", found.online),
    el("button", { class: "big green", onclick: () => sync.join(found) }, "Ya, ganti"),
    el("button", { class: "big", onclick: closePanel }, "Batal"),
  );
}

// ---------- Choosing between two copies ----------

export function openChoice({ here, online, lost, choose }) {
  const pick = (isOnline) => () => { closePanel(); choose(isOnline); };
  const further = Math.sign(here.day - online.day);
  openPanel({ title: "Pilih permainan", picture: "icon-home", className: "family", canClose: false, waitSeconds: CONFIG.online.choiceDelay },
    el("p", {}, "Keluargamu juga bermain di HP lain. Mana yang mau dilanjutkan?"),
    copyCard("Di HP ini", here, further > 0),
    el("button", { class: "big green", onclick: pick(false) }, "Pakai yang di HP ini"),
    copyCard("Online", online, further < 0),
    el("button", { class: "big green", onclick: pick(true) }, "Pakai yang online"),
    lost && el("p", { class: "error" }, `${lost} sudah hilang di laut. Pilihan mana pun tidak bisa mengembalikannya.`),
  );
}

function copyCard(title, { name, day, money }, isFurther = false) {
  return el("div", { class: "copy-card" },
    el("small", {}, title, isFurther && " · paling jauh"),
    el("strong", {}, name),
    el("span", {}, `Hari ${day}`), el("span", {}, icon("icon-coin"), rupiah(money)),
  );
}
