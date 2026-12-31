// Everything written on the screen: today's progress, messages and the game-over panel.
const INK = "#22223b";

export function drawHud(k, state, config, view) {
  const unit = state.phase === "deliver" ? "porsi" : "ompreng";
  const job = state.phase === "deliver" ? "ANTAR" : "AMBIL";
  const ink = k.Color.fromHex(INK);
  const width = config.screenWidth;

  k.drawRect({ pos: k.vec2(0, 0), width, height: 38, color: ink, opacity: 0.9 });
  write(k, `HARI ${state.day}`, 8, 11, 12, "left");
  write(k, job, width - 8, 11, 12, "right", "#ffd166");
  write(k, `${state.phasePortions} / ${state.target} ${unit}`, width / 2, 24, 10, "center");
  k.drawRect({ pos: k.vec2(8, 31), width: width - 16, height: 3, color: k.WHITE, opacity: 0.25 });
  k.drawRect({ pos: k.vec2(8, 31), width: (width - 16) * (state.phasePortions / state.target), height: 3, color: k.Color.fromHex("#8bd17c") });

  if (view.popup) drawPopup(k, config, view.popup);
  if (state.lost) drawGameOver(k, state, config, view);
  else drawBanner(k, state, config, view);
}

// "+100" or "Terlewat!" floats up and fades.
function drawPopup(k, config, popup) {
  const y = config.screenHeight * config.carScreenShare - 34 - popup.age * 30;
  write(k, popup.text, popup.x, y, 14, "center", popup.color, 1 - popup.age);
}

function drawBanner(k, state, config, view) {
  // The message stays until the first tap, because that is when the chaser starts moving.
  if (state.started && view.secondsSincePhase > config.bannerSeconds) return;
  const middle = config.screenWidth / 2;
  const isFirstScreen = state.day === 1 && state.phase === "deliver";

  if (isFirstScreen && !state.started) {
    panel(k, config, 56, 92);
    write(k, "JANGAN BASI!", middle, 74, 15, "center", "#ffd166");
    write(k, "Tap kiri / kanan", middle, 97, 12);
    write(k, "Mampir ke sekolah,", middle, 118, 10);
    write(k, "hindari lubang & ayam", middle, 132, 10);
  } else if (!isFirstScreen) {
    panel(k, config, 41, 32); // slim, so it hides as little road as possible
    write(k, state.phase === "pickup" ? "Ambil ompreng!" : `Hari ${state.day}`, middle, 52, 14, "center", "#ffd166");
    write(k, state.phase === "pickup" ? "Awas lalat!" : "Antar makanan!", middle, 66, 9);
  }
}

function drawGameOver(k, state, config, view) {
  const middle = config.screenWidth / 2;
  panel(k, config, 56, 124);
  write(k, state.lost === "crash" ? "Nabrak!" : state.phase === "deliver" ? "Basi!" : "Kena lalat!", middle, 76, 22, "center", "#ff8066");
  write(k, `Hari ${state.day}`, middle, 101, 13);
  write(k, `Porsi ${state.totalPortions}`, middle, 118, 13);
  write(k, view.isNewBest ? "Rekor baru!" : `Terbaik ${view.best.portions}`, middle, 136, 11, "center", "#ffd166");
  if (view.canRestart) write(k, "Tap untuk main lagi", middle, 162, 11);
}

function panel(k, config, y, height) {
  k.drawRect({ pos: k.vec2(12, y), width: config.screenWidth - 24, height, radius: 8, color: k.Color.fromHex(INK), opacity: 0.92 });
}

function write(k, text, x, y, size, anchor = "center", color = "#ffffff", opacity = 1) {
  k.drawText({ text, size, font: "game", pos: k.vec2(x, y), anchor, color: k.Color.fromHex(color), opacity });
}
