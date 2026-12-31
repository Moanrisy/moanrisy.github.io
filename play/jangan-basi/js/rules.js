// The rules of the game. Nothing here draws or makes sound, so the rules can be tested without a screen.
// Functions change `state` and return a list of events, such as ["hop", "school-reached"].
// Other files use the events to play sounds and show effects.

// ---------- Starting ----------

export function newGame(config, random) {
  const state = {
    day: 1,
    phase: "deliver", // "deliver" or "pickup"
    rows: [],
    previousRows: [], // the last phase's road, so it stays visible behind the car
    rowsBefore: 0, // rows driven in earlier phases
    rowIndex: 0,
    side: "left",
    started: false, // the chaser waits only before the very first tap of the game
    lost: null, // null, "crash" or "caught"
    gap: config.chaser.maxGap, // rows between the car and the chaser
    missStreak: 0, // schools missed in a row
    served: [], // schools that received food today
    target: 0,
    phasePortions: 0,
    totalPortions: 0,
  };
  startPhase(state, "deliver", config, random);
  return state;
}

export function startPhase(state, phase, config, random) {
  // Pickup visits only the schools that got food: no food, no dirty ompreng.
  const schools = phase === "pickup" ? state.served : makeSchools(state.day, config, random);
  if (phase === "deliver") state.served = [];

  state.phase = phase;
  state.rowsBefore += Math.max(0, state.rows.length - 1);
  state.previousRows = state.rows;
  state.rows = makeRows(schools, state.day, config, random);
  state.target = schools.reduce((sum, school) => sum + school.portions, 0);
  state.phasePortions = 0;
  state.rowIndex = 0;
  // `gap`, `missStreak` and `started` stay as they are: the chaser never pauses between phases.
}

// ---------- Making a day ----------

export function makeSchools(day, config, random) {
  const { schools, portions } = config;
  const randomSide = () => (random() < 0.5 ? "left" : "right");

  // Day 1 is always the same size, so new players learn on an easy day.
  if (day === 1) {
    return Array.from({ length: schools.firstDay }, () => ({ side: randomSide(), portions: portions.firstDay }));
  }

  // The most schools possible grows each day. The number stays random, so some days feel lighter.
  const mostToday = Math.min(schools.max, schools.min + day);
  const count = randomWhole(schools.min, mostToday, random);
  return Array.from({ length: count }, () => ({
    side: randomSide(),
    portions: randomWhole(portions.min / portions.step, portions.max / portions.step, random) * portions.step,
  }));
}

export function makeRows(schools, day, config, random) {
  const chance = obstacleChanceFor(day, config);
  const rows = [{ school: null, obstacle: null }]; // row 0 is where the car is waiting

  for (const school of schools) {
    // One row more or less each time, so players cannot count steps to the next school.
    const distance = config.rowsBetweenSchools + randomWhole(-1, 1, random);
    for (let step = 1; step <= distance; step++) {
      const rowSchool = step === distance ? school : null;
      let obstacle = null;
      if (rows.length >= config.safeStartRows && random() < chance) {
        // Each row has at most one obstacle, and never in the school's lane.
        // This is what makes every row possible to survive.
        if (rowSchool) obstacle = otherSide(rowSchool.side);
        else obstacle = random() < 0.5 ? "left" : "right";
      }
      rows.push({ school: rowSchool, obstacle });
    }
  }
  return rows;
}

// ---------- Playing ----------

export function tap(state, side, config, random) {
  if (state.lost) return [];
  state.started = true;
  state.side = side;
  state.rowIndex += 1;
  const row = state.rows[state.rowIndex];

  if (row.obstacle === side) {
    state.lost = "crash";
    return ["crash"];
  }

  const events = ["hop"];
  state.gap += 1;
  if (row.school) events.push(visitSchool(state, row.school, config));

  // Without this limit, a fast player could miss every school and still escape.
  const { maxGap, missPenalty } = config.chaser;
  state.gap = Math.min(state.gap, maxGap - state.missStreak * missPenalty);
  if (state.gap <= 0) {
    state.lost = "caught";
    return [...events, "caught"];
  }

  const phaseFinished = state.rowIndex === state.rows.length - 1;
  if (phaseFinished) events.push(startNextPhase(state, config, random));
  return events;
}

function visitSchool(state, school, config) {
  if (state.side !== school.side) {
    state.missStreak += 1;
    state.gap -= config.chaser.missPenalty;
    return "school-missed";
  }
  state.missStreak = 0;
  state.gap += config.chaser.reachBonus;
  state.phasePortions += school.portions;
  if (state.phase === "deliver") {
    state.totalPortions += school.portions;
    state.served.push(school);
  }
  return "school-reached";
}

function startNextPhase(state, config, random) {
  if (state.phase === "deliver") {
    startPhase(state, "pickup", config, random);
    return "pickup-start";
  }
  state.day += 1;
  startPhase(state, "deliver", config, random);
  return "day-start";
}

// Called on every frame. `seconds` is the time since the last frame.
export function tick(state, seconds, config) {
  if (state.lost || !state.started) return [];
  // If you switch apps and come back, one "frame" can last minutes.
  // Counting only a short time stops the chaser from catching you while you were away.
  const time = Math.min(seconds, config.longestFrame);
  state.gap -= chaserSpeedFor(state.day, config) * time;
  if (state.gap > 0) return [];
  state.lost = "caught";
  return ["caught"];
}

// Why did the game end? `obstacle` is the name of the thing in the van's lane.
export function loseReason(state, obstacle) {
  if (state.lost === "crash") return obstacle;
  if (state.lost === "caught") return state.phase === "deliver" ? "cloud" : "flies";
  return null;
}

// A short wait, so a fast extra tap does not skip the game-over screen.
export function canRestart(secondsSincePanel, config) {
  return secondsSincePanel >= config.restartDelay;
}

// ---------- Difficulty ----------

export function obstacleChanceFor(day, config) {
  const { start, perDay, max } = config.obstacleChance;
  return Math.min(max, start + (day - 1) * perDay);
}

export function chaserSpeedFor(day, config) {
  const { startSpeed, speedPerDay, maxSpeed } = config.chaser;
  return Math.min(maxSpeed, startSpeed + (day - 1) * speedPerDay);
}

// Delivery and pickup use the same day, so they always have the same weather.
export function weatherFor(day, config) {
  return config.weather[(day - 1) % config.weather.length];
}

// ---------- Small helpers ----------

export function sideFromX(x, width) {
  return x < width / 2 ? "left" : "right";
}

function otherSide(side) {
  return side === "left" ? "right" : "left";
}

// A random whole number from min to max. Both ends are possible.
function randomWhole(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}
