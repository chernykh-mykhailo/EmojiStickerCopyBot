const fontSpec = (font, size) => `900 ${size}px "${font}", Montserrat, sans-serif`;

export function measureText(ctx, text, font, size) {
  ctx.font = fontSpec(font, size);
  return ctx.measureText(text).width;
}

export function drawText(ctx, text, { font, size, color, stroke, strokeWidth }, x, y) {
  ctx.font = fontSpec(font, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (strokeWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth * 2;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** The biggest text that fits into a box */
export function drawFittedText(ctx, text, font, color, box) {
  const width = measureText(ctx, text, font, 100);
  const size = Math.min(box.h, (100 * box.w) / Math.max(width, 1));
  drawText(ctx, text, { font, size, color, strokeWidth: 0 }, box.x + box.w / 2, box.y + box.h / 2);
}
