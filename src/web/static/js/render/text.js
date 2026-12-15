const fontSpec = (font, size) => `900 ${size}px "${font}", Montserrat, sans-serif`;

export function measureText(ctx, text, font, size) {
  ctx.font = fontSpec(font, size);
  return ctx.measureText(text).width;
}

// A color may be a [top, bottom] pair or a list of gradient stops. The
// animation is deliberately rendered in the browser so every exported frame
// has the same look as the live preview.
function paintFor(ctx, color, y, size, time = 0, animation = 'none') {
  if (!Array.isArray(color)) return color;
  const colors = color.length > 2 ? color : [color[0], color[1]];
  const shimmer = animation === 'shimmer';
  const rainbow = animation === 'rainbow';
  const phase = ((time % 2) + 2) % 2 / 2;
  // Rotate a wide, repeated gradient around the glyph. Rotation gives a
  // seamless loop, so the first color never becomes a long frozen frame at
  // the cycle boundary.
  const span = size * 4;
  const angle = Math.PI * 2 * phase + (shimmer ? Math.PI / 4 : 0);
  const dx = Math.cos(angle) * span / 2;
  const dy = Math.sin(angle) * span / 2;
  const movingColors = (shimmer || rainbow) ? [...colors, colors[0]] : colors;
  const gradient = (shimmer || rainbow)
    ? ctx.createLinearGradient(-dx, y - dy, dx, y + dy)
    : ctx.createLinearGradient(0, y - size * 0.4, 0, y + size * 0.4);
  movingColors.forEach((stop, index) => gradient.addColorStop(index / (movingColors.length - 1), stop));
  return gradient;
}

export function drawText(ctx, text, { font, size, color, stroke, strokeWidth, gradientAnimation = 'none' }, x, y, time = 0) {
  ctx.font = fontSpec(font, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (strokeWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth * 2;
    ctx.strokeStyle = paintFor(ctx, stroke, y, size, time, gradientAnimation);
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = paintFor(ctx, color, y, size, time, gradientAnimation);
  ctx.fillText(text, x, y);
}

/** The biggest text that fits into a box */
export function drawFittedText(ctx, text, font, color, box) {
  const width = measureText(ctx, text, font, 100);
  const size = Math.min(box.h, (100 * box.w) / Math.max(width, 1));
  drawText(ctx, text, { font, size, color, strokeWidth: 0 }, box.x + box.w / 2, box.y + box.h / 2);
}
