import { createCanvas } from '../core/media.js';
import { drawBackdrop } from './backdrop.js';
import { drawLayer } from './layers.js';
import { applyLooks, hasLooks } from './looks.js';
import { drawWithMotion } from './motion.js';
import { CANVAS_SIZE, duration } from './scene.js';

const SAFE_SCALE = 0.84; // keeps room for movement and outlines

/** How the scene is placed on the canvas: {scale, offset} */
export function inset(scene) {
  const scale = scene.motion !== 'none' || hasLooks(scene) ? SAFE_SCALE : 1;
  return { scale, offset: (CANVAS_SIZE * (1 - scale)) / 2 };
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
