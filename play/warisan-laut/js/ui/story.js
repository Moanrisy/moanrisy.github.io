// Windows that tell you something happened: a catch, a lost fisher, or a short lesson.
import { CONFIG } from "../config.js";
import { CAUSE_TEXTS } from "../data/cause-texts.js";
import { FISH_BY_ID } from "../data/fish.js";
import { el, fishPicture, icon, rupiah, stars } from "./dom.js";
import { closePanel, openPanel } from "./panel.js";

export function openCatchCard(result, whenClosed) {
  const fish = FISH_BY_ID[result.id];
  const badges = [
    result.isNew && el("span", { class: "badge new" }, "Baru!"),
    result.isRecord && el("span", { class: "badge" }, "Rekor!"),
  ].filter(Boolean);
  const treasure = result.treasure && el("p", { class: "treasure" }, icon("chest"),
    result.treasure.kind === "money" ? `Harta! ${rupiah(result.treasure.amount)}` : `Harta! ${result.treasure.amount} Umpan Emas`);

  const panel = openPanel({ className: result.isMantap ? "catch mantap" : "catch", closeAnywhere: true, whenClosed, waitSeconds: CONFIG.fishing.resultDelay },
    el("div", { class: "rays" }, fishPicture(fish.id)),
    result.isMantap && el("p", { class: "mantap-text" }, "MANTAP!", el("small", {}, "+1 bintang")),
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
    el("p", {}, CAUSE_TEXTS[lost.cause]?.story ?? CAUSE_TEXTS.gas.story),
    el("p", {}, `${lost.days} hari melaut. ${lost.caught} ikan tertangkap.`),
    lost.best && el("p", {}, `Ikan terbaik: ${FISH_BY_ID[lost.best.id].name}, ${lost.best.size} cm.`),
    lost.fishLost > 0 && el("p", { class: "error" }, `${lost.fishLost} ikan di kotak ikut hilang.`),
    el("p", {}, lost.cause === "age"
      ? `Semua miliknya diwariskan, dan ada tabungan ${rupiah(CONFIG.oldAge.gift)} untuk anaknya.`
      : "Warga menemukan perahunya. Uang, alat, dan koleksi kini diwariskan."),
    el("button", { class: "big green", onclick: onNext }, "Teruskan warisan"),
  );
}

const LESSONS = {
  steer: ["icon-anchor", "Berlayar", ["Tahan jarimu di belakang perahu untuk maju. Di kiri belakang = belok kanan. Di kanan belakang = belok kiri.", "Cari gelembung, burung, atau ikan melompat, lalu turunkan jangkar.", "Bensin habis di laut = tamat. Garis putih di bensin = batas untuk pulang."]],
  fish: ["icon-hook", "Memancing", ["Tahan LEMPAR, lalu lepas. Makin lama ditahan, makin jauh.", "TURUN dan NAIK menggerakkan kail. Dekatkan ke bayangan ikan!", "Saat tanda seru muncul, cepat tekan SENTAK!"]],
  reel: ["icon-fish", "Tarik ikannya!", ["Tahan: kotak hijau naik. Lepas: turun.", "Jaga ikan di dalam kotak hijau sampai meterannya penuh.", "Ikan tidak pernah keluar? MANTAP! Kamu dapat bonus bintang."]],
  storm: ["icon-hujan", "Badai mengejar!", ["Kemudikan perahumu ke pelabuhan. Ikuti panah Rumah.", "Kalau sedang memancing, tekan Berlayar dulu.", "Angin mendorong perahumu, jadi bensin tidak berkurang."]],
  whirl: ["icon-anchor", "Pusaran air!", ["Airnya menarik perahumu ke tengah.", "Tahan jarimu di sisi pusaran. Perahu akan menjauh sampai kamu lolos."]],
  ship: ["icon-anchor", "Kapal besar!", ["Kapal itu lewat di jalur merah.", "Keluar dari jalurnya sebelum hitungan habis.", "Kalau sedang memancing, tekan Berlayar dulu."]],
  squid: ["icon-hook", "Ada yang besar di bawah...", ["Cumi raksasa sedang naik!", "Tekan Berlayar sebelum hitungan habis."]],
  leak: ["icon-tank", "Perahu bocor!", ["Tahan TIMBA untuk membuang air.", "Pulanglah. Di pelabuhan, perahu diperbaiki gratis.", "Kamu bisa menekan Pulang sambil menahan TIMBA."]],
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
