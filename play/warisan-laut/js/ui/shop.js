import { CONFIG } from "../config.js";
import { BAIT_TEXTS, UPGRADE_TEXTS } from "../data/shop-texts.js";
import * as home from "../rules/home.js";
import { el, icon, rupiah } from "./dom.js";
import { openPanel } from "./panel.js";

// `actions.bought(didWork, sound)` plays sounds and saves. Then the shop is drawn again with new prices.
export function openShop(save, actions) {
  const content = el("div");
  const buy = (rule, sound) => () => {
    actions.bought(rule(), sound);
    draw();
  };

  function draw() {
    const gas = home.gasOffer(save, CONFIG);
    const isFull = gas.litersNeeded === 0;
    content.replaceChildren(
      el("p", { class: "money" }, icon("icon-coin"), rupiah(save.money)),
      el("h3", {}, "Bensin"),
      row({
        picture: "icon-gas",
        name: "Isi bensin",
        text: `${liters(save.gas)} dari ${liters(home.upgradeValue(save, "tank", CONFIG))} liter`,
        button: isFull ? "Penuh" : gas.liters > 0 ? `+${gas.liters} L ${rupiah(gas.price)}` : rupiah(CONFIG.gas.pricePerLiter),
        isDone: isFull,
        isTooExpensive: gas.liters === 0,
        onclick: buy(() => home.buyGas(save, CONFIG), "coin"),
      }),
      el("h3", {}, "Umpan"),
      ...Object.keys(CONFIG.baits).map((id) => {
        const price = home.baitPackPrice(id, CONFIG);
        const isBagFull = save.bait[id] + CONFIG.baits[id].pack > CONFIG.mostBait;
        return row({
          picture: `icon-bait-${id}`,
          name: `${BAIT_TEXTS[id].name} (${save.bait[id]})`,
          text: BAIT_TEXTS[id].text,
          button: isBagFull ? "Penuh" : `+${CONFIG.baits[id].pack} ${rupiah(price)}`,
          isDone: isBagFull,
          isTooExpensive: save.money < price,
          onclick: buy(() => home.buyBait(save, id, CONFIG), "coin"),
        });
      }),
      el("h3", {}, "Peningkatan"),
      ...Object.keys(CONFIG.upgrades).map((id) => {
        const price = home.upgradePrice(save, id, CONFIG);
        return row({
          picture: `icon-${id}`,
          name: UPGRADE_TEXTS[id].names[Math.min(3, save.upgrades[id] + 1)], // what you will get, not what you have
          text: UPGRADE_TEXTS[id].text,
          level: save.upgrades[id],
          button: price === null ? "Terbaik" : rupiah(price),
          isDone: price === null,
          isTooExpensive: price !== null && save.money < price,
          onclick: buy(() => home.buyUpgrade(save, id, CONFIG), "upgrade"),
        });
      }),
    );
  }

  draw();
  openPanel({ title: "Toko", picture: "icon-shop", whenClosed: actions.closed }, content);
}

function row({ picture, name, text, level, button, isDone, isTooExpensive, onclick }) {
  return el("div", { class: "row" },
    icon(picture),
    el("div", { class: "words" },
      el("strong", {}, name),
      el("small", {}, text),
      level !== undefined && el("span", { class: "level", role: "img", "aria-label": `Tingkat ${level} dari 3` },
        [1, 2, 3].map((step) => el("i", { class: step <= level ? "on" : "" }))),
    ),
    el("button", { class: `price ${isTooExpensive ? "too-expensive" : "green"}`, disabled: isDone, onclick }, button),
  );
}

function liters(units) {
  return (units / CONFIG.gas.unitsPerLiter).toLocaleString("id-ID", { maximumFractionDigits: 1 });
}
