// Short square-wave blips, made in code. Silent until turned on.
let ctx;
export const sound = { on: false };

const NOTES = { move: [[330, 0]], section: [[262, 0], [392, 0.05]], open: [[392, 0], [523, 0.07], [784, 0.14]], back: [[392, 0], [262, 0.07]] };

export function blip(name) {
  if (!sound.on) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    for (const [freq, delay] of NOTES[name]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + delay;
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  } catch { /* no audio here: carry on silently */ }
}
