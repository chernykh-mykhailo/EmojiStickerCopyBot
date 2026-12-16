// Outline, shadow and glow around the whole composition
import { createCanvas } from '../core/media.js';
import { cutDashes, recolor } from './stroke-styles.js';

const OUTLINE_STEPS = 24;

// Pixels fainter than this are leftovers of a cut-out: counting them would draw a ring around each
const FAINT_ALPHA = 40;

function silhouette(source, color) {
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  for (let i = 0; i < pixels.data.length; i += 4) {
    const solid = pixels.data[i + 3] >= FAINT_ALPHA;
    pixels.data[i] = r;
    pixels.data[i + 1] = g;
    pixels.data[i + 2] = b;
    pixels.data[i + 3] = solid ? 255 : 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

/** The silhouette made wider by `width` pixels on every side */
function grown(shape, width) {
  const canvas = createCanvas(shape.width, shape.height);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < OUTLINE_STEPS; i += 1) {
    const angle = (i / OUTLINE_STEPS) * Math.PI * 2;
    ctx.drawImage(shape, Math.cos(angle) * width, Math.sin(angle) * width);
  }
  return canvas;
}

function withOutline(source, { outlineStyle: style, outlineColor, outlineColor2, outlineWidth: width }) {
  const shape = silhouette(source, outlineColor);
  const canvas = grown(shape, width);
  const ctx = canvas.getContext('2d');
  if (style === 'theme-safe') {
    // Telegram uses the same custom emoji pixels in light and dark themes.
    // A dark outer edge and a smaller light inner edge stay legible in both.
    const result = grown(silhouette(source, '#171923'), width);
    const resultCtx = result.getContext('2d');
    resultCtx.drawImage(grown(silhouette(source, '#ffffff'), width * 0.48), 0, 0);
    resultCtx.drawImage(source, 0, 0);
    return result;
  }
  if (style === 'double') {
    // an outer line, a gap, and an inner line hugging the picture
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(grown(shape, width * 0.68), 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(grown(shape, width * 0.36), 0, 0);
  }
  if (style === 'dashed') cutDashes(ctx);
  if (style === 'gradient' || style === 'rainbow') recolor(ctx, style, outlineColor, outlineColor2);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

function withGlow(source, { glowStyle: style, glowColor, glowColor2, glowSize, glowOpacity = 100 }) {
  if (style !== 'gradient' && style !== 'rainbow') {
    const shadowed = withShadow(source, glowColor, glowSize, 0);
    const result = createCanvas(source.width, source.height);
    const ctx = result.getContext('2d');
    ctx.globalAlpha = glowOpacity / 100;
    ctx.drawImage(shadowed, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(source, 0, 0);
    return result;
  }
  const aura = createCanvas(source.width, source.height);
  const ctx = aura.getContext('2d');
  // Draw only the shadow; the original art is composited at full opacity later.
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = glowSize;
  ctx.shadowOffsetX = source.width;
  ctx.drawImage(source, -source.width, 0);
  ctx.drawImage(source, -source.width, 0); // twice: a colored glow looks weak otherwise
  ctx.shadowColor = 'transparent';
  recolor(ctx, style, glowColor, glowColor2);
  const result = createCanvas(source.width, source.height);
  const resultCtx = result.getContext('2d');
  resultCtx.globalAlpha = glowOpacity / 100;
  resultCtx.drawImage(aura, 0, 0);
  resultCtx.globalAlpha = 1;
  resultCtx.drawImage(source, 0, 0);
  return result;
}

function withShadow(source, color, blur, offsetY) {
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d');
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
  ctx.drawImage(source, 0, 0);
  return canvas;
}

// Snaps the picture to a coarse grid with hard edges, like a pixel-art sprite
function pixelated(source, cells) {
  const small = createCanvas(cells, cells);
  const smallCtx = small.getContext('2d');
  smallCtx.drawImage(source, 0, 0, cells, cells);
  const data = smallCtx.getImageData(0, 0, cells, cells);
  for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] > 110 ? 255 : 0;
  smallCtx.putImageData(data, 0, 0);
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** How many pixels around the picture the effects need */
export function looksMargin(scene) {
  const outline = scene.outline ? scene.outlineWidth : 0;
  const glow = scene.glow ? scene.glowSize * 0.6 : 0;
  const shadow = scene.shadow ? scene.shadowBlur * 0.5 + scene.shadowOffset : 0;
  return outline + glow + shadow;
}

export function applyLooks(source, scene) {
  let result = scene.pixel ? pixelated(source, scene.pixel) : source;
  if (scene.outline) result = withOutline(result, scene);
  if (scene.glow) result = withGlow(result, scene);
  if (scene.shadow) result = withShadow(result, `rgba(0,0,0,${scene.shadowOpacity / 100})`, scene.shadowBlur, scene.shadowOffset);
  return result;
}
