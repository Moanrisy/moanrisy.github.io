// The buttons and the leaderboard window. These are normal HTML, because typing a name needs the phone's keyboard.
import { fetchScores, sendScore, earnsPlace } from "./leaderboard.js";
import { loadSettings, saveSettings } from "./storage.js";

const MESSAGES = {
  "name-blocked": "Nama itu tidak boleh dipakai. Coba nama lain, ya.",
  "name-format": "Pakai 2 sampai 12 huruf atau angka, paling banyak 4 angka.",
  "busy": "Papan skor sedang ramai. Coba lagi.",
  "offline": "Papan skor tidak bisa dibuka. Cek internetmu.",
};
const OTHER_PROBLEM = "Ada masalah. Coba lagi nanti.";

const find = (id) => document.getElementById(id);

export function setUpMenu({ storage, onSoundChange, onRestart }) {
  const settings = loadSettings(storage);
  let scores = null; // null until the server has answered
  let score = null; // the finished game's score, while it can still be saved
  let myName = null; // marks your own row after saving

  // ---------- Sound ----------

  function showSound() {
    onSoundChange(settings.isSoundOn);
    find("toggle-sound").textContent = settings.isSoundOn ? "Suara: nyala" : "Suara: mati";
  }
  find("toggle-sound").addEventListener("click", () => {
    settings.isSoundOn = !settings.isSoundOn;
    saveSettings(storage, settings);
    showSound();
  });

  // ---------- The leaderboard window ----------

  async function openBoard() {
    find("board").hidden = false;
    find("save-score").hidden = !score;
    if (score) {
      find("my-score").textContent = score.portions;
      find("player-name").value = settings.name;
    }
    showScores();
    showMessage(scores ? "" : "Memuat...");
    find("close-board").focus();
    try {
      scores = await fetchScores();
      showScores();
      showMessage(scores.length ? "" : "Belum ada skor. Jadilah yang pertama!");
    } catch (problem) {
      showProblem(problem);
    }
  }

  function closeBoard() {
    find("board").hidden = true;
    document.activeElement?.blur(); // closes the phone's keyboard
  }

  function showScores() {
    find("scores").replaceChildren(...(scores ?? []).map(({ name, day, portions }, index) => {
      const row = document.createElement("li");
      if (name === myName) row.className = "mine";
      // textContent shows a name as plain text, so a name can never run code on this page.
      for (const [part, text] of [["place", index + 1], ["name", name], ["points", portions]]) {
        const cell = document.createElement("span");
        cell.className = part;
        cell.textContent = text;
        row.append(cell);
      }
      const dayText = document.createElement("span");
      dayText.className = "day";
      dayText.textContent = ` hari ${day}`;
      row.lastChild.append(dayText);
      return row;
    }));
  }

  function showMessage(text, isProblem = false) {
    find("board-message").textContent = text;
    find("board-message").classList.toggle("problem", isProblem);
  }
  const showProblem = ({ message }) => showMessage(MESSAGES[message] ?? OTHER_PROBLEM, true);

  find("save-score").addEventListener("submit", async (event) => {
    event.preventDefault(); // without this, the browser would reload the page
    const saveButton = find("save-score").querySelector("button");
    const name = find("player-name").value.trim().replace(/ +/g, " ");
    saveButton.disabled = true; // a double tap must not send twice
    showMessage("Menyimpan...");
    try {
      const answer = await sendScore({ name, ...score });
      scores = answer.scores;
      score = null;
      myName = scores[answer.rank - 1]?.name ?? null;
      settings.name = name;
      saveSettings(storage, settings);
      find("save-score").hidden = true;
      showSaveOffer();
      find("player-name").blur();
      showScores();
      showMessage(answer.rank ? `Hebat! Kamu di peringkat ${answer.rank}.` : "Skormu belum masuk 20 besar.");
      find("scores").querySelector(".mine")?.scrollIntoView({ block: "nearest" });
    } catch (problem) {
      showProblem(problem);
    }
    saveButton.disabled = false;
  });

  find("open-board").addEventListener("click", openBoard);
  find("offer-save").addEventListener("click", openBoard);
  find("offer-restart").addEventListener("click", onRestart);
  find("close-board").addEventListener("click", closeBoard);
  window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeBoard(); });

  // ---------- Every frame ----------

  let shown = ""; // what the buttons show now. Changing HTML is slow, so we only do it when needed.
  // Gives back true while the player can still save the score.
  function update(state, canRestart) {
    const isTitle = state.day === 1 && state.phase === "deliver" && !state.started;
    // After losing, the buttons wait as long as the restart does, so a fast tap cannot hit them by accident.
    const now = isTitle ? "title" : canRestart ? "lost" : "playing";
    if (now === shown) return Boolean(score);
    shown = now;

    const finished = { day: state.day, portions: state.totalPortions };
    score = now === "lost" && earnsPlace(scores, finished) ? finished : null;
    if (now === "playing") myName = null;
    find("menu").hidden = now === "playing";
    showSaveOffer();
    return Boolean(score);
  }

  function showSaveOffer() {
    find("save-offer").hidden = !score;
    if (score) find("offer-save").focus(); // so Enter works on a keyboard
  }

  // Read the list early, so we know at the end of a game if the score earns a place.
  fetchScores().then((list) => { scores = list; }, () => {});
  showSound();
  return { update };
}
