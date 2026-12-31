// The green-bar minigame. The track goes from 0 (bottom) to 1 (top).
// Keep the bar over the fish: the meter fills. Lose the fish: it drains.
//
// Each fish has a style:
//   smooth   swims slowly from place to place
//   mixed    a bit of everything
//   sinker   likes the bottom
//   floater  likes the top
//   dart     waits, then makes big sudden jumps

export function newMinigame(fish, barSize, hasTreasure, random) {
  return {
    difficulty: fish.difficulty,
    style: fish.style,
    barSize,
    bar: 0, // the bottom edge of the bar
    barSpeed: 0,
    fish: 0.15,
    fishTarget: 0.3,
    secondsToNextMove: 0.6,
    progress: null, // set by the first step, because it comes from config
    seconds: 0,
    secondsOutside: 0,
    isInside: true,
    isMantap: true, // until the fish leaves the green bar for the first time
    treasure: hasTreasure ? { place: 0.3 + random() * 0.6, appearsAt: 1.5 + random() * 2, filled: 0, isTaken: false } : null,
    result: null, // "caught" or "escaped"
    leftover: 0,
  };
}

// Moves the game forward. Returns events: "treasure".
export function stepMinigame(game, isHolding, seconds, config, random) {
  const rules = config.minigame;
  const events = [];
  game.progress ??= rules.startProgress;

  // Cut the frame into small equal steps. The rest waits for the next frame.
  game.leftover += seconds;
  while (game.leftover >= rules.step && !game.result) {
    game.leftover -= rules.step;
    game.seconds += rules.step;
    moveBar(game, isHolding, rules);
    moveFish(game, rules, random);
    fillMeter(game, rules);
    if (fillTreasure(game, rules)) events.push("treasure");
  }
  return events;
}

function moveBar(game, isHolding, rules) {
  const push = isHolding ? rules.lift : -rules.gravity;
  const speed = game.barSpeed + push * rules.step;
  game.barSpeed = Math.max(-rules.maxBarSpeed, Math.min(rules.maxBarSpeed, speed));
  game.bar += game.barSpeed * rules.step;

  const top = 1 - game.barSize;
  if (game.bar <= 0) {
    game.bar = 0;
    // A small bounce feels alive, but tiny bounces would only make the bar shake.
    game.barSpeed = game.barSpeed < -0.25 ? -game.barSpeed * rules.bounce : 0;
  } else if (game.bar >= top) {
    game.bar = top;
    game.barSpeed = 0;
  }
}

function moveFish(game, rules, random) {
  const wild = game.difficulty / 100;
  game.secondsToNextMove -= rules.step;
  if (game.secondsToNextMove <= 0) {
    game.fishTarget = nextPlace(game, wild, rules, random);
    const pause = game.style === "dart" ? 1.5 : 1.1;
    game.secondsToNextMove = pause * (1.25 - wild * 0.75) * (0.6 + random() * 0.8);
  }

  const topSpeed = between(rules.fishSpeed, wild);
  const styleSpeed = { smooth: 0.8, dart: 1.35 }[game.style] ?? 1;
  const distance = game.fishTarget - game.fish;
  // Slow down close to the target, so the fish swims instead of sliding like a machine.
  const speed = Math.min(topSpeed * styleSpeed, Math.abs(distance) * 5);
  game.fish = clamp(game.fish + Math.sign(distance) * speed * rules.step, 0.03, 0.97);
}

function nextPlace(game, wild, rules, random) {
  const reach = between(rules.fishReach, wild) * (game.style === "dart" ? 1.3 : 1);
  let place = game.fish + (random() * 2 - 1) * reach;
  if (game.style === "sinker") place -= 0.07;
  if (game.style === "floater") place += 0.07;
  // At an edge, turn around. Otherwise many fish would just sit in the corner.
  if (place < 0.05) place = 0.05 + random() * 0.6;
  if (place > 0.95) place = 0.95 - random() * 0.6;
  return place;
}

function fillMeter(game, rules) {
  game.isInside = covers(game, game.fish);
  if (game.isInside) {
    game.progress += rules.fillPerSecond * rules.step;
  } else if (game.seconds > rules.graceSeconds) {
    game.secondsOutside += rules.step;
    game.isMantap = false;
    // Wild fish also pull harder, so mistakes cost more.
    game.progress -= between(rules.drainPerSecond, game.difficulty / 100) * rules.step;
  }
  if (game.progress >= 1) game.result = "caught";
  if (game.progress <= 0) game.result = "escaped";
  game.progress = clamp(game.progress, 0, 1);
}

function fillTreasure(game, rules) {
  const { treasure } = game;
  if (!treasure || treasure.isTaken || game.seconds < treasure.appearsAt) return false;
  const change = covers(game, treasure.place) ? 1 : -0.5;
  treasure.filled = clamp(treasure.filled + (change * rules.step) / rules.treasureSeconds, 0, 1);
  treasure.isTaken = treasure.filled >= 1;
  return treasure.isTaken;
}

// A little forgiving: touching the fish with the edge of the bar counts.
function covers(game, place) {
  return place >= game.bar - 0.02 && place <= game.bar + game.barSize + 0.02;
}

// `part` 0 gives the first number, 1 gives the second, and 0.5 the middle.
function between([first, second], part) {
  return first + (second - first) * part;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
