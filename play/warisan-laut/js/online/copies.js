// Compares and combines two saves of the same family: the one on this phone and the one online.
import { loseFisher } from "../rules/home.js";
import { repairSave } from "../rules/save.js";

// What we send. repairSave also puts everything in a fixed order, so equal saves give equal text.
export function portable(save, config) {
  const { isMuted, ...rest } = repairSave(save, config); // sound belongs to the phone, not to the family
  return rest;
}

// A short number for a long text, to see if something changed. Not a secret, so it may be simple.
// (The browser's own crypto.subtle does not work on http, where we test.)
export function fingerprint(value) {
  const text = JSON.stringify(value);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16);
}

// Repairs what the server sent. Gives null if there is no family in it, because repairSave
// turns anything it cannot read into a new game, and that must never replace a real one.
export function readOnline(data, config) {
  if (data?.version !== 1) return null;
  const save = repairSave(data, config);
  return hasFamily(save) ? save : null;
}

export function hasFamily(save) {
  return Boolean(save.fisher) || save.graves.length > 0;
}

const isAlive = (save) => Boolean(save.fisher) && ["home", "sea"].includes(save.screen);

// The grave of a fisher who still lives in `save`, but was lost in the `other` copy.
export function graveInOther(save, other) {
  if (!isAlive(save)) return null;
  const { name, generation } = save.fisher;
  return other.graves.find((grave) => grave.name === name && grave.generation === generation) ?? null;
}

// Choosing a copy must not bring a lost fisher back. Otherwise a second phone would make the sea harmless.
export function carryLoss(save, other) {
  const grave = graveInOther(save, other);
  if (grave) loseFisher(save, grave.cause ?? "gas");
  return Boolean(grave);
}

export function summary(save) {
  return {
    name: isAlive(save) ? save.fisher.name : `Penerus ${save.graves.at(-1)?.name ?? "keluarga"}`,
    day: save.day,
    money: save.money,
  };
}
