const fontSpec = (font, size) => `900 ${size}px "${font}", Montserrat, sans-serif`;
const TABLE_CYCLE = 2;

export function measureText(ctx, text, font, size) {
  ctx.font = fontSpec(font, size);
  return String(text).split(/\r?\n/).reduce((width, line) =>
    Math.max(width, ctx.measureText(line).width), 0);
}

export function measureTextBlock(ctx, text, font, size) {
  const lines = String(text).split(/\r?\n/);
  return {
    width: measureText(ctx, text, font, size),
    height: lines.length * size * 1.15,
  };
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

function drawTableMarks(ctx, line, x, y, size, time) {
  const width = ctx.measureText(line).width;
  if (!width) return;
  const phase = ((time % TABLE_CYCLE) + TABLE_CYCLE) % TABLE_CYCLE / TABLE_CYCLE;
  const sweep = y - size * 0.56 + phase * size * 1.12;
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(x - width / 2, y - size * 0.035, width, size * 0.07);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - width / 2, sweep, width, Math.max(2, size * 0.025));
  ctx.restore();
}

function drawPlainLine(ctx, line, x, y, size, color, stroke, strokeWidth, time, gradientAnimation) {
  if (strokeWidth > 0) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth * 2;
    ctx.strokeStyle = paintFor(ctx, stroke, y, size, time, gradientAnimation);
    ctx.strokeText(line, x, y);
  }
  ctx.fillStyle = paintFor(ctx, color, y, size, time, gradientAnimation);
  ctx.fillText(line, x, y);
}

function drawTableLine(ctx, line, x, y, size, color, stroke, strokeWidth, time) {
  const width = ctx.measureText(line).width;
  const padding = Math.max(size * 0.18, strokeWidth * 2);
  const half = size * 0.62;
  const phase = ((time % TABLE_CYCLE) + TABLE_CYCLE) % TABLE_CYCLE / TABLE_CYCLE;
  const progress = phase < 0.5 ? phase * 2 : (phase - 0.5) * 2;
  const forward = phase < 0.5;
  const topScale = forward ? 1 - progress : progress;
  const bottomScale = forward ? progress : 1 - progress;

  const drawHalf = (top, scale) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - width / 2 - padding, top ? y - half : y, width + padding * 2, half + padding);
    ctx.clip();
    ctx.translate(0, y);
    ctx.scale(1, Math.max(scale, 0.025));
    ctx.translate(0, -y);
    drawPlainLine(ctx, line, x, y, size, color, stroke, strokeWidth, time, 'none');
    ctx.restore();
  };

  drawHalf(true, topScale);
  drawHalf(false, bottomScale);

  // The thin edge of the moving flap catches a little light as it turns.
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(x - width / 2 - padding, y - size * 0.035, width + padding * 2, size * 0.07);
  ctx.restore();
}

export function drawText(ctx, text, { font, size, color, stroke, strokeWidth, gradientAnimation = 'none' }, x, y, time = 0) {
  ctx.font = fontSpec(font, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = String(text).split(/\r?\n/);
  const lineHeight = size * 1.15;
  const firstY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const lineY = firstY + index * lineHeight;
    if (gradientAnimation === 'table') {
      drawTableLine(ctx, line, x, lineY, size, color, stroke, strokeWidth, time);
      drawTableMarks(ctx, line, x, lineY, size, time);
    } else {
      drawPlainLine(ctx, line, x, lineY, size, color, stroke, strokeWidth, time, gradientAnimation);
    }
  });
}

/** The biggest text that fits into a box */
export function drawFittedText(ctx, text, font, color, box) {
  const { width, height } = measureTextBlock(ctx, text, font, 100);
  const size = Math.min(box.h / (height / 100), (100 * box.w) / Math.max(width, 1));
  drawText(ctx, text, { font, size, color, strokeWidth: 0 }, box.x + box.w / 2, box.y + box.h / 2);
}
