// What is behind the sticker. It gets no movement, outline or shadow of its own.
import { ambientImage } from './ambient.js';
import { CANVAS_SIZE } from './scene.js';

const CORNER = 96;

function fillOf(ctx, scene) {
  if (scene.bg !== 'gradient') return scene.bgColor;
  const gradient = ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  gradient.addColorStop(0, scene.bgColor);
  gradient.addColorStop(1, scene.bgColor2);
  return gradient;
}

export function drawBackdrop(ctx, scene, time, size) {
  if (!scene.bg || scene.bg === 'none') return;
  const picture = scene.bg === 'picture' ? ambientImage(scene, time) : null;
  const scale = size / CANVAS_SIZE;
  const shrink = (scene.bgSize || 100) / 100;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.scale(scale, scale);
  ctx.translate(CANVAS_SIZE / 2, CANVAS_SIZE / 2);
  ctx.scale(shrink, shrink);
  ctx.translate(-CANVAS_SIZE / 2, -CANVAS_SIZE / 2);

  ctx.beginPath();
  if (scene.bgShape === 'circle') ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2, 0, Math.PI * 2);
  else ctx.roundRect(0, 0, CANVAS_SIZE, CANVAS_SIZE, scene.bgShape === 'rounded' ? CORNER : 0);

  if (picture) {
    ctx.clip();
    ctx.drawImage(picture, 0, 0);
  } else {
    ctx.fillStyle = fillOf(ctx, scene);
    ctx.fill();
  }
  ctx.restore();
}
