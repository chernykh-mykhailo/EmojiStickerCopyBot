// The picture itself, enlarged and blurred, like the sides of a vertical video on YouTube.
// Blur is made by shrinking and enlarging: canvas filters do not work in every WebView.
import { createCanvas, drawSource } from '../core/media.js';
import { CANVAS_SIZE } from './scene.js';

const ZOOM = 1.5; // past the transparent corners of a round picture
const SHRINK = [128, 64, 32, 16]; // halving step by step keeps an animation from flickering
const GROW = [48, 128];
const SHADE = 'rgba(0, 0, 0, .18)'; // the sticker on top must stand out

const pictureOf = (layer) => (layer.kind === 'image' ? layer.base || layer.source : layer.photo);

function resized(image, side) {
  const canvas = createCanvas(side, side);
  canvas.getContext('2d').drawImage(image, 0, 0, side, side);
  return canvas;
}

/** A CANVAS_SIZE square made from the lowest picture of the scene, or null without one */
export function ambientImage(scene, time) {
  const source = scene.layers.map(pictureOf).find(Boolean);
  if (!source) return null;

  const first = createCanvas(SHRINK[0], SHRINK[0]);
  const ratio = Math.max(SHRINK[0] / source.w, SHRINK[0] / source.h) * ZOOM;
  const w = source.w * ratio;
  const h = source.h * ratio;
  drawSource(first.getContext('2d'), source, time, (SHRINK[0] - w) / 2, (SHRINK[0] - h) / 2, w, h);

  const small = [...SHRINK.slice(1), ...GROW].reduce(resized, first);

  const result = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = result.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  // transparent parts of the picture get its own color too
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(resized(small, 1), 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = SHADE;
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  return result;
}
