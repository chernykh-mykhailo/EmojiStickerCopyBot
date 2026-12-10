// What is behind the sticker. It stays still and gets no outline or shadow of its own.
import { CANVAS_SIZE } from './scene.js';

const CORNER = 96;

export function drawBackdrop(ctx, scene, size) {
  if (!scene.bg || scene.bg === 'none') return;
  const scale = size / CANVAS_SIZE;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.scale(scale, scale);
  const shrink = (scene.bgSize || 100) / 100;
  ctx.translate(CANVAS_SIZE / 2, CANVAS_SIZE / 2);
  ctx.scale(shrink, shrink);
  ctx.translate(-CANVAS_SIZE / 2, -CANVAS_SIZE / 2);
  if (scene.bg === 'gradient') {
    const gradient = ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    gradient.addColorStop(0, scene.bgColor);
    gradient.addColorStop(1, scene.bgColor2);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = scene.bgColor;
  }
  ctx.beginPath();
  if (scene.bgShape === 'circle') ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2, 0, Math.PI * 2);
  else ctx.roundRect(0, 0, CANVAS_SIZE, CANVAS_SIZE, scene.bgShape === 'rounded' ? CORNER : 0);
  ctx.fill();
  ctx.restore();
}
