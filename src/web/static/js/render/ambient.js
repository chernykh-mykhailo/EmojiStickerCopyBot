// The picture itself, enlarged and blurred, like the sides of a vertical video on YouTube.
// Blur is made by shrinking and enlarging: canvas filters do not work in every WebView.
import { createCanvas, drawSource } from '../core/media.js';
import { adjust } from './adjust.js';
import { CANVAS_SIZE } from './scene.js';

const SHARP = 128; // side of the copy at no blur
const BLURRIEST = 8;
const ENLARGED = 384;

const pictureOf = (layer) => (layer.kind === 'image' ? layer.base || layer.source : layer.photo);

function resized(image, side) {
  const canvas = createCanvas(side, side);
  canvas.getContext('2d').drawImage(image, 0, 0, side, side);
  return canvas;
}

/** Shrinks step by step (an animation would flicker otherwise), then grows back smoothly */
function blurred(image, amount) {
  const target = Math.round(SHARP * (BLURRIEST / SHARP) ** (amount / 100));
  let result = image;
  while (result.width / 2 > target) result = resized(result, Math.round(result.width / 2));
  result = resized(result, target);
  while (result.width * 3 < ENLARGED) result = resized(result, result.width * 3);
  return result;
}

/** A CANVAS_SIZE square made from the lowest picture of the scene, or null without one */
export function ambientImage(scene, time) {
  const layer = scene.layers.find(pictureOf);
  if (!layer) return null;
  const source = pictureOf(layer);

  // zoomed in, so that the transparent corners of a round picture stay outside
  const first = createCanvas(SHARP, SHARP);
  const ratio = Math.max(SHARP / source.w, SHARP / source.h) * ((scene.bgZoom ?? 150) / 100);
  const w = source.w * ratio;
  const h = source.h * ratio;
  drawSource(first.getContext('2d'), source, time, (SHARP - w) / 2, (SHARP - h) / 2, w, h);

  // the background is lit the same way as the picture in front of it
  const small = blurred(adjust(first, layer), scene.bgBlur ?? 75);

  const result = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = result.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  // transparent parts of the picture get its own color too
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(resized(small, 1), 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.globalCompositeOperation = 'source-atop';
  // darker, so the sticker on top stands out
  ctx.fillStyle = `rgba(0, 0, 0, ${(scene.bgShade ?? 18) / 100})`;
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  return result;
}
