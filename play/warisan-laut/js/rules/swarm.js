// The fish you see as shadows. They are real: the shadow that takes the hook is the fish you catch.
//
// Places in the water are parts from 0 to 1:
//   far    0 = next to the boat, 1 = the longest throw
//   depth  0 = the surface, 1 = the sea floor
export function newSwarm(count, pickFish, config, random) {
  return Array.from({ length: count }, () => newShadow(pickFish(), config, random));
}

export function newShadow(fish, config, random) {
  const rules = config.swarm;
  // Rare fish live farther away and deeper. That is why a long throw is worth it.
  const rareness = 1 - Math.min(100, fish.chance) / 100;
  const around = (value) => clamp(value + (random() * 2 - 1) * rules.scatter, 0.08, 0.95);
  const home = around(0.15 + rareness * 0.7);
  return {
    fishId: fish.id,
    home, // it swims left and right around this place
    far: home,
    depth: around(0.25 + rareness * 0.6),
    direction: random() < 0.5 ? -1 : 1,
    speed: rules.swimSpeed * (0.6 + random() * 0.8),
    isCurious: false,
  };
}

// Moves every shadow. Returns the one that reached the hook, or null.
// `hook` is null when there is no hook in the water. `appeal` is how much they like the bait.
export function moveSwarm(swarm, hook, appeal, seconds, config) {
  const rules = config.swarm;
  let guest = hook && swarm.find((one) => one.isCurious);
  if (guest && gapTo(guest, hook) > rules.sight * 1.6) guest = null; // the hook was pulled away
  if (hook && !guest) guest = closestTo(swarm, hook, sightAfter(hook.seconds, config));

  for (const one of swarm) {
    one.isCurious = one === guest;
    if (!one.isCurious) {
      swim(one, seconds, rules);
      continue;
    }
    const gap = gapTo(one, hook);
    const step = rules.biteSpeed * appeal * seconds;
    if (gap <= step + 0.01) return one;
    one.direction = hook.far > one.far ? 1 : -1;
    one.far += ((hook.far - one.far) / gap) * step;
    one.depth += ((hook.depth - one.depth) / gap) * step;
  }
  return null;
}

// The longer the bait hangs there, the farther its smell travels. So waiting always works too, only slower.
function sightAfter(seconds, config) {
  return config.swarm.sight * (1 + seconds * config.swarm.smellPerSecond);
}

function swim(one, seconds, rules) {
  one.far += one.direction * one.speed * seconds;
  if (one.far > one.home + rules.roam) one.direction = -1;
  if (one.far < Math.max(0.03, one.home - rules.roam)) one.direction = 1;
}

function closestTo(swarm, hook, sight) {
  let best = null;
  for (const one of swarm) {
    if (gapTo(one, hook) < Math.min(sight, best ? gapTo(best, hook) : Infinity)) best = one;
  }
  return best;
}

function gapTo(one, hook) {
  return Math.hypot(one.far - hook.far, one.depth - hook.depth);
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
