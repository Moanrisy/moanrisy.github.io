import { rowToY } from "./road.js";

// Draws the delivery car. `fromX` is where the car was before the last tap.
export function drawCar(k, state, config, view) {
  // 0 = the hop just started, 1 = the car has arrived.
  const progress = Math.min(view.secondsSinceTap / config.hopSeconds, 1);
  const targetX = config.laneX[state.side];
  const x = view.fromX + (targetX - view.fromX) * progress;
  const y = rowToY(state.rowIndex, view.cameraRow, config);

  // Leaning into the turn makes a very fast move easier to see.
  const lean = (1 - progress) * Math.sign(targetX - view.fromX) * 18;
  const crashed = state.lost === "crash";

  const ink = k.Color.fromHex("#22223b");
  const outline = { width: 1.5, color: ink };

  k.pushTransform();
  k.pushTranslate(x, y);
  k.pushRotate(crashed ? 25 : lean);

  // Wheels first, so the body covers part of them.
  for (const wheelX of [-12, 12]) {
    for (const wheelY of [-9, 10]) {
      k.drawRect({ pos: k.vec2(wheelX, wheelY), width: 5, height: 9, radius: 2, anchor: "center", color: ink });
    }
  }
  // Body, windscreen, and the food box with a green leaf.
  k.drawRect({ pos: k.vec2(0, 0), width: 23, height: 34, radius: 5, anchor: "center", color: k.WHITE, outline });
  k.drawRect({ pos: k.vec2(0, -9), width: 17, height: 7, radius: 2, anchor: "center", color: k.Color.fromHex("#8fd3ff"), outline });
  k.drawRect({ pos: k.vec2(0, 6), width: 17, height: 16, radius: 2, anchor: "center", color: k.Color.fromHex("#ffb703"), outline });
  k.drawEllipse({ pos: k.vec2(0, 6), radiusX: 5, radiusY: 3, angle: -35, color: k.Color.fromHex("#2d9d4b") });
  k.popTransform();
}
