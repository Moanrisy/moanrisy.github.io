// The colours of the day. Everything outside uses these, so sky, sea and light always match.
import { TIMES, timeOfDay } from "../rules/calendar.js";
import { mix } from "./paint.js";

const LOOKS = {
  pagi: { top: "#7fc8ec", low: "#ffe3b8", shade: "#ff9a5c", darkness: 0.06 },
  siang: { top: "#4fb4ea", low: "#c4f0f5", shade: "#ffffff", darkness: 0 },
  sore: { top: "#6a5fb0", low: "#ff9d6b", shade: "#e0603a", darkness: 0.16 },
  malam: { top: "#141d4a", low: "#3a4a8c", shade: "#0d1440", darkness: 0.5 },
};

// Where is the day now? The end of "siang" slowly becomes a sunset, and then night.
export function dayLook(k, seconds, weather, config) {
  const time = timeOfDay(seconds, config);
  const part = (seconds % config.secondsPerTime) / config.secondsPerTime;
  let [from, to, blend] = [LOOKS[time], LOOKS[time], 0];
  if (time === "pagi") [to, blend] = [LOOKS.siang, part];
  if (time === "siang" && part > 0.5) [to, blend] = [LOOKS.sore, (part - 0.5) * 2];
  if (time === "malam") {
    const sinceSunset = seconds - config.secondsPerTime * (TIMES.length - 1);
    [from, to, blend] = [LOOKS.sore, LOOKS.malam, sinceSunset / 12];
  }
  blend = Math.max(0, Math.min(1, blend));

  const greyness = weather === "hujan" ? 0.55 : 0;
  return {
    top: mix(k, mix(k, from.top, to.top, blend), "#5b6b80", greyness),
    low: mix(k, mix(k, from.low, to.low, blend), "#9aa9b5", greyness),
    shade: mix(k, from.shade, to.shade, blend),
    darkness: from.darkness + (to.darkness - from.darkness) * blend + (weather === "hujan" ? 0.07 : 0),
    isNight: time === "malam" && blend > 0.6,
  };
}

// For scenes without a clock.
export function secondsAt(time, config) {
  return { pagi: 0.2, siang: 1.2, sore: 1.95, malam: 2.9 }[time] * config.secondsPerTime;
}
