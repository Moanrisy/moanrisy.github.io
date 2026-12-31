// The things you like to look back at: fish collection, achievements and the family cemetery.
import { CONFIG } from "../config.js";
import { ACHIEVEMENTS } from "../data/achievements.js";
import { CAUSE_TEXTS } from "../data/cause-texts.js";
import { FISH, FISH_BY_ID } from "../data/fish.js";
import * as home from "../rules/home.js";
import { el, fishPicture, icon, rupiah, stars } from "./dom.js";
import { openPanel } from "./panel.js";

const SEASON_NAMES = { kemarau: "Kemarau", hujan: "Musim hujan" };
const TIME_NAMES = { pagi: "Pagi", siang: "Siang", malam: "Malam" };
const SIGN_NAMES = { gelembung: "gelembung", lompat: "ikan melompat", burung: "burung" };

// ---------- Collection ----------

export function openCollection(save, whenClosed) {
  const found = Object.keys(save.collection).length;
  openPanel({ title: `Koleksi ${found}/${FISH.length}`, picture: "icon-book", whenClosed },
    ...CONFIG.areas.flatMap((area) => [
      el("h3", {}, area.name),
      el("div", { class: "grid" }, FISH.filter((fish) => fish.area === area.id).map((fish) => {
        const entry = save.collection[fish.id];
        return el("button", {
          class: `cell ${entry ? "" : "unknown"}`,
          "aria-label": entry ? fish.name : "Ikan yang belum ditemukan",
          onclick: () => openFishPage(save, fish, whenClosed),
        }, fishPicture(fish.id), entry && stars(entry.quality), el("small", {}, entry ? fish.name : "???"));
      })),
    ]),
  );
}

// Unknown fish still show where and when to look. That turns the collection into a list of quests.
function openFishPage(save, fish, whenClosed) {
  const entry = save.collection[fish.id];
  const back = () => openCollection(save, whenClosed);
  openPanel({ title: entry ? fish.name : "???", picture: "icon-book", whenClosed: back },
    el("div", { class: `portrait-card ${entry ? "" : "unknown"}` }, fishPicture(fish.id)),
    entry
      ? el("p", {}, fish.fact)
      : el("p", {}, "Belum pernah tertangkap. Ini petunjuknya:"),
    el("dl", {},
      fact("Tempat", CONFIG.areas.find((area) => area.id === fish.area).name),
      fact("Waktu", listOf(fish.times, TIME_NAMES)),
      fact("Musim", listOf(fish.seasons, SEASON_NAMES)),
      fact("Cuaca", fish.weather.length > 1 ? "Apa saja" : { cerah: "Cerah", hujan: "Hujan" }[fish.weather[0]]),
      fact("Tanda", SIGN_NAMES[fish.sign]),
      entry && fact("Tertangkap", `${entry.count} kali`),
      entry && fact("Terbesar", `${entry.size} cm`),
      entry && fact(fish.isProtected ? "Hadiah" : "Harga", rupiah(fish.price)),
    ),
  );
}

function fact(name, value) {
  return el("div", {}, el("dt", {}, name), el("dd", {}, value));
}

function listOf(values, names) {
  return values.length === Object.keys(names).length ? "Kapan saja" : values.map((value) => names[value]).join(", ");
}

// ---------- Achievements ----------

export function openAchievements(save, whenClosed) {
  const done = Object.keys(save.achievements).length;
  openPanel({ title: `Prestasi ${done}/${ACHIEVEMENTS.length}`, picture: "icon-trophy", whenClosed },
    ...ACHIEVEMENTS.map((one) => {
      const isDone = Boolean(save.achievements[one.id]);
      const [have, need] = one.progress(save);
      const part = isDone ? 1 : Math.min(1, have / need);
      return el("div", { class: `row achievement ${isDone ? "done" : ""}` },
        icon(isDone ? "icon-trophy" : "icon-lock"),
        el("div", { class: "words" },
          el("strong", {}, one.name),
          el("small", {}, one.text),
          el("span", { class: "meter" }, el("i", { style: `width:${part * 100}%` })),
        ),
        el("small", { class: "prize" }, isDone ? "Selesai" : rupiah(one.prize)),
      );
    }),
  );
}

// ---------- Cemetery ----------

export function openCemetery(save, whenClosed) {
  openPanel({ title: "Makam Keluarga", picture: "icon-grave", whenClosed, className: "cemetery" },
    save.graves.length === 0
      ? el("p", { class: "empty" }, "Belum ada makam di sini. Semoga lautnya selalu ramah.")
      : el("p", {}, "Mereka yang pergi bersama laut."),
    ...[...save.graves].reverse().map((one) => el("div", { class: "grave" },
      icon("grave"),
      el("div", {},
        el("strong", {}, one.name),
        el("small", {}, `Generasi ke-${one.generation}`),
        el("small", {}, `${one.days} hari melaut, ${one.caught} ikan`),
        el("small", {}, (CAUSE_TEXTS[one.cause] ?? CAUSE_TEXTS.gas).grave),
        one.best && el("small", {}, `Terbaik: ${FISH_BY_ID[one.best.id].name}, ${one.best.size} cm`),
      ),
      one.best && fishPicture(one.best.id),
    )),
  );
}

// ---------- The fish box ----------

export function openBox(save, onSell, whenClosed) {
  const size = home.upgradeValue(save, "box", CONFIG);
  openPanel({ title: `Kotak Ikan ${save.hold.length}/${size}`, picture: "icon-box", whenClosed },
    save.hold.length === 0 && el("p", { class: "empty" }, "Kotaknya masih kosong. Ayo melaut!"),
    ...save.hold.map((fish) => el("div", { class: "row" },
      fishPicture(fish.id, "small"),
      el("div", { class: "words" }, el("strong", {}, FISH_BY_ID[fish.id].name, " ", stars(fish.quality)), el("small", {}, `${fish.size} cm`)),
      el("span", { class: "worth" }, rupiah(fish.price)),
    )),
    save.hold.length > 0 && onSell && el("button", { class: "big green sticky", onclick: onSell }, `Jual semua ${rupiah(home.holdValue(save))}`),
  );
}
