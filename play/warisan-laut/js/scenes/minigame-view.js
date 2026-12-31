// Draws the green-bar minigame. The rules are in rules/minigame.js.
import { drawArt } from "../art/load-art.js";
import { box, mix } from "./paint.js";

export function drawMinigame(k, game, surface, screen, time) {
  const top = 44;
  const height = screen.height - top - 66;
  const x = 138;
  const width = 18;
  const yOf = (place) => top + height - place * height; // place 0 is the bottom, 1 is the top

  // Wooden frame. It shines like gold as long as this can still be a "Mantap" catch.
  box(k, x - 5, top - 6, width + 19, height + 12, "#2a1f3d");
  if (game.isMantap) box(k, x - 7, top - 8, width + 23, height + 16, "#ffd452", 0.45 + Math.sin(time * 5) * 0.2);
  box(k, x - 4, top - 5, width + 17, height + 10, game.isMantap ? "#ffd452" : "#b97a45");
  box(k, x - 4, top - 5, width + 17, 2, game.isMantap ? "#fff8e7" : "#e3b06f");
  box(k, x - 1, top - 1, width + 2, height + 2, "#2a1f3d");
  for (let i = 0; i < 12; i++) {
    box(k, x, top + (height / 12) * i, width, height / 12 + 0.5, mix(k, "#4fc0dc", "#1c3f78", i / 11));
  }

  // The green bar. It fades when the fish is outside, so you notice it without reading anything.
  const barTop = yOf(game.bar + game.barSize);
  const barHeight = game.barSize * height;
  const strength = game.isInside ? 1 : 0.6;
  box(k, x + 1, barTop, width - 2, barHeight, "#2f7544", strength);
  box(k, x + 2, barTop + 1, width - 4, barHeight - 2, game.isInside ? "#a8d84e" : "#5caa3c", strength);
  box(k, x + 3, barTop + 2, 3, barHeight - 4, "#fff8e7", 0.45 * strength);

  const { treasure } = game;
  if (treasure && !treasure.isTaken && game.seconds >= treasure.appearsAt) {
    const y = yOf(treasure.place);
    drawArt(k, "chest", x + width / 2, y, { anchor: "center", scale: 0.85 });
    if (treasure.filled > 0) {
      box(k, x + 1, y + 8, width - 2, 3, "#2a1f3d");
      box(k, x + 2, y + 8.5, (width - 4) * treasure.filled, 2, "#ffd452");
    }
  }

  const shake = game.isInside ? Math.sin(time * 28) * 0.6 : 0;
  drawArt(k, "fish-marker", x + width / 2 + shake, yOf(game.fish), { anchor: "center" });

  // The meter: red is almost lost, green is almost caught.
  const progress = game.progress ?? 0;
  const colour = progress < 0.5 ? mix(k, "#d9483b", "#ffd452", progress * 2) : mix(k, "#ffd452", "#5caa3c", progress * 2 - 1);
  box(k, x + width + 4, top - 1, 7, height + 2, "#2a1f3d");
  box(k, x + width + 5, top + height * (1 - progress), 5, height * progress, colour);
}
