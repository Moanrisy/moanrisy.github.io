// Draws the road, schools and obstacles.

const COLOR = {
  ink: "#22223b", road: "#5c6078", line: "#f2e9e4", stop: "#ffd166", done: "#8bd17c",
  wall: "#fff3d6", roof: "#e4572e", flag: "#e63946", tree: "#3f9142", trunk: "#8a5a34",
  hole: "#2b2d42", holeEdge: "#80849c", chicken: "#ffffff", beak: "#f77f00", ompreng: "#cfd8dc",
};

// Where a row is on the screen. Rows further ahead are higher up, so y gets smaller.
export function rowToY(row, cameraRow, config) {
  return config.screenHeight * config.carScreenShare - (row - cameraRow) * config.rowHeight;
}

export function drawRoad(k, state, config, view) {
  const { cameraRow } = view;
  const paint = (name) => k.Color.fromHex(COLOR[name]);
  const left = config.laneX.left - 27;
  const right = config.laneX.right + 27;
  const middle = config.screenWidth / 2;

  k.drawRect({ pos: k.vec2(left, 0), width: right - left, height: config.screenHeight, color: paint("road") });
  for (const x of [left, right - 2]) {
    k.drawRect({ pos: k.vec2(x, 0), width: 2, height: config.screenHeight, color: paint("line") });
  }

  // Only draw rows that are on the screen, plus a little extra at both ends.
  const rowsAhead = (config.screenHeight * config.carScreenShare) / config.rowHeight;
  const rowsBehind = config.screenHeight / config.rowHeight - rowsAhead;
  const last = Math.ceil(cameraRow + rowsAhead) + 1;
  const first = Math.floor(cameraRow - rowsBehind) - 1;

  for (let i = last; i >= first; i--) {
    const y = rowToY(i, cameraRow, config);
    k.drawRect({ pos: k.vec2(middle, y), width: 3, height: 16, anchor: "center", color: paint("line"), opacity: 0.6 });

    const { row, number } = findRow(state, i);
    drawRoadside(k, config, paint, row, number, y);
    if (row?.school) drawSchool(k, config, paint, state, row.school, y, i);
    if (row?.obstacle) drawObstacle(k, paint, config.laneX[row.obstacle], y, number);
  }
}

// Row 0 is the last row of the phase before, so rows at or below 0 come from the old road.
// `number` keeps counting across phases, so a row's tree or chicken never changes.
function findRow(state, i) {
  const row = i > 0 ? state.rows[i] : state.previousRows[state.previousRows.length - 1 + i];
  return { row, number: state.rowsBefore + i };
}

function drawRoadside(k, config, paint, row, number, y) {
  for (const side of ["left", "right"]) {
    const wantsTree = Math.abs(number * 7 + (side === "left" ? 0 : 3)) % 4 === 0;
    if (!wantsTree || row?.school?.side === side) continue;
    const x = side === "left" ? 15 : config.screenWidth - 15;
    k.drawRect({ pos: k.vec2(x, y + 8), width: 4, height: 10, anchor: "center", color: paint("trunk") });
    k.drawCircle({ pos: k.vec2(x, y - 2), radius: 10, color: paint("tree"), outline: { width: 1.5, color: paint("ink") } });
  }
}

function drawSchool(k, config, paint, state, school, y, i) {
  const outline = { width: 1.5, color: paint("ink") };
  const laneX = config.laneX[school.side];
  const x = school.side === "left" ? 16 : config.screenWidth - 16;

  // The coloured stop shows which lane to be in. It is easier to see than the building.
  const passed = i <= state.rowIndex;
  k.drawRect({
    pos: k.vec2(laneX, y), width: 48, height: 36, radius: 4, anchor: "center",
    color: paint(passed ? "done" : "stop"), opacity: passed ? 0.5 : 1,
  });
  if (!passed) {
    if (state.phase === "pickup") drawOmpreng(k, paint, laneX, y - 7);
    k.drawText({
      text: String(school.portions), size: 13, font: "game", pos: k.vec2(laneX, state.phase === "pickup" ? y + 8 : y),
      anchor: "center", color: paint("ink"),
    });
  }

  // The building: wall, roof, door and flag.
  k.drawRect({ pos: k.vec2(x, y + 4), width: 26, height: 20, anchor: "center", color: paint("wall"), outline });
  k.drawTriangle({ p1: k.vec2(x - 16, y - 6), p2: k.vec2(x + 16, y - 6), p3: k.vec2(x, y - 17), color: paint("roof") });
  k.drawRect({ pos: k.vec2(x, y + 9), width: 7, height: 10, anchor: "center", color: paint("trunk") });
  k.drawRect({ pos: k.vec2(x - 1, y - 27), width: 1.5, height: 11, color: paint("ink") });
  k.drawRect({ pos: k.vec2(x, y - 27), width: 9, height: 3, color: paint("flag") });
  k.drawRect({ pos: k.vec2(x, y - 24), width: 9, height: 3, color: k.WHITE });
}

// A metal food tray with sections, seen from above.
function drawOmpreng(k, paint, x, y) {
  k.drawRect({ pos: k.vec2(x, y), width: 24, height: 14, radius: 3, anchor: "center", color: paint("ompreng"), outline: { width: 1.5, color: paint("ink") } });
  k.drawRect({ pos: k.vec2(x, y), width: 1.5, height: 12, anchor: "center", color: paint("holeEdge") });
  k.drawRect({ pos: k.vec2(x, y), width: 22, height: 1.5, anchor: "center", color: paint("holeEdge") });
}

function drawObstacle(k, paint, x, y, number) {
  if (number % 3 === 0) drawChicken(k, paint, x, y);
  else drawPothole(k, paint, x, y);
}

function drawPothole(k, paint, x, y) {
  k.drawEllipse({ pos: k.vec2(x, y), radiusX: 20, radiusY: 13, color: paint("holeEdge") });
  k.drawEllipse({ pos: k.vec2(x, y + 1), radiusX: 16, radiusY: 9, color: paint("hole") });
  k.drawLine({ p1: k.vec2(x + 15, y - 7), p2: k.vec2(x + 22, y - 14), width: 2, color: paint("hole") });
  k.drawLine({ p1: k.vec2(x - 14, y + 7), p2: k.vec2(x - 21, y + 13), width: 2, color: paint("hole") });
}

function drawChicken(k, paint, x, y) {
  const outline = { width: 1.5, color: paint("ink") };
  const bob = Math.sin(k.time() * 10) * 1.5; // a small bounce makes it look alive
  for (const legX of [-3, 4]) {
    k.drawLine({ p1: k.vec2(x + legX, y + 8), p2: k.vec2(x + legX, y + 15), width: 2, color: paint("beak") });
  }
  k.drawCircle({ pos: k.vec2(x + 8, y - 15 + bob), radius: 3.5, color: paint("flag") });
  k.drawEllipse({ pos: k.vec2(x, y + 1 + bob), radiusX: 13, radiusY: 10, color: paint("chicken"), outline });
  k.drawCircle({ pos: k.vec2(x + 8, y - 8 + bob), radius: 6.5, color: paint("chicken"), outline });
  k.drawTriangle({ p1: k.vec2(x + 14, y - 10 + bob), p2: k.vec2(x + 14, y - 5 + bob), p3: k.vec2(x + 20, y - 7 + bob), color: paint("beak") });
  k.drawCircle({ pos: k.vec2(x + 10, y - 9 + bob), radius: 1.3, color: paint("ink") });
}
