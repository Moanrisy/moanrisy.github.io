// Simple instruments, used by the music and by the losing sounds.
// `time` is the moment to play, on the audio clock.

export function playTone(audio, output, shape, pitch, time, seconds, volume) {
  const tone = audio.createOscillator();
  tone.type = shape;
  tone.frequency.value = pitch;
  tone.connect(fadingVolume(audio, output, time, seconds, volume));
  tone.start(time);
  tone.stop(time + seconds);
}

// A drum skin: the pitch falls very fast.
export function playDrum(audio, output, fromPitch, toPitch, time, seconds, volume) {
  const tone = audio.createOscillator();
  tone.frequency.setValueAtTime(fromPitch, time);
  tone.frequency.exponentialRampToValueAtTime(toPitch, time + seconds);
  tone.connect(fadingVolume(audio, output, time, seconds, volume));
  tone.start(time);
  tone.stop(time + seconds);
}

// Random noise, short and high, sounds like rice in a shaker.
let noise = null;
export function playNoise(audio, output, time, seconds, volume, lowestPitch = 6000) {
  if (noise?.sampleRate !== audio.sampleRate) {
    noise = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = audio.createBufferSource();
  source.buffer = noise;
  const onlyHigh = audio.createBiquadFilter();
  onlyHigh.type = "highpass";
  onlyHigh.frequency.value = lowestPitch;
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

// One tone that slides through several pitches, like a voice. `points` is a list of [second, pitch].
// `shake` makes the voice tremble: [times per second, how far in pitch].
export function playSlide(audio, output, shape, points, time, volume, shake) {
  const seconds = points.at(-1)[0];
  const tone = audio.createOscillator();
  tone.type = shape;
  tone.frequency.setValueAtTime(points[0][1], time);
  for (const [second, pitch] of points.slice(1)) tone.frequency.linearRampToValueAtTime(pitch, time + second);

  if (shake) {
    const [speed, distance] = shake;
    const tremble = audio.createOscillator();
    const amount = audio.createGain();
    tremble.frequency.value = speed;
    amount.gain.value = distance;
    tremble.connect(amount).connect(tone.frequency);
    tremble.start(time);
    tremble.stop(time + seconds);
  }

  const loudness = audio.createGain();
  loudness.gain.setValueAtTime(0.0001, time);
  loudness.gain.linearRampToValueAtTime(volume, time + 0.02);
  loudness.gain.setValueAtTime(volume, time + seconds * 0.7);
  loudness.gain.linearRampToValueAtTime(0.0001, time + seconds);
  tone.connect(loudness).connect(output);
  tone.start(time);
  tone.stop(time + seconds);
}
