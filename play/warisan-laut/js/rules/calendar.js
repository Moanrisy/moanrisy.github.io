// Time of day, seasons and weather.
export const TIMES = ["pagi", "siang", "malam"];
export const SEASONS = ["kemarau", "hujan"];

export function timeOfDay(tripSeconds, config) {
  const index = Math.floor(tripSeconds / config.secondsPerTime);
  return TIMES[Math.min(index, TIMES.length - 1)]; // it stays night until you sleep
}

export function seasonOf(day, config) {
  return SEASONS[Math.floor((day - 1) / config.daysPerSeason) % SEASONS.length];
}

export function rollWeather(day, config, random) {
  return random() < config.rainChance[seasonOf(day, config)] ? "hujan" : "cerah";
}
