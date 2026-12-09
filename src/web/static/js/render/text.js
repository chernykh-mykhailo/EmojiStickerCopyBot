const fontSpec = (font, size) => `900 ${size}px "${font}", Montserrat, sans-serif`;

export function measureText(ctx, text, font, size) {
  ctx.font = fontSpec(font, size);
  return ctx.measureText(text).width;
}

// a color may be a [top, bottom] pair
function paintFor(ctx, color, y, size) {
  if (!Array.isArray(color)) return color;
  const [top, bottom] = color;
  const gradient = ctx.createLinearGradient(0, y - size * 0.4, 0, y + size * 0.4);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  return gradient;
}

export function drawText(ctx, text, { font, size, color, stroke, strokeWidth }, x, y) {
  ctx.font = fontSpec(font, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (strokeWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth * 2;
    ctx.strokeStyle = paintFor(ctx, stroke, y, size);
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = paintFor(ctx, color, y, size);
  ctx.fillText(text, x, y);
}

/** The biggest text that fits into a box */
export function drawFittedText(ctx, text, font, color, box) {
  const width = measureText(ctx, text, font, 100);
  const size = Math.min(box.h, (100 * box.w) / Math.max(width, 1));
  drawText(ctx, text, { font, size, color, strokeWidth: 0 }, box.x + box.w / 2, box.y + box.h / 2);
}
