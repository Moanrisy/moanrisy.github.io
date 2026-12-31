// The tunes of the game, written as text so you can change a note and hear the result.
// This file only holds data. sound.js reads it and plays it. All tunes are original.
//
// How to read a tune:
// - A bar has 8 steps. "E4" plays a note, "." means "play nothing new, let the last note ring".
// - The number is the height: C5 is one octave (8 white keys) above C4.
// - All tunes only use the white piano keys, so moving from one tune to another never sounds wrong.

// An instrument is a few simple waves played together.
// "times" is how much higher a wave is than the note. Odd numbers like 2.76 sound like metal,
// which gives the soft gamelan colour. "seconds" is how long the wave takes to fade away.
export const INSTRUMENTS = {
  // Thumb piano: a round tone with a very short "tik" at the start.
  kalimba: {
    attack: 0.004,
    waves: [
      { shape: "sine", times: 1, loudness: 1, seconds: 1.3 },
      { shape: "triangle", times: 2, loudness: 0.18, seconds: 0.5 },
      { shape: "sine", times: 5.4, loudness: 0.1, seconds: 0.09 },
    ],
  },
  // Metal bar, like a small saron from a gamelan.
  saron: {
    attack: 0.005,
    waves: [
      { shape: "sine", times: 1, loudness: 1, seconds: 1.8 },
      { shape: "sine", times: 2.76, loudness: 0.16, seconds: 0.7 },
      { shape: "sine", times: 5.4, loudness: 0.05, seconds: 0.2 },
    ],
  },
  // Bamboo flute (suling): starts slowly, like a breath. Two almost equal waves make it shimmer.
  flute: {
    attack: 0.09,
    waves: [
      { shape: "sine", times: 1, loudness: 0.7, seconds: 2 },
      { shape: "triangle", times: 1.003, loudness: 0.35, seconds: 1.8 },
    ],
  },
  // Soft plucked string for the chords under the melody.
  pluck: {
    attack: 0.006,
    waves: [
      { shape: "triangle", times: 1, loudness: 0.8, seconds: 1 },
      { shape: "sine", times: 2, loudness: 0.2, seconds: 0.4 },
    ],
  },
  // Long, slow background chord.
  pad: {
    attack: 0.9,
    waves: [
      { shape: "triangle", times: 1, loudness: 0.5, seconds: 4.5 },
      { shape: "sine", times: 1.004, loudness: 0.5, seconds: 4.5 },
    ],
  },
  // Only for effects: a bright voice that is easy to hear on a small phone speaker.
  alert: {
    attack: 0.004,
    waves: [
      { shape: "square", times: 1, loudness: 0.45, seconds: 0.16 },
      { shape: "triangle", times: 1, loudness: 0.8, seconds: 0.28 },
    ],
  },
  // Only for effects: a small boat horn.
  horn: {
    attack: 0.04,
    waves: [
      { shape: "sawtooth", times: 1, loudness: 0.22, seconds: 0.6 },
      { shape: "triangle", times: 1.005, loudness: 0.8, seconds: 0.6 },
    ],
  },
};

// The four notes of each chord, from low to high. A strum picks them by number (1 to 4).
export const CHORDS = {
  C: ["C3", "E3", "G3", "C4"],
  Dm: ["D3", "F3", "A3", "D4"],
  Em: ["E3", "G3", "B3", "E4"],
  F: ["F3", "A3", "C4", "F4"],
  G: ["G3", "B3", "D4", "G4"],
  Am: ["A3", "C4", "E4", "A4"],
};

// Every mood has one melody bar for each chord.
// "sparkle" is a few high notes with their own number of bars (5 or 7). Because that number does not
// fit evenly in 16, the notes land in a new place on each repeat and the loop stays fresh for longer.
export const MOODS = {
  // Warm: at home in the village.
  home: {
    beatsPerMinute: 84,
    ocean: 0,
    melodyInstrument: "kalimba",
    strum: "1 . 3 . 2 . 3 .",
    chords: ["C", "Am", "F", "G", "C", "Am", "Dm", "G", "F", "C", "Dm", "Am", "F", "C", "G", "C"],
    melody: [
      "E4 . G4 . A4 . G4 .",
      "E4 . . D4 C4 . . .",
      "A4 . C5 . A4 . G4 .",
      "D4 . E4 . D4 . . .",
      "E4 . G4 . C5 . A4 .",
      "G4 . E4 . A4 . . .",
      "F4 . A4 . G4 . F4 .",
      "D4 . . . G4 . . .",
      "C5 . A4 . C5 . D5 .",
      "E5 . . D5 C5 . G4 .",
      "A4 . D5 . C5 . A4 .",
      "C5 . . . A4 . . .",
      "A4 . G4 . A4 . C5 .",
      "G4 . . E4 G4 . . .",
      "D4 . E4 . G4 . D4 .",
      "C4 . . . . . . .",
    ],
    sparkle: [
      ". . . . . . . .",
      ". . . . . G5 . A5",
      ". . . . . . . .",
      ". . . . . . . .",
      ". . . D6 . . . .",
      ". . . . . . . .",
      ". . . . . . G5 .",
    ],
  },

  // Breezy: driving the boat. The strum is off the beat, so it rocks like waves.
  sea: {
    beatsPerMinute: 96,
    ocean: 1,
    melodyInstrument: "flute",
    strum: "1 . 3 2 . 3 4 .",
    chords: ["F", "C", "G", "Am", "F", "C", "G", "G", "Dm", "Am", "F", "C", "F", "G", "Am", "C"],
    melody: [
      "C5 . . . A4 . C5 .",
      "G4 . . . . . E4 G4",
      "D5 . . . B4 . D5 .",
      "C5 . . . . . . .",
      "A4 . . . C5 . F5 .",
      "E5 . . . D5 . C5 .",
      "D5 . . . . . . .",
      "B4 . D5 . G4 . . .",
      "A4 . . . D5 . F5 .",
      "E5 . . . C5 . . .",
      "C5 . D5 . C5 . A4 .",
      "G4 . . . . . . .",
      "A4 . . . C5 . D5 .",
      "D5 . . . E5 . G5 .",
      "E5 . . . D5 . . .",
      "C5 . . . . . . .",
    ],
    sparkle: [
      ". . . . . . . .",
      ". . . . G5 . . D6",
      ". . . . . . . .",
      ". . A5 . . . . .",
      ". . . . . . . .",
    ],
  },

  // Sleepy: slow, with a lot of empty space.
  night: {
    beatsPerMinute: 60,
    ocean: 0.8,
    melodyInstrument: "saron",
    strum: "1 . . . 3 . . .",
    chords: ["Am", "F", "C", "G", "Am", "F", "C", "C", "F", "C", "Dm", "Am", "F", "G", "Am", "Am"],
    melody: [
      "E5 . . . . . D5 .",
      "C5 . . . A4 . . .",
      "G4 . . . . . . .",
      ". . B4 . D5 . . .",
      "C5 . . . . . E5 .",
      "A4 . . . . . . .",
      "G4 . . . E4 . . .",
      ". . . . . . . .",
      "A4 . . . C5 . . .",
      "E5 . . . . . . .",
      "D5 . . . A4 . . .",
      "C5 . . . . . . .",
      "A4 . . . . . C5 .",
      "B4 . . . G4 . . .",
      "A4 . . . . . . .",
      ". . . . . . . .",
    ],
    sparkle: [
      ". . . . . . . .",
      ". . . . . . . .",
      ". . . . . A5 . .",
      ". . . . . . . .",
      ". . . G5 . . . .",
    ],
  },

  // Relaxed, but something may happen. The melody stays close to E F G B C, which is near the
  // gamelan scale "pelog". The small step from E to F gives the light tension.
  fishing: {
    beatsPerMinute: 100,
    ocean: 0.8,
    melodyInstrument: "saron",
    strum: "1 . 2 3 . 2 4 3",
    chords: ["Em", "Em", "F", "F", "Em", "Em", "C", "C", "F", "F", "Em", "Em", "C", "F", "Em", "Em"],
    melody: [
      "E4 . . F4 . . E4 .",
      "B4 . . . G4 . . .",
      "C5 . . B4 . . C5 .",
      "F4 . . . . . . .",
      "E4 . . G4 . . B4 .",
      "C5 . B4 . G4 . . .",
      "E4 . . G4 . . E4 .",
      "C4 . . . . . . .",
      "F4 . . C5 . . B4 .",
      "C5 . . . F4 . . .",
      "B4 . . E5 . . B4 .",
      "G4 . . . . . . .",
      "C5 . . B4 . . G4 .",
      "F4 . . G4 F4 . . .",
      "E4 . . F4 . . E4 .",
      "E4 . . . . . . .",
    ],
    sparkle: [
      ". . . . . . . .",
      ". . . . . . . E5",
      ". . . . . . . .",
      ". . . . G5 . . .",
      ". . . . . . . .",
      ". . . . . . . .",
      ". . B5 . . . . .",
    ],
  },

  // Sad at first. The last bars move to C major and climb up: the child will go on.
  lost: {
    beatsPerMinute: 58,
    ocean: 0,
    melodyInstrument: "flute",
    strum: "1 . 2 . 3 . 2 .",
    chords: ["Am", "Em", "F", "C", "Dm", "Am", "F", "G", "Am", "Em", "F", "C", "F", "G", "C", "C"],
    melody: [
      "A4 . . . C5 . . .",
      "B4 . . . G4 . . .",
      "A4 . . . . . G4 .",
      "E4 . . . . . . .",
      "F4 . . . A4 . . .",
      "E4 . . . C5 . . .",
      "A4 . . . . . . .",
      "G4 . . . B4 . . .",
      "C5 . . . E5 . . .",
      "D5 . . . B4 . . .",
      "C5 . . . . . A4 .",
      "G4 . . . . . . .",
      "A4 . . . C5 . . .",
      "D5 . . . . . B4 .",
      "C5 . . . . . . .",
      ". . . . E5 . G5 .",
    ],
    sparkle: [". . . . . . . ."],
  },
};
