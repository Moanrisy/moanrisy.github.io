// The game's music, made with code. The tunes are original, so there is no licence to worry about.
//
// How it works: time is cut into small steps, 16 steps in one bar. On every frame we plan the
// steps of the next moment, and the browser plays them at exactly the right time.

const TEMPO = { start: 116, perDay: 5, max: 160 }; // beats per minute; 4 steps are one beat
const PLAN_AHEAD = 0.3; // seconds. Longer than one slow frame, so the music never stumbles.
const STEPS_PER_BAR = 16;
const DANGER_GAP = 2; // rows. The chaser is this close: a fast ticking joins the music.

// Five notes with small and big jumps, similar to a gamelan. In semitones above the lowest note.
const SCALE = [0, 4, 5, 7, 11];
const LOWEST_NOTE = 261.6; // C

// Each character is one step: a digit is a note of the scale (5 is note 0, one octave higher),
// "." is silence and "x" is a drum hit. Change them and listen to what happens!
const SONGS = {
  // Morning: happy and busy, on the way to the schools.
  deliver: {
    melody: [
      "5.45.34.5.7.543.", "3.23.12.3.5.321.", "5.45.76.5.8.765.", "3.45.43.1.2.0...",
      "0.1.2.3.3.2.3...", "2.3.4.5.5.4.5...", "7.6.5.4.5.4.3...", "4.3.2.1.0...3.4.",
    ],
    bass: [0, 0, 5, 0, 0, 7, 5, 7], // one low note for each bar, in semitones
    bassRhythm: "x..x..x.x..x..x.",
    lowDrum: "x.....x.x.....x.",
    highDrum: "..x.x..x..x.x.xx",
    shaker: "x.x.x.x.x.x.x.x.",
  },
  // Afternoon: fewer notes and lower, as if you are sneaking past the flies.
  pickup: {
    melody: [
      "0..0..1.2..2..1.", "0..0..4.3..2..1.", "2..2..3.4..4..3.", "5..4..3.2.1.0...",
      "3..3..4.5..4..3.", "2..2..3.1..0..1.", "0.1.2...2.3.4...", "4..3..1.0.......",
    ],
    bass: [0, 0, 5, 7, 0, 5, 0, 7],
    bassRhythm: "x...x...x...x.x.",
    lowDrum: "x.......x..x....",
    highDrum: "....x.......x.x.",
    shaker: "..x...x...x...x.",
  },
};

const player = { step: 0, nextTime: 0, song: null };

// Call this on every frame. `audio` is null while sound is off or not allowed yet.
export function updateMusic(audio, output, state) {
  if (!audio || !state.started || state.lost) {
    player.song = null; // the next game starts at the beginning of the tune
    return;
  }
  if (player.song !== state.phase) {
    player.song = state.phase;
    player.step = 0;
    player.nextTime = Math.max(player.nextTime, audio.currentTime + 0.05);
  }
  // After a pause, continue from now. Without this, all missed notes would play at once.
  if (player.nextTime < audio.currentTime) player.nextTime = audio.currentTime + 0.05;

  while (player.nextTime < audio.currentTime + PLAN_AHEAD) {
    playStep(audio, output, SONGS[state.phase], player.step, player.nextTime, state.gap < DANGER_GAP);
    player.nextTime += secondsPerStep(state.day);
    player.step += 1;
  }
}

export function secondsPerStep(day) {
  const tempo = Math.min(TEMPO.max, TEMPO.start + (day - 1) * TEMPO.perDay);
  return 60 / tempo / 4;
}

export function playStep(audio, output, song, step, time, isDanger) {
  const bar = Math.floor(step / STEPS_PER_BAR) % song.melody.length;
  const i = step % STEPS_PER_BAR;
  const isHit = (rhythm) => rhythm[i] === "x";

  const note = song.melody[bar][i];
  if (note !== ".") playBell(audio, output, noteToPitch(Number(note)), time);
  if (isHit(song.bassRhythm)) {
    // The bass jumps between its note and the same note one octave higher, which makes it bounce.
    const octave = i % 8 === 6 ? 2 : 1;
    playTone(audio, output, "triangle", (LOWEST_NOTE / 4) * semitones(song.bass[bar]) * octave, time, 0.16, 0.2);
  }
  if (isHit(song.lowDrum)) playDrum(audio, output, 150, 55, time, 0.16, 0.26);
  if (isHit(song.highDrum)) playDrum(audio, output, 420, 260, time, 0.06, 0.1);
  if (isHit(song.shaker)) playNoise(audio, output, time, 0.03, 0.035);
  if (isDanger) playTone(audio, output, "square", i % 4 === 0 ? 1320 : 990, time, 0.03, 0.025);
}

// ---------- Instruments ----------

const semitones = (count) => 2 ** (count / 12);

function noteToPitch(note) {
  const octave = Math.floor(note / SCALE.length);
  return LOWEST_NOTE * 2 ** octave * semitones(SCALE[note % SCALE.length]);
}

// A metal bar, like on a gamelan: one clear tone, and a higher one that fades quickly.
function playBell(audio, output, pitch, time) {
  playTone(audio, output, "sine", pitch * 2, time, 0.34, 0.16);
  playTone(audio, output, "triangle", pitch, time, 0.22, 0.1);
  playTone(audio, output, "sine", pitch * 5.4, time, 0.07, 0.03);
}

function playTone(audio, output, shape, pitch, time, seconds, volume) {
  const tone = audio.createOscillator();
  tone.type = shape;
  tone.frequency.value = pitch;
  tone.connect(fadingVolume(audio, output, time, seconds, volume));
  tone.start(time);
  tone.stop(time + seconds);
}

// A drum skin: the pitch falls very fast.
function playDrum(audio, output, fromPitch, toPitch, time, seconds, volume) {
  const tone = audio.createOscillator();
  tone.frequency.setValueAtTime(fromPitch, time);
  tone.frequency.exponentialRampToValueAtTime(toPitch, time + seconds);
  tone.connect(fadingVolume(audio, output, time, seconds, volume));
  tone.start(time);
  tone.stop(time + seconds);
}

// Random noise, short and high, sounds like rice in a shaker.
let noise = null;
function playNoise(audio, output, time, seconds, volume) {
  if (noise?.sampleRate !== audio.sampleRate) {
    noise = audio.createBuffer(1, audio.sampleRate * 0.1, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = audio.createBufferSource();
  source.buffer = noise;
  const onlyHigh = audio.createBiquadFilter();
  onlyHigh.type = "highpass";
  onlyHigh.frequency.value = 6000;
  source.connect(onlyHigh).connect(fadingVolume(audio, output, time, seconds, volume));
  source.start(time);
  source.stop(time + seconds);
}

function fadingVolume(audio, output, time, seconds, volume) {
  const fade = audio.createGain();
  // A tiny rise at the start prevents a click.
  fade.gain.setValueAtTime(0.0001, time);
  fade.gain.linearRampToValueAtTime(volume, time + 0.005);
  fade.gain.exponentialRampToValueAtTime(0.0001, time + seconds);
  fade.connect(output);
  return fade;
}

export { SONGS };
