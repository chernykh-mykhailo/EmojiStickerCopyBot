// A frame along the edge of a shape. It is built from the silhouette, so no inner
// lines of the template cross the picture.
import { createCanvas } from '../core/media.js';
import { findTemplate } from '../templates/index.js';
import { CANVAS_SIZE } from './scene.js';
import { shapeMask } from './shape-mask.js';
import { cutDashes, recolor } from './stroke-styles.js';

const DIRECTIONS = 32;
const PAD = 64; // room around the canvas, for shapes that almost touch its edge

const cache = new Map();
const MAX_CACHED = 8; // each is a full canvas: a phone should not hold many

/** The part of the mask that is at most `depth` pixels away from its edge */
function ring(mask, depth) {
  const outside = createCanvas(CANVAS_SIZE + PAD * 2, CANVAS_SIZE + PAD * 2);
  const out = outside.getContext('2d');
  out.fillRect(0, 0, outside.width, outside.height);
  out.globalCompositeOperation = 'destination-out';
  out.drawImage(mask, PAD, PAD);

  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < DIRECTIONS; i += 1) {
    const angle = (i / DIRECTIONS) * Math.PI * 2;
    ctx.drawImage(outside, Math.cos(angle) * depth - PAD, Math.sin(angle) * depth - PAD);
  }
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  return canvas;
}

/** Two thin lines with a gap between them */
function doubleRing(mask, width) {
  const canvas = ring(mask, width);
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(ring(mask, width * 0.68), 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(ring(mask, width * 0.36), 0, 0);
  return canvas;
}

function build(layer) {
  const mask = shapeMask(findTemplate(layer.crop), {}, layer.shapeSize, true);
  const canvas = layer.frameStyle === 'double' ? doubleRing(mask, layer.frameWidth) : ring(mask, layer.frameWidth);
  const ctx = canvas.getContext('2d');
  if (layer.frameStyle === 'theme-safe') {
    const tint = (color, depth) => {
      const line = ring(mask, depth);
      const lineCtx = line.getContext('2d');
      lineCtx.globalCompositeOperation = 'source-in';
      lineCtx.fillStyle = color;
      lineCtx.fillRect(0, 0, line.width, line.height);
      return line;
    };
    const result = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
    const resultCtx = result.getContext('2d');
    resultCtx.drawImage(tint('#171923', layer.frameWidth), 0, 0);
    resultCtx.drawImage(tint('#ffffff', layer.frameWidth * 0.48), 0, 0);
    return result;
  }
  if (layer.frameStyle === 'dashed') cutDashes(ctx);
  recolor(ctx, layer.frameStyle, layer.frameColor, layer.frameColor2);
  return canvas;
}

/** The frame of an image layer on a transparent canvas; the same settings are drawn only once */
export function frameImage(layer) {
  const key = [layer.crop, layer.shapeSize, layer.frameStyle, layer.frameWidth, layer.frameColor, layer.frameColor2].join('|');
  if (!cache.has(key)) {
    // dragging a slider makes many variants: forget the oldest
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value);
    cache.set(key, build(layer));
  }
  return cache.get(key);
}
