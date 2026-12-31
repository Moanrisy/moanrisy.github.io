// Windows that tell you something happened: a catch, a lost fisher, or a short lesson.
import { CONFIG } from "../config.js";
import { FISH_BY_ID } from "../data/fish.js";
import { el, fishPicture, icon, rupiah, stars } from "./dom.js";
import { closePanel, openPanel } from "./panel.js";

export function openCatchCard(result, whenClosed) {
  const fish = FISH_BY_ID[result.id];
  const badges = [
    result.isNew && el("span", { class: "badge new" }, "Baru!"),
    result.isPerfect && el("span", { class: "badge perfect" }, "Sempurna!"),
    result.isRecord && el("span", { class: "badge" }, "Rekor!"),
  ].filter(Boolean);
  const treasure = result.treasure && el("p", { class: "treasure" }, icon("chest"),
    result.treasure.kind === "money" ? `Harta! ${rupiah(result.treasure.amount)}` : `Harta! ${result.treasure.amount} Umpan Emas`);

  const panel = openPanel({ className: "catch", closeAnywhere: true, whenClosed, waitSeconds: CONFIG.fishing.resultDelay },
    el("div", { class: "rays" }, fishPicture(fish.id)),
    badges.length > 0 && el("div", { class: "badges" }, badges),
    el("h2", {}, fish.name, " ", stars(result.quality)),
    el("p", { class: "facts" }, `${result.size} cm`, " · ", rupiah(result.price)),
    result.isProtected
      ? el("p", { class: "released" }, icon("icon-camera"), "Ikan ini dilindungi. Kamu memotretnya, melepasnya, dan mendapat hadiah dari peneliti!")
      : result.isNew && el("p", {}, fish.fact),
    treasure,
    el("button", { class: "tap" }, "Ketuk untuk lanjut"),
  );
  panel.querySelector(".tap").focus({ preventScroll: true }); // so Enter and Space work too
}

export function openLostStory(save, onNext) {
  const lost = save.graves.at(-1);
  openPanel({ className: "lost", canClose: false },
    icon("grave", "portrait"),
    el("h2", {}, `Selamat jalan, ${lost.name}`),
    el("p", {}, lost.cause === "storm"
      ? "Badai datang terlalu cepat, dan ombak besar menelan perahunya."
      : "Bensin habis di tengah laut, dan perahunya hanyut dibawa ombak."),
    el("p", {}, `${lost.days} hari melaut. ${lost.caught} ikan tertangkap.`),
    lost.best && el("p", {}, `Ikan terbaik: ${FISH_BY_ID[lost.best.id].name}, ${lost.best.size} cm.`),
    lost.fishLost > 0 && el("p", { class: "error" }, `${lost.fishLost} ikan di kotak ikut hilang.`),
    el("p", {}, "Warga menemukan perahunya. Uang, alat, dan koleksi kini diwariskan."),
    el("button", { class: "big green", onclick: onNext }, "Teruskan warisan"),
  );
}

const LESSONS = {
  sail: ["icon-anchor", "Berlayar", ["Tahan jarimu di laut. Perahu akan ke sana.", "Cari gelembung, burung, atau ikan melompat, lalu turunkan jangkar.", "Bensin habis di laut = tamat. Garis putih di bensin = batas untuk pulang."]],
  fish: ["icon-hook", "Memancing", ["Tahan LEMPAR, lalu lepas. Makin lama ditahan, makin jauh.", "TURUN dan NAIK menggerakkan kail. Dekatkan ke bayangan ikan!", "Saat tanda seru muncul, cepat tekan SENTAK!"]],
  reel: ["icon-fish", "Tarik ikannya!", ["Tahan: kotak hijau naik. Lepas: turun.", "Jaga ikan di dalam kotak hijau sampai meterannya penuh."]],
  storm: ["icon-hujan", "Badai mengejar!", ["Kemudikan perahumu ke pelabuhan. Ikuti panah Rumah.", "Kalau sedang memancing, tekan Berlayar dulu.", "Angin mendorong perahumu, jadi bensin tidak berkurang."]],
};

export function openLesson(save, id, whenClosed) {
  const [picture, title, lines] = LESSONS[id];
  // Only count it as seen after closing. Otherwise a reload would hide it forever.
  const understood = () => {
    save.hasSeenHelp[id] = true;
    whenClosed();
  };
  const panel = openPanel({ title, picture, whenClosed: understood, className: "lesson" },
    el("ul", {}, lines.map((text) => el("li", {}, text))),
    el("button", { class: "big green", onclick: closePanel }, "Siap!"),
  );
  panel.querySelector(".big").focus({ preventScroll: true });
}
