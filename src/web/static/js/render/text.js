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
function paintFor(ctx, color, x, y, size, width, time = 0, animation = 'none') {
  if (!Array.isArray(color)) return color;
  const colors = color.length > 2 ? color : [color[0], color[1]];
  const shimmer = animation === 'shimmer';
  const rainbow = animation === 'rainbow';
  const phase = ((time % 2) + 2) % 2 / 2;
  if (rainbow) {
    // Keep the entire palette visible across each glyph. Repeating the stops
    // lets the gradient travel one full palette width and loop seamlessly.
    const span = Math.max(width, size * 0.5);
    const gradient = ctx.createLinearGradient(
      x - span * 1.5 - phase * span, y,
      x + span * 1.5 - phase * span, y,
    );
    const stops = [...colors, ...colors, ...colors];
    stops.forEach((stop, index) => gradient.addColorStop(index / (stops.length - 1), stop));
    return gradient;
  }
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

function drawTableSweep(ctx, line, x, y, size, color, stroke, strokeWidth, time, themeSafeStroke = false) {
  drawPlainLine(ctx, line, x, y, size, color, stroke, strokeWidth, time, 'none', themeSafeStroke);
  const width = ctx.measureText(line).width;
  const phase = ((time % TABLE_CYCLE) + TABLE_CYCLE) % TABLE_CYCLE / TABLE_CYCLE;
  const sweepY = y - size * 0.62 + phase * size * 1.24;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - width / 2 - size * 0.08, y - size * 0.62, width + size * 0.16, size * 1.24);
  ctx.clip();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(x - width / 2 - size * 0.08, y - size * 0.025, width + size * 0.16, size * 0.05);
  const sheen = ctx.createLinearGradient(0, sweepY - size * 0.12, 0, sweepY + size * 0.12);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,245,210,.48)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = sheen;
  ctx.fillRect(x - width / 2 - size * 0.08, sweepY - size * 0.12, width + size * 0.16, size * 0.24);
  ctx.restore();
}

function drawPlainLine(ctx, line, x, y, size, color, stroke, strokeWidth, time, gradientAnimation, themeSafeStroke = false) {
  const width = ctx.measureText(line).width;
  if (strokeWidth > 0) {
    ctx.lineJoin = 'round';
    if (themeSafeStroke) {
      ctx.lineWidth = strokeWidth * 4.4;
      ctx.strokeStyle = '#171923';
      ctx.strokeText(line, x, y);
      ctx.lineWidth = strokeWidth * 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(line, x, y);
    }
    ctx.lineWidth = strokeWidth * 2;
    ctx.strokeStyle = paintFor(ctx, stroke, x, y, size, width, time, gradientAnimation);
    ctx.strokeText(line, x, y);
  }
  ctx.fillStyle = paintFor(ctx, color, x, y, size, width, time, gradientAnimation);
  ctx.fillText(line, x, y);
}

const TABLE_GLYPHS = [...' АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?+-/'];

function nextTableGlyph(glyph) {
  const upper = glyph.toUpperCase();
  const index = TABLE_GLYPHS.indexOf(upper);
  if (index < 0) return glyph;
  const next = TABLE_GLYPHS[(index + 1) % TABLE_GLYPHS.length];
  return glyph === upper ? next : next.toLowerCase();
}

function drawTableGlyph(ctx, current, next, x, y, size, color, stroke, strokeWidth, phase, themeSafeStroke = false) {
  const advance = ctx.measureText(current).width;
  const cellW = Math.max(size * 0.68, advance + size * 0.14);
  const cellH = size * 1.16;
  const top = y - cellH / 2;
  ctx.fillStyle = '#171d24';
  ctx.fillRect(x - cellW / 2, top, cellW, cellH);
  ctx.fillStyle = '#3a424a';
  ctx.fillRect(x - cellW / 2, top, cellW, 2);
  ctx.fillStyle = '#0a0d11';
  ctx.fillRect(x - cellW / 2, y - 1, cellW, 3);

  const drawFace = (glyph, upper, scale = 1, dark = 1) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - cellW / 2 + 1, upper ? top : y, cellW - 2, cellH / 2);
    ctx.clip();
    ctx.translate(0, y);
    ctx.scale(1, Math.max(0.025, scale));
    ctx.translate(0, -y);
    ctx.globalAlpha = dark;
    drawPlainLine(ctx, glyph, x, y, size * 0.78, color, stroke, strokeWidth, 0, 'none', themeSafeStroke);
    ctx.restore();
  };

  if (phase < 0.38) {
    drawFace(current, true);
    drawFace(current, false);
  } else if (phase < 0.62) {
    // Both halves share the same turn angle: the old glyph folds away as
    // one flap and the next glyph unfolds in the exact same frame.
    const progress = (phase - 0.38) / 0.24;
    const angle = progress * Math.PI;
    const oldScale = Math.max(0.025, Math.cos(angle / 2));
    const newScale = Math.max(0.025, Math.sin(angle / 2));
    drawFace(current, true, oldScale, 1 - progress * 0.45);
    drawFace(current, false, oldScale, 1 - progress * 0.45);
    drawFace(next, true, newScale, 0.55 + progress * 0.45);
    drawFace(next, false, newScale, 0.55 + progress * 0.45);
  } else {
    drawFace(next, true);
    drawFace(next, false);
  }
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(x - cellW / 2, y - 1, cellW, 1);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(x - cellW / 2, y + 1, cellW, 2);
  return cellW;
}

function drawTableLine(ctx, line, x, y, size, color, stroke, strokeWidth, time, themeSafeStroke = false) {
  const chars = [...line];
  const widths = chars.map((char) => Math.max(size * 0.68, ctx.measureText(char).width + size * 0.14));
  const gap = size * 0.035;
  let cursor = x - (widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, chars.length - 1)) / 2;
  chars.forEach((char, index) => {
    const cellW = widths[index];
    const center = cursor + cellW / 2;
    const phase = ((time / TABLE_CYCLE) % 1 + 1) % 1;
    drawTableGlyph(ctx, char, nextTableGlyph(char), center, y, size, color, stroke, strokeWidth, phase, themeSafeStroke);
    cursor += cellW + gap;
  });
}

export function drawText(ctx, text, { font, size, color, stroke, strokeWidth, gradientAnimation = 'none', themeSafeStroke = false }, x, y, time = 0) {
  ctx.font = fontSpec(font, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = String(text).split(/\r?\n/);
  const lineHeight = size * 1.15;
  const firstY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const lineY = firstY + index * lineHeight;
    if (gradientAnimation === 'table') {
      drawTableLine(ctx, line, x, lineY, size, color, stroke, strokeWidth, time, themeSafeStroke);
    } else if (gradientAnimation === 'table_sweep') {
      drawTableSweep(ctx, line, x, lineY, size, color, stroke, strokeWidth, time, themeSafeStroke);
    } else {
      drawPlainLine(ctx, line, x, lineY, size, color, stroke, strokeWidth, time, gradientAnimation, themeSafeStroke);
    }
  });
}

/** The biggest text that fits into a box */
export function drawFittedText(ctx, text, font, color, box) {
  const { width, height } = measureTextBlock(ctx, text, font, 100);
  const size = Math.min(box.h / (height / 100), (100 * box.w) / Math.max(width, 1));
  drawText(ctx, text, { font, size, color, strokeWidth: 0 }, box.x + box.w / 2, box.y + box.h / 2);
}
