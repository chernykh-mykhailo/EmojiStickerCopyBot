// A frame along the edge of a shape. It is built from the silhouette, so no inner
// lines of the template cross the picture.
import { createCanvas } from '../core/media.js';
import { findTemplate } from '../templates/index.js';
import { CANVAS_SIZE } from './scene.js';

const DIRECTIONS = 32;
const PAD = 64; // room around the canvas, for shapes that almost touch its edge
const DASHES = 24;
const RAINBOW = ['#ff4d4d', '#ff9f1c', '#ffe14d', '#4ade80', '#38bdf8', '#8b5cf6', '#ff4d4d'];

const cache = new Map();
const MAX_CACHED = 8; // each is a full canvas: a phone should not hold many

/** The silhouette of a shape; percent resizes it around the centre */
export function shapeMask(template, props, percent = 100) {
  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = canvas.getContext('2d');
  const half = CANVAS_SIZE / 2;
  ctx.translate(half, half);
  ctx.scale(percent / 100, percent / 100);
  ctx.translate(-half, -half);
  template.draw(ctx, { ...props, fill: '#000', line: '#000' });
  return canvas;
}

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

function cutDashes(ctx) {
  const half = CANVAS_SIZE / 2;
  const step = (Math.PI * 2) / DASHES;
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < DASHES; i += 1) {
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, CANVAS_SIZE, i * step, i * step + step * 0.4);
    ctx.fill();
  }
}

function paintOf(ctx, { frameStyle, frameColor, frameColor2 }) {
  if (frameStyle !== 'gradient' && frameStyle !== 'rainbow') return frameColor;
  const colors = frameStyle === 'rainbow' ? RAINBOW : [frameColor, frameColor2];
  const half = CANVAS_SIZE / 2;
  const round = frameStyle === 'rainbow' && ctx.createConicGradient;
  const gradient = round
    ? ctx.createConicGradient(0, half, half)
    : ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function build(layer) {
  const mask = shapeMask(findTemplate(layer.crop), { text: '' }, layer.shapeSize);
  const canvas = layer.frameStyle === 'double' ? doubleRing(mask, layer.frameWidth) : ring(mask, layer.frameWidth);
  const ctx = canvas.getContext('2d');
  if (layer.frameStyle === 'dashed') cutDashes(ctx);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = paintOf(ctx, layer);
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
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
