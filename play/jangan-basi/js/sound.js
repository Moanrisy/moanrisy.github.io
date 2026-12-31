import { LOSE_SOUNDS } from "./lose-sounds.js";

// Short sounds made with code, so there are no sound files to download.
// Each note is [pitch, start time in seconds, wave shape]. A higher pitch number sounds higher.
const NOTES = {
  "hop": [[300, 0, "triangle"]],
  "school-reached": [[523, 0, "square"], [784, 0.07, "square"]],
  "school-missed": [[220, 0, "square"], [165, 0.09, "square"]],
  "pickup-start": [[392, 0, "square"], [523, 0.09, "square"], [659, 0.18, "square"]],
  "day-start": [[523, 0, "square"], [659, 0.09, "square"], [784, 0.18, "square"], [1047, 0.27, "square"]],
};
const VOLUME = 0.06;
const NOTE_SECONDS = 0.12;

let audio = null;
let output = null; // everything goes through here, so one number can silence the game
let musicOutput = null; // the music has its own volume, so it can stop at once
let loseOutput = null;
let isOn = true;

// Phones block sound until the player touches the screen, and only count the moment
// the finger lifts. So we start (or wake) the audio there.
function wakeAudio() {
  try {
    if (!audio) {
      audio = new AudioContext();
      output = audio.createGain();
      output.gain.value = isOn ? 1 : 0;
      output.connect(audio.destination);
      musicOutput = audio.createGain();
      musicOutput.connect(output);
    }
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch { /* no audio on this device: play silently */ }
}
window.addEventListener("pointerup", wakeAudio);
window.addEventListener("touchend", wakeAudio); // for iPhones that do not accept "pointerup"
window.addEventListener("keydown", wakeAudio);

export function setSoundOn(on) {
  isOn = on;
  if (output) output.gain.value = on ? 1 : 0;
}

// For music.js. The audio is null when nothing can or should be heard.
export function getSpeaker() {
  return { audio: isOn && audio?.state === "running" ? audio : null, output: musicOutput };
}

export function playSound(event) {
  if (!isOn || audio?.state !== "running" || !NOTES[event]) return;
  for (const [pitch, delay, shape] of NOTES[event]) {
    const start = audio.currentTime + delay;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.type = shape;
    note.frequency.value = pitch;
    // Fade out instead of stopping suddenly, because a sudden stop makes a click.
    volume.gain.setValueAtTime(VOLUME, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_SECONDS);
    note.connect(volume).connect(output);
    note.start(start);
    note.stop(start + NOTE_SECONDS);
  }
}

// `reason` is a name such as "cat" or "cloud", see loseReason() in rules.js.
export function playLoseSound(reason) {
  stopLoseSound();
  if (!isOn || audio?.state !== "running") return;
  loseOutput = audio.createGain();
  loseOutput.connect(output);
  LOSE_SOUNDS[reason](audio, loseOutput, audio.currentTime + 0.03);
}

// For players who skip the animation.
export function stopLoseSound() {
  loseOutput?.disconnect();
  loseOutput = null;
}
