// Draws something once, keeps it as a picture, and shows that picture again on every frame.
// A row of trees needs about 30 shapes. As a picture it needs one, which matters a lot on cheap phones.

// `key` says what the picture shows. While the key stays the same, `draw` is not called again.
// The picture must fill its whole area: see-through edges would get a dark line.
export function showPicture(k, config, slot, key, { y, width, height }, draw) {
  if (slot.key !== key) {
    slot.canvas ??= makeCanvas(k, config, width, height);
    slot.key = key;
    slot.canvas.draw(() => {
      // KAPLAY stretches the whole game screen over the canvas. This scale undoes the stretching.
      k.pushTransform();
      k.pushScale(config.screenWidth / width, config.screenHeight / height);
      draw();
      k.popTransform();
    });
  }
  k.drawUVQuad({ tex: slot.canvas.fb.tex, pos: k.vec2(0, y), width, height, flipY: true });
}

// As many pixels as the picture covers on the real screen, so it stays sharp.
function makeCanvas(k, config, width, height) {
  const pixels = Math.min(k.canvas.width / config.screenWidth, k.canvas.height / config.screenHeight);
  return k.makeCanvas(Math.ceil(width * pixels), Math.ceil(height * pixels));
}
