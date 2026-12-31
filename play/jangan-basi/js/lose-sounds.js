// One sound for each way to lose. The times match the pictures in lose-scene.js.
// Phone speakers can hardly play low notes, so every sound also has something above 500 Hz.
import { playTone, playDrum, playNoise, playSlide } from "./instruments.js";

export const LOSE_SOUNDS = {
  // "MRRAOW!" and three scratches.
  cat(audio, out, t) {
    playSlide(audio, out, "sawtooth", [[0, 420], [0.12, 980], [0.3, 860], [0.5, 520]], t, 0.2, [28, 45]);
    playSlide(audio, out, "triangle", [[0, 840], [0.12, 1900], [0.3, 1700], [0.5, 1000]], t, 0.12);
    for (const swipe of [0.6, 0.85, 1.1]) {
      playNoise(audio, out, t + swipe, 0.16, 0.5, 2500);
      playSlide(audio, out, "sawtooth", [[0, 2400], [0.12, 700]], t + swipe, 0.09);
    }
    playSlide(audio, out, "triangle", [[0, 700], [0.1, 1150], [0.28, 800]], t + 1.5, 0.22); // a small, proud "meow"
  },
  // "Bok, bok, bo-KAAAK!", a landing, "bok", and an egg.
  chicken(audio, out, t) {
    for (const cluck of [0, 0.11]) playSlide(audio, out, "square", [[0, 620], [0.04, 900], [0.09, 560]], t + cluck, 0.14);
    playSlide(audio, out, "square", [[0, 700], [0.08, 1450], [0.3, 1250], [0.42, 750]], t + 0.22, 0.16, [22, 70]);
    playDrum(audio, out, 600, 160, t + 0.75, 0.14, 0.35);
    playSlide(audio, out, "square", [[0, 620], [0.05, 880], [0.12, 540]], t + 0.95, 0.12);
    playSlide(audio, out, "sine", [[0, 420], [0.1, 1300]], t + 1.12, 0.32); // pop: the egg is out
    playNoise(audio, out, t + 1.42, 0.2, 0.35, 900); // splat
    playSlide(audio, out, "sine", [[0, 900], [0.16, 260]], t + 1.42, 0.3);
  },
  // A long fall, a bang far below, and a wheel that jumps out.
  hole(audio, out, t) {
    playSlide(audio, out, "triangle", [[0, 1700], [0.8, 420]], t + 0.1, 0.24, [9, 25]);
    playDrum(audio, out, 700, 90, t + 0.95, 0.3, 0.36);
    playNoise(audio, out, t + 0.95, 0.3, 0.3, 700);
    playWheel(audio, out, t);
  },
  mud(audio, out, t) {
    playSlide(audio, out, "triangle", [[0, 1300], [0.55, 420]], t + 0.1, 0.22, [9, 25]);
    playNoise(audio, out, t + 0.65, 0.4, 0.45, 600); // splash
    for (const [bubble, pitch] of [[0.75, 500], [0.88, 720], [1.0, 600], [1.12, 900]])
      playSlide(audio, out, "sine", [[0, pitch], [0.08, pitch * 1.9]], t + bubble, 0.24);
    playWheel(audio, out, t);
  },
  // Metal and wood fall, then the cone lands: "tok!"
  roadworks(audio, out, t) {
    for (const pitch of [880, 1330, 2090]) playTone(audio, out, "square", pitch, t, 0.4, 0.09);
    for (const [clatter, pitch] of [[0.16, 1100], [0.27, 800], [0.36, 1250], [0.43, 950]])
      playTone(audio, out, "triangle", pitch, t + clatter, 0.07, 0.25);
    playNoise(audio, out, t, 0.3, 0.3, 1500);
    playSlide(audio, out, "sine", [[0, 600], [0.18, 1200], [0.35, 700]], t + 0.45, 0.16); // the cone flies
    playTone(audio, out, "square", 1050, t + 0.85, 0.06, 0.25);
    playSlide(audio, out, "triangle", [[0, 700], [0.5, 640]], t + 0.9, 0.2, [16, 90]); // it wobbles
  },
  // Gulp, three bites, and a big burp.
  cloud(audio, out, t) {
    playSlide(audio, out, "sine", [[0, 500], [0.12, 1100], [0.32, 260]], t + 0.15, 0.4);
    for (const bite of [0.6, 0.8, 1.0]) {
      playNoise(audio, out, t + bite, 0.09, 0.4, 1200);
      playSlide(audio, out, "square", [[0, 760], [0.07, 420]], t + bite, 0.12);
    }
    playSlide(audio, out, "sawtooth", [[0, 230], [0.12, 330], [0.45, 190]], t + 1.3, 0.34, [31, 60]);
    playSlide(audio, out, "square", [[0, 690], [0.12, 900], [0.45, 560]], t + 1.3, 0.09, [31, 160]);
  },
  // Buzzing that goes up and away, and a last little "ting".
  flies(audio, out, t) {
    playSlide(audio, out, "sawtooth", [[0, 420], [0.5, 520], [1.5, 1250]], t, 0.13, [34, 60]);
    playSlide(audio, out, "sawtooth", [[0, 560], [0.5, 640], [1.5, 1420]], t, 0.09, [27, 80]);
    playSlide(audio, out, "sine", [[0, 500], [0.9, 1900]], t + 0.55, 0.2);
    playTone(audio, out, "sine", 2100, t + 1.55, 0.3, 0.25);
  },
};

function playWheel(audio, out, t) {
  playSlide(audio, out, "sine", [[0, 380], [0.18, 1150]], t + 1.15, 0.32); // boing
  for (const [bounce, volume] of [[1.5, 0.3], [1.65, 0.2], [1.74, 0.12]]) playTone(audio, out, "triangle", 760, t + bounce, 0.06, volume);
}
