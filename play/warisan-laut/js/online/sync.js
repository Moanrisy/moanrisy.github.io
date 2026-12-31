// Keeps this phone and the online copy of the family the same.
//
// The save on the phone stays the real one: without internet the game works as always.
// Only moments in the harbour go online. A trip counts when it ends, so another phone
// continues from the last time in the harbour, and nobody can copy a half-finished trip.
//
// `link` is what this phone remembers about the online copy:
//   code   the family code, or null
//   known  copies that may be online now: first the last one we are sure about,
//          then the ones we sent without getting an answer. Each has an id and a fingerprint.
import { writeSave } from "../rules/save.js";
import { carryLoss, fingerprint, graveInOther, hasFamily, portable, readOnline, summary } from "./copies.js";

export const LINK_KEY = "warisan-laut-online";
export const COPIES_KEY = "warisan-laut-save-copies";
const PASSING_PROBLEMS = ["offline", "server", "busy"]; // these go away by themselves, so try again later

const realClock = {
  now: () => Date.now(),
  later: (action, milliseconds) => setTimeout(action, milliseconds),
  cancel: (timer) => clearTimeout(timer),
};

// `ask(question)` sends something to the server, see api.js.
// `game` answers and shows things:
//   isStopped()           true when another tab took over
//   canInterrupt(isSafe)  is this a good moment to change the screen?
//   showReplaced(isNew)   `save` was changed, draw everything again
//   showChoice(choice)    the player must choose a copy
//   showProblem()         something is wrong that will not go away by itself
export function newSync({ save, storage, config, ask, game, clock = realClock }) {
  const { online } = config;
  let link = readLink(storage);
  let timer = null;
  let timerEnds = Infinity;
  let isBusy = false; // one request at a time
  let isSettling = false; // the player has to choose first
  let mustLook = Boolean(link.code); // see if another phone saved something
  let failures = 0;
  let restUntil = 0;
  let lastAnswer = -Infinity;
  let problem = null;
  const listeners = new Set();

  const print = () => fingerprint(portable(save, config));
  const hasNews = () => print() !== link.known[0]?.print;
  const remember = () => write(storage, LINK_KEY, link);

  function changeStatus(newProblem) {
    const isNew = newProblem !== problem;
    problem = newProblem;
    if (isNew && problem && !PASSING_PROBLEMS.includes(problem)) game.showProblem();
    for (const listener of listeners) listener();
  }

  // ---------- When ----------

  // The game calls this after every normal save, so it must be cheap.
  function saved() {
    if (!link.code || save.screen === "sea" || isBusy || isSettling) return;
    // A loss goes at once: closing the page quickly must not keep it a secret.
    if (save.screen === "lost") plan(0);
    else plan(Math.max(online.groupSeconds * 1000, restUntil - clock.now()));
  }

  function plan(milliseconds) {
    const ends = clock.now() + milliseconds;
    if (timer !== null && timerEnds <= ends) return;
    clock.cancel(timer);
    timerEnds = ends;
    timer = clock.later(run, milliseconds);
  }

  function forgetPlan() {
    clock.cancel(timer);
    timer = null;
    timerEnds = Infinity;
  }

  // Also for "the internet is back" and "the page is being hidden": do now what was planned for later.
  function hurry() {
    if (timer !== null) return run();
  }

  function cameBack() {
    if (!link.code || clock.now() - lastAnswer < online.lookAgainSeconds * 1000) return;
    mustLook = true;
    plan(0);
  }

  // ---------- Requests ----------

  async function run() {
    forgetPlan();
    if (!link.code || isBusy || isSettling || game.isStopped()) return;
    if (!mustLook && (save.screen === "sea" || !hasNews())) return;
    const used = link;
    isBusy = true;
    try {
      await (mustLook ? look(used) : send(used));
    } catch (error) {
      if (link !== used || game.isStopped()) return;
      failed(error.message);
      return;
    } finally {
      isBusy = false;
    }
    if (!problem && link === used && hasNews()) saved(); // something changed while we were waiting
  }

  async function look(used) {
    const answer = await ask({ action: "load", code: used.code });
    if (link !== used || game.isStopped()) return;
    answered();
    mustLook = false;
    receive(answer);
  }

  async function send(used) {
    const content = portable(save, config);
    const mark = fingerprint(content);
    const seen = used.known.map(({ id }) => id);
    const last = used.known.at(-1);
    const id = last?.print === mark ? last.id : newId();
    if (id !== last?.id) {
      // If the list gets too long, keep the first one: without internet, that is still what is online.
      const [first, ...others] = [...used.known, { id, print: mark }];
      used.known = [first, ...others.slice(1 - online.mostKnown)];
    }
    remember(); // before sending: if the page closes now, we still recognise our own copy later
    let answer;
    try {
      answer = await ask({ action: "save", code: used.code, save: content, id, seen });
    } catch (error) {
      if (error.message !== "conflict" || link !== used || game.isStopped()) throw error;
      answered();
      settle(error.answer);
      return;
    }
    if (link !== used || game.isStopped()) return;
    if (answer.id !== id) throw new Error("server"); // not from our server
    answered();
    used.known = [{ id, print: mark }];
    confirmed();
  }

  function answered() {
    failures = 0;
    lastAnswer = clock.now();
    restUntil = lastAnswer + online.restSeconds * 1000;
  }

  function confirmed() {
    link.savedAt = clock.now();
    remember();
    changeStatus(null);
  }

  function failed(code) {
    changeStatus(code);
    if (!PASSING_PROBLEMS.includes(code)) return;
    failures++;
    const seconds = Math.min(online.longestRetry, online.firstRetry * 2 ** (failures - 1));
    restUntil = clock.now() + seconds * 1000;
    plan(seconds * 1000);
  }

  // ---------- Two copies ----------

  function receive(answer) {
    const place = link.known.findIndex(({ id }) => id === answer.id);
    if (place === -1) return settle(answer);
    link.known = link.known.slice(place); // everything before it is history
    if (hasNews()) {
      remember();
      changeStatus(null);
      if (save.screen !== "sea") plan(0);
    } else {
      confirmed();
    }
  }

  // Another phone saved something. If this phone has nothing of its own, just take it. Otherwise ask.
  function settle(answer) {
    const other = readOnline(answer.save, config);
    if (!other) return changeStatus("unreadable");
    const used = link;
    isSettling = true;
    changeStatus(null);

    const tryNow = () => {
      if (link !== used || game.isStopped()) { isSettling = false; return; }
      const isSame = fingerprint(portable(other, config)) === print();
      const isSafe = isSame || !hasNews();
      if (!isSame && !game.canInterrupt(isSafe)) return clock.later(tryNow, 500);
      if (isSame) {
        isSettling = false;
        link.known = [{ id: answer.id, print: print() }];
        confirmed();
      } else if (isSafe) {
        isSettling = false;
        take(answer.id, other);
      } else {
        game.showChoice({
          here: summary(save),
          online: summary(other),
          lost: (graveInOther(save, other) ?? graveInOther(other, save))?.name ?? null,
          choose(isOnline) {
            if (!isSettling || link !== used) return;
            isSettling = false;
            if (isOnline) take(answer.id, other);
            else keepThisPhone(answer.id, other);
          },
        });
      }
    };
    tryNow();
  }

  // `isFamily` is false when a phone with its own game opens the code of another family.
  function take(id, other, isFamily = true) {
    keepCopy(save);
    const old = structuredClone(save);
    Object.assign(save, structuredClone(other), { isMuted: save.isMuted });
    link.known = [{ id, print: print() }];
    if (isFamily) carryLoss(save, old);
    // First the save, then the link. The other way round, a page that closes in between
    // would send the old save over the new one.
    writeSave(storage, save);
    confirmed();
    game.showReplaced(true);
  }

  function keepThisPhone(id, other) {
    keepCopy(other);
    carryLoss(save, other);
    writeSave(storage, save);
    link.known = [{ id, print: null }]; // we have seen it, and we may save over it
    remember();
    game.showReplaced(false);
    if (save.screen !== "sea") plan(0);
  }

  // The copy that was not chosen stays on this phone, in case somebody chose wrong.
  function keepCopy(one) {
    if (!hasFamily(one)) return;
    const older = read(storage, COPIES_KEY);
    write(storage, COPIES_KEY, [{ keptAt: clock.now(), save: one }, ...(Array.isArray(older) ? older : [])].slice(0, online.copies));
  }

  // ---------- The family code ----------

  function useLink(newLink) {
    forgetPlan();
    link = newLink;
    isSettling = false;
    mustLook = false;
    failures = 0;
    problem = null;
    remember();
  }

  async function create() {
    const content = portable(save, config);
    const id = newId();
    const { code } = await ask({ action: "create", save: content, id });
    if (typeof code !== "string") throw new Error("server");
    if (game.isStopped()) return;
    useLink({ code, known: [{ id, print: fingerprint(content) }], savedAt: null });
    answered();
    confirmed();
  }

  // Looks what is behind a code, without changing anything yet.
  async function find(code) {
    const answer = await ask({ action: "load", code });
    const other = readOnline(answer.save, config);
    if (!other) throw new Error("unreadable");
    const isOwn = link.former?.code === fingerprint(code) && hasFamily(save);
    return { code, id: answer.id, other, isOwn, mustConfirm: !isOwn && hasFamily(save), here: summary(save), online: summary(other) };
  }

  function join({ code, id, other, isOwn }) {
    if (isOwn) {
      // This phone used the code before, so its save belongs to the family. Go on where we stopped.
      useLink({ code, known: link.former.known, savedAt: null });
      receive({ id, save: other });
      return;
    }
    useLink({ code, known: [], savedAt: null });
    answered();
    take(id, other, false);
  }

  // Remembers which copies we knew, but not the code itself: the phone may belong to somebody else.
  function leave() {
    useLink({ code: null, known: [], former: { code: fingerprint(link.code), known: link.known } });
    changeStatus(null);
  }

  return {
    start: () => { if (mustLook) plan(0); },
    saved, hurry, cameBack, create, find, join, leave,
    get code() { return link.code; },
    get status() { return { problem, savedAt: link.savedAt ?? null, isWaiting: hasNews() }; },
    listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}

function write(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* blocked or full: the game itself goes on */ }
}

function readLink(storage) {
  const old = read(storage, LINK_KEY);
  const known = (list) => (Array.isArray(list) ? list.filter((one) => typeof one?.id === "string") : []);
  return {
    code: typeof old?.code === "string" ? old.code : null,
    known: known(old?.known),
    savedAt: Number.isFinite(old?.savedAt) ? old.savedAt : null,
    ...(old?.former && { former: { code: old.former.code, known: known(old.former.known) } }),
  };
}
