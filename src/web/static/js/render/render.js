import { createCanvas } from '../core/media.js';
import { drawBackdrop } from './backdrop.js';
import { drawLayer } from './layers.js';
import { applyLooks, looksMargin } from './looks.js';
import { drawWithMotion } from './motion.js';
import { CANVAS_SIZE, duration } from './scene.js';

const MOTION_MARGIN = 40;
const PIXEL_MARGIN = 40;
const MAX_MARGIN = 100;

/** How the scene is placed on the canvas: {scale, offset}. It shrinks only as much as is needed. */
export function inset(scene) {
  const moving = scene.motion !== 'none' ? MOTION_MARGIN : 0;
  const pixel = scene.pixel ? PIXEL_MARGIN : 0;
  const offset = Math.min(MAX_MARGIN, Math.max(moving + looksMargin(scene), pixel));
  return { scale: 1 - (offset * 2) / CANVAS_SIZE, offset };
}

function compose(scene, time) {
  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = canvas.getContext('2d');
  const { scale, offset } = inset(scene);
  ctx.translate(offset, offset);
  ctx.scale(scale, scale);
  scene.layers.forEach((layer) => drawLayer(ctx, layer, time));
  return canvas;
}

/** Draws the scene at the given time into a size*size context */
export function renderScene(ctx, scene, time, size) {
  const length = duration(scene);
  const phase = length ? (time % length) / length : 0;
  const image = applyLooks(compose(scene, time), scene);
  ctx.clearRect(0, 0, size, size);
  drawWithMotion(ctx, image, size, scene.motion, phase, scene.intensity / 100);
  drawBackdrop(ctx, scene, time, size);
}
