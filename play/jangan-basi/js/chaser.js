// Draws the danger behind the car: the basi cloud while delivering, flies while picking up.
// `view.gap` is a smoothed copy of state.gap, so the chaser glides instead of jumping.
export function drawChaser(k, state, config, view) {
  // At the biggest gap the chaser would be below the screen, where you could not see it.
  // So we squeeze the distance: biggest gap = just visible, zero = touching the car.
  const carY = config.screenHeight * config.carScreenShare;
  const farthestY = config.screenHeight - 16;
  const nearestY = carY + 14;
  const share = Math.max(0, view.gap / config.chaser.maxGap);
  const y = nearestY + (farthestY - nearestY) * share;

  if (state.phase === "deliver") drawCloud(k, config, y);
  else drawFlies(k, config, y);
}

function drawCloud(k, config, y) {
  const time = k.time();
  // Two layers of puffs: dark behind, light in front.
  for (const [color, shift] of [["#6a8d1f", 0], ["#a7c93b", 8]]) {
    const paint = k.Color.fromHex(color);
    k.drawRect({ pos: k.vec2(0, y + shift + 8), width: config.screenWidth, height: config.screenHeight, color: paint });
    for (let i = 0; i <= 7; i++) {
      const wobble = Math.sin(time * 3 + i * 1.7 + shift) * 3;
      k.drawCircle({ pos: k.vec2(i * 26, y + shift + 8 + wobble), radius: 16, color: paint });
    }
  }
  // A sleepy, sick face, so it reads as a character and not only as smoke.
  const ink = k.Color.fromHex("#22223b");
  const middle = config.screenWidth / 2;
  for (const x of [middle - 14, middle + 14]) k.drawCircle({ pos: k.vec2(x, y + 11), radius: 3, color: ink });
  k.drawEllipse({ pos: k.vec2(middle, y + 19), radiusX: 6, radiusY: 3, color: ink });
}

function drawFlies(k, config, y) {
  const time = k.time();
  const ink = k.Color.fromHex("#22223b");
  k.drawRect({ pos: k.vec2(0, y + 6), width: config.screenWidth, height: config.screenHeight, color: ink, opacity: 0.35 });
  for (let i = 0; i < 26; i++) {
    // Different speeds for each fly, so the group does not move like one object.
    const x = ((i * 47) % config.screenWidth) + Math.sin(time * (5 + (i % 4)) + i) * 6;
    const flyY = y + 4 + (i % 5) * 13 + Math.cos(time * (6 + (i % 3)) + i * 2) * 4;
    const flap = 2 + Math.abs(Math.sin(time * 40 + i)) * 2;
    for (const wingX of [-3, 3]) {
      k.drawEllipse({ pos: k.vec2(x + wingX, flyY - 2), radiusX: 3, radiusY: flap, color: k.WHITE, opacity: 0.8 });
    }
    k.drawEllipse({ pos: k.vec2(x, flyY), radiusX: 3, radiusY: 4, color: ink });
    k.drawCircle({ pos: k.vec2(x, flyY - 4), radius: 1.8, color: k.Color.fromHex("#e63946") });
  }
}
