// All sound of the game, made with code (Web Audio), so there are no sound files to download.
// The tunes are written in music.js.
//
// The main idea: the game only says what it WANTS ("engine at 0.6", "music: sea"). We remember it in
// "wanted". A timer looks at it 20 times a second and moves the real sound there smoothly.
// So the game may call these functions in every frame, and even before the sound is allowed to start.
import { CHORDS, INSTRUMENTS, MOODS } from "./music.js";

// Loudness of each group. Music and background stay well below the effects.
const VOLUME = {
  master: 0.8,
  effects: 0.3,
  music: 0.085,
  engine: 0.07,
  reel: 0.06,
  ocean: 0.07,
  rain: 0.03,
};
const PART_LOUDNESS = { melody: 1, strum: 0.5, pad: 0.16, sparkle: 0.3 };
const TIMER_SECONDS = 0.05;
// Notes are planned a little early. The audio clock then plays them exactly on time,
// even if the game is busy for a moment and our timer is late.
const PLAN_AHEAD_SECONDS = 0.35;
const CROSSFADE_SECONDS = 1;
const STEPS_PER_BAR = 8;
const QUICKEST_REPEAT_SECONDS = 0.035; // the same effect twice in one frame would only be louder

// An effect is a list of layers that play together. There are three kinds of layer:
// - notes: a small tune. "gap" is the time between notes, "+" plays notes together, "." is a rest.
// - slide: one tone that moves from one pitch to another (in Hz).
// - noise: a "shhh" sound. The two numbers are its colour (in Hz): low is dull, high is sharp.
// "at" delays a layer. "quietMusic" lowers the music for some seconds so a fanfare can shine.
const EFFECTS = {
  "button": { layers: [{ notes: "E5", instrument: "kalimba", loudness: 0.8 }] },
  "start": { quietMusic: 1.2, layers: [
    { notes: "C4+G4 . C4+G4", gap: 0.2, instrument: "horn", loudness: 0.75 },
    { noise: [300, 900], seconds: 1.1, loudness: 0.8 },
  ] },
  "anchor": { layers: [
    // The quick notes are the chain, the noise is the anchor falling into the water.
    { notes: "E5 D5 C5 A4 G4", gap: 0.05, instrument: "pluck", loudness: 0.35 },
    { slide: [320, 90], at: 0.25, seconds: 0.35, loudness: 0.8 },
    { noise: [1600, 350], at: 0.28, seconds: 0.5, loudness: 1.8 },
  ] },
  "cast": { layers: [
    { noise: [700, 3500], seconds: 0.32, loudness: 1.7 },
    { slide: [420, 950], seconds: 0.3, loudness: 0.4 },
  ] },
  "plop": { layers: [
    { slide: [260, 640], seconds: 0.16, loudness: 1.2 },
    { noise: [1400, 500], at: 0.03, seconds: 0.18, loudness: 0.8 },
  ] },
  "bite": { quietMusic: 0.9, layers: [
    { notes: "A5 E6 A5 E6 . A5 E6", gap: 0.075, instrument: "alert", loudness: 1.3 },
    { slide: [240, 720], seconds: 0.16, loudness: 0.5 },
  ] },
  "hooked": { layers: [
    { notes: "G4 D5 G5", gap: 0.06, instrument: "alert", loudness: 0.9 },
    { noise: [2500, 900], seconds: 0.2, loudness: 1 },
  ] },
  "tick": { layers: [
    { noise: [3200, 2400], seconds: 0.03, loudness: 0.4 },
    { slide: [1250, 900], seconds: 0.03, loudness: 0.18 },
  ] },
  "caught": { quietMusic: 1.3, layers: [
    { notes: "C5 E5 G5 C6 . G5 C6+E6", gap: 0.1, instrument: "kalimba", loudness: 0.7 },
    { notes: "C4 . G4 . . . C4+E4+G4", gap: 0.1, instrument: "pluck", loudness: 0.45 },
  ] },
  "new-fish": { quietMusic: 2, layers: [
    { notes: "G4 C5 E5 G5 . E5 G5 C6 . . C6+E6+G6", gap: 0.1, instrument: "kalimba", loudness: 0.7 },
    { notes: "C4+G4 . . . . F4+A4 . . . . C4+E4+G4", gap: 0.1, instrument: "pluck", loudness: 0.45 },
    { notes: ". . . . . . . . . . . . G6 E6 C7", gap: 0.1, instrument: "saron", loudness: 0.25 },
  ] },
  "mantap": { quietMusic: 1.8, layers: [
    { notes: "C5+E5 . C5+E5 G5+C6 . . C6+E6+G6", gap: 0.09, instrument: "saron", loudness: 0.7 },
    { notes: "C4+G4 . . . . . C4+E4+G4", gap: 0.09, instrument: "horn", loudness: 0.45 },
  ] },
  "legendary": { quietMusic: 3.6, layers: [
    { notes: "A3+E4 . . F3+C4 . . G3+D4 . . . C4+E4+G4", gap: 0.16, instrument: "horn", loudness: 0.4 },
    { notes: "A4 C5 E5 A5 C6 . B5 D6 G5 B5 C6+E6+G6", gap: 0.16, instrument: "saron", loudness: 0.7 },
    { notes: "C6 E6 G6 C7 G6 E6 G6 C7", gap: 0.09, at: 1.75, instrument: "kalimba", loudness: 0.3 },
  ] },
  "escaped": { layers: [
    { notes: "E5 D5 B4 G4", gap: 0.13, instrument: "pluck", loudness: 0.7 },
    { noise: [1300, 400], at: 0.1, seconds: 0.45, loudness: 1 },
  ] },
  "treasure": { quietMusic: 1.4, layers: [
    { notes: "E5 G5 B5 E6 G6 B6 E7", gap: 0.08, instrument: "saron", loudness: 0.6 },
    { notes: "E4+B4 . . . . . E4+G4+B4", gap: 0.08, instrument: "pluck", loudness: 0.45 },
  ] },
  "coin": { layers: [{ notes: "B5 E6", gap: 0.07, instrument: "saron", loudness: 0.6 }] },
  "upgrade": { quietMusic: 1.2, layers: [
    { notes: "C5 D5 E5 G5 A5 C6", gap: 0.07, instrument: "saron", loudness: 0.6 },
    { slide: [260, 1040], seconds: 0.45, loudness: 0.3 },
  ] },
  "no": { layers: [{ notes: "E4 C4", gap: 0.11, instrument: "horn", loudness: 0.9 }] },
  "low-gas": { layers: [{ notes: "A4 E4 . A4 E4", gap: 0.17, instrument: "kalimba", loudness: 0.75 }] },
  "achievement": { quietMusic: 1.6, layers: [
    { notes: "G5 . G5 C6 . E6+G6", gap: 0.11, instrument: "saron", loudness: 0.65 },
    { notes: "E4+G4 . . C4+E4 . G4+C5", gap: 0.11, instrument: "horn", loudness: 0.35 },
  ] },
  "day-start": { layers: [{ notes: "G4 C5 D5 E5 . G5", gap: 0.13, instrument: "kalimba", loudness: 0.65 }] },
  "sleep": { layers: [{ notes: "G5 E5 D5 C5 . G4", gap: 0.22, instrument: "kalimba", loudness: 0.55 }] },
  "thunder": { quietMusic: 2, layers: [
    { noise: [900, 90], seconds: 1.8, loudness: 2.6 },
    { slide: [110, 38], seconds: 1.3, loudness: 1.1 },
    { noise: [300, 80], at: 0.5, seconds: 1.6, loudness: 1.8 },
  ] },
  "horn": { quietMusic: 2.5, layers: [
    { notes: "A3+E4 . . . A3+E4", gap: 0.4, instrument: "horn", loudness: 1.1 },
    { slide: [92, 86], seconds: 1.5, loudness: 0.9 },
  ] },
  "deep": { quietMusic: 2.5, layers: [
    { slide: [55, 120], seconds: 1.6, loudness: 1.3 },
    { noise: [200, 500], seconds: 1.5, loudness: 1.4 },
    { notes: "A4 . G4 . E4", gap: 0.3, instrument: "flute", loudness: 0.5 },
  ] },
  "crack": { layers: [
    { noise: [1800, 250], seconds: 0.3, loudness: 2.4 },
    { slide: [180, 60], seconds: 0.25, loudness: 1.2 },
  ] },
  "lost": { quietMusic: 3, layers: [
    { notes: "E5 . D5 C5 . A4 . . G4 . C5", gap: 0.2, instrument: "flute", loudness: 0.7 },
    { notes: "A3+E4 . . . . F3+C4 . . . . C4+E4", gap: 0.2, instrument: "pluck", loudness: 0.4 },
  ] },
  "splash": { layers: [
    { noise: [2600, 500], seconds: 0.45, loudness: 2.2 },
    { slide: [380, 140], seconds: 0.18, loudness: 0.8 },
  ] },
};

// ---- What the game wants ----

const wanted = { engine: 0, reel: false, rain: false, muted: false, mood: null };

export function setEngine(level) {
  wanted.engine = Math.min(1, Math.max(0, Number(level) || 0));
}

export function setReel(isOn) {
  wanted.reel = Boolean(isOn);
}

export function setRain(isOn) {
  wanted.rain = Boolean(isOn);
}

export function setMusic(mood) {
  wanted.mood = Object.keys(MOODS).includes(mood) ? mood : null;
}

export function setMuted(isMuted) {
  wanted.muted = Boolean(isMuted);
}

// ---- Starting the audio ----

let audio = null;
let mixer = null; // the volume knobs, see buildMixer
let hasGivenUp = false; // this device cannot make sound, so stop trying
let earlySound = null; // an effect asked for just before the audio woke up

// Phones block sound until the player touches the screen, and only count the moment
// the finger lifts. So we start (or wake) the audio there.
function wakeAudio() {
  if (hasGivenUp || document.hidden) return;
  try {
    if (!audio) {
      audio = new (window.AudioContext ?? window.webkitAudioContext)();
      mixer = buildMixer();
      audio.addEventListener("statechange", playEarlySound);
      setInterval(updateSound, TIMER_SECONDS * 1000);
    }
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch {
    hasGivenUp = true; // play silently
    mixer = null;
  }
}

// No sound while the player looks at another app. This also saves battery.
function pauseWhenHidden() {
  if (!mixer) return;
  if (document.hidden) audio.suspend().catch(() => {});
  else wakeAudio();
}

// The tests import this file in Node, where there is no window.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.addEventListener("pointerup", wakeAudio);
  window.addEventListener("touchend", wakeAudio); // for iPhones that do not accept "pointerup"
  window.addEventListener("keydown", wakeAudio);
  document.addEventListener("visibilitychange", pauseWhenHidden);
}

function isAwake() {
  return mixer !== null && audio.state === "running";
}

// ---- The mixer: every sound flows through these knobs to the speaker ----

function buildMixer() {
  // Two guards against crackling. The compressor turns loud moments down, but it needs a moment
  // to react. The ceiling after it catches the first peak.
  const master = makeKnob(makeCeiling(audio.destination));
  const limiter = audio.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.2;
  limiter.connect(master);

  const effects = makeKnob(limiter);
  effects.gain.value = VOLUME.effects;
  const music = makeKnob(limiter);
  const noise = makeNoise();

  const moods = {};
  for (const mood of Object.keys(MOODS)) {
    moods[mood] = { knob: makeKnob(music), nextStep: 0, nextStepTime: 0, silentAt: 0 };
  }
  return {
    limiter, master, effects, music, moods, noise,
    engine: makeEngine(limiter),
    reel: makeReel(limiter, noise),
    ocean: makeOcean(limiter, noise),
    rain: makeRain(limiter, noise),
  };
}

// A volume knob that starts at zero, so nothing pops when the audio begins.
function makeKnob(output) {
  const knob = audio.createGain();
  knob.gain.value = 0;
  knob.connect(output);
  return knob;
}

// Sound louder than 1 is cut off by the speaker, which crackles. This leaves normal sound (up to 0.6)
// exactly as it is, and gently bends anything louder so it never passes 0.95.
function makeCeiling(output) {
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const level = i / 512 - 1; // from -1 to 1
    const size = Math.abs(level);
    curve[i] = size <= 0.6 ? level : Math.sign(level) * (0.6 + 0.35 * Math.tanh((size - 0.6) / 0.35));
  }
  const ceiling = audio.createWaveShaper();
  ceiling.curve = curve;
  ceiling.connect(output);
  return ceiling;
}

function makeFilter(type, frequency, output) {
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.connect(output);
  return filter;
}

// A slow wave we do not hear directly. It moves a knob up and down around "middle".
function makeWobble(shape, timesPerSecond, middle, depth, output) {
  const knob = makeKnob(output);
  knob.gain.value = middle;
  const wave = audio.createOscillator();
  wave.type = shape;
  wave.frequency.value = timesPerSecond;
  const size = makeKnob(knob.gain);
  size.gain.value = depth;
  wave.connect(size);
  wave.start();
  return { knob, speed: wave.frequency };
}

// Random numbers sound like "shhh". One endless noise is shared by the sea, the rain and the reel.
function makeNoise() {
  const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

// A small diesel motor: a low buzz that goes "put-put-put". More gas = higher and faster.
function makeEngine(output) {
  const volume = makeKnob(output);
  const filter = makeFilter("lowpass", 420, volume);
  const putPut = makeWobble("sine", 9, 0.65, 0.35, filter);
  const buzz = audio.createOscillator();
  buzz.type = "sawtooth";
  buzz.connect(putPut.knob);
  buzz.start();
  return { volume, pitch: buzz.frequency, speed: putPut.speed };
}

function makeReel(output, noise) {
  const volume = makeKnob(output);
  const clicks = makeWobble("triangle", 17, 0.5, 0.5, volume);
  noise.connect(makeFilter("bandpass", 2600, clicks.knob));
  return volume;
}

function makeOcean(output, noise) {
  const volume = makeKnob(output);
  const swell = makeWobble("sine", 0.11, 0.6, 0.4, volume); // one wave rolls in every 9 seconds
  noise.connect(makeFilter("lowpass", 650, swell.knob));
  return volume;
}

function makeRain(output, noise) {
  const volume = makeKnob(output);
  const softTop = makeFilter("lowpass", 6000, volume);
  noise.connect(makeFilter("highpass", 1100, softTop));
  return volume;
}

// ---- The timer: moves the real sound to what the game wants ----

let musicQuietUntil = 0;
let playingMood = null;

function updateSound() {
  if (!isAwake()) return;
  const now = audio.currentTime;

  glide(mixer.master.gain, wanted.muted ? 0 : VOLUME.master, 0.08);
  glide(mixer.engine.volume.gain, wanted.engine > 0 ? VOLUME.engine * (0.4 + 0.6 * wanted.engine) : 0, 0.3);
  glide(mixer.engine.pitch, 62 + 48 * wanted.engine, 0.4);
  glide(mixer.engine.speed, 8 + 9 * wanted.engine, 0.4);
  glide(mixer.reel.gain, wanted.reel ? VOLUME.reel : 0, 0.1);
  glide(mixer.rain.gain, wanted.rain ? VOLUME.rain : 0, 1.5);
  glide(mixer.ocean.gain, VOLUME.ocean * (MOODS[wanted.mood]?.ocean ?? 0), 1.5);
  glide(mixer.music.gain, now < musicQuietUntil ? VOLUME.music * 0.3 : VOLUME.music, 0.3);

  if (wanted.mood !== playingMood) changeMood(now);
  for (const [name, player] of Object.entries(mixer.moods)) {
    if (name === playingMood || now < player.silentAt) planNotes(MOODS[name], player, now);
  }
}

// Move a knob to a value in about this many seconds. A sudden jump would make a click.
const goals = new Map();
function glide(knob, goal, seconds) {
  if (goals.get(knob) === goal) return; // already going there
  goals.set(knob, goal);
  knob.setTargetAtTime(goal, audio.currentTime, seconds / 4);
}

function changeMood(now) {
  const oldPlayer = mixer.moods[playingMood];
  if (oldPlayer) {
    glide(oldPlayer.knob.gain, 0, CROSSFADE_SECONDS);
    // Keep playing for a moment while it fades out.
    oldPlayer.silentAt = now + CROSSFADE_SECONDS * 1.5;
  }
  playingMood = wanted.mood;
  const newPlayer = mixer.moods[playingMood];
  if (!newPlayer) return;
  glide(newPlayer.knob.gain, 1, CROSSFADE_SECONDS);
  if (now >= newPlayer.silentAt) {
    // Continue near where this tune stopped last time. The player switches between sailing and
    // fishing a lot, and hearing the same first bars every time would get boring.
    newPlayer.nextStep -= newPlayer.nextStep % STEPS_PER_BAR;
    newPlayer.nextStepTime = now + 0.1;
  }
}

function planNotes(tune, player, now) {
  const stepSeconds = 60 / tune.beatsPerMinute / 2;
  // If the phone froze for a while, go on from now instead of playing all missed notes at once.
  if (player.nextStepTime < now) player.nextStepTime = now + 0.02;
  while (player.nextStepTime < now + PLAN_AHEAD_SECONDS) {
    playStep(tune, player);
    player.nextStep += 1;
    player.nextStepTime += stepSeconds;
  }
}

function playStep(tune, player) {
  const bar = Math.floor(player.nextStep / STEPS_PER_BAR);
  const step = player.nextStep % STEPS_PER_BAR;
  const chord = CHORDS[tune.chords[bar % tune.chords.length]];
  const play = (note, instrument, loudness) =>
    playNote(note, instrument, loudness, player.nextStepTime, player.knob);

  const melodyNote = tune.melody[bar % tune.melody.length].split(" ")[step];
  // Small random changes in loudness make it sound played by a person.
  const touch = 0.85 + Math.random() * 0.15;
  if (melodyNote !== ".") play(melodyNote, tune.melodyInstrument, PART_LOUDNESS.melody * touch);

  const strumNumber = tune.strum.split(" ")[step];
  if (strumNumber !== ".") play(chord[strumNumber - 1], "pluck", PART_LOUDNESS.strum * touch);

  const sparkleNote = tune.sparkle[bar % tune.sparkle.length].split(" ")[step];
  if (sparkleNote !== ".") play(sparkleNote, "saron", PART_LOUDNESS.sparkle);

  if (step === 0) for (const note of chord) play(note, "pad", PART_LOUDNESS.pad);
}

// ---- Effects ----

const lastPlayed = new Map();

export function playSound(name) {
  if (!Object.keys(EFFECTS).includes(name) || hasGivenUp || wanted.muted) return;
  if (!isAwake()) {
    // The very first tap also wakes the audio, which takes a moment. Remember its sound.
    earlySound = { name, time: Date.now() };
    return;
  }
  const now = audio.currentTime;
  if (now - (lastPlayed.get(name) ?? -1) < QUICKEST_REPEAT_SECONDS) return;
  lastPlayed.set(name, now);

  const effect = EFFECTS[name];
  if (effect.quietMusic) musicQuietUntil = Math.max(musicQuietUntil, now + effect.quietMusic);
  for (const layer of effect.layers) playLayer(layer, now + (layer.at ?? 0));
}

function playEarlySound() {
  if (!isAwake()) return;
  updateSound(); // turn the master volume up now, not at the next timer tick
  const isRecent = earlySound && Date.now() - earlySound.time < 500;
  if (isRecent) playSound(earlySound.name);
  earlySound = null;
}

function playLayer(layer, start) {
  if (layer.notes) {
    layer.notes.split(" ").forEach((together, index) => {
      if (together === ".") return;
      for (const note of together.split("+")) {
        playNote(note, layer.instrument, layer.loudness, start + index * (layer.gap ?? 0), mixer.effects);
      }
    });
  } else if (layer.slide) {
    const wave = audio.createOscillator();
    slidePitch(wave.frequency, layer.slide, start, layer.seconds);
    playShaped(wave, [], layer.loudness, 0.005, start, layer.seconds, mixer.effects);
  } else {
    const noise = audio.createBufferSource();
    noise.buffer = mixer.noise.buffer;
    noise.loop = true;
    const colour = audio.createBiquadFilter();
    colour.type = "bandpass";
    slidePitch(colour.frequency, layer.noise, start, layer.seconds);
    playShaped(noise, [colour], layer.loudness, Math.min(0.03, layer.seconds / 5), start, layer.seconds, mixer.effects);
  }
}

function slidePitch(knob, [from, to], start, seconds) {
  knob.setValueAtTime(from, start);
  knob.exponentialRampToValueAtTime(to, start + seconds);
}

// ---- Notes ----

function playNote(note, instrumentName, loudness, start, output) {
  const instrument = INSTRUMENTS[instrumentName];
  for (const { shape, times, loudness: waveLoudness, seconds } of instrument.waves) {
    const wave = audio.createOscillator();
    wave.type = shape;
    wave.frequency.value = pitchOf(note) * times;
    playShaped(wave, [], loudness * waveLoudness, instrument.attack, start, seconds, output);
  }
}

// Play a source with a quick rise and a long fade. Without them every note begins and ends with a click.
function playShaped(source, filters, loudness, attack, start, seconds, output) {
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(loudness, start + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  const chain = [source, ...filters, volume];
  chain.forEach((node, index) => node.connect(chain[index + 1] ?? output));
  source.start(start);
  source.stop(start + seconds);
  // Unplug finished notes, so the browser can throw them away and memory does not grow.
  source.onended = () => chain.forEach((node) => node.disconnect());
}

// "A4" is 440 Hz. Every octave up doubles the pitch, and an octave has 12 equal steps.
const STEPS_FROM_A = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
function pitchOf(note) {
  const octave = Number(note[1]);
  return 440 * 2 ** (octave - 4 + STEPS_FROM_A[note[0]] / 12);
}
