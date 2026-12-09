// Outline, shadow and glow around the whole composition
import { createCanvas } from '../core/media.js';

const OUTLINE_WIDTH = 14;
const OUTLINE_STEPS = 24;

function silhouette(source, color) {
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function withOutline(source, color) {
  const shape = silhouette(source, color);
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < OUTLINE_STEPS; i += 1) {
    const angle = (i / OUTLINE_STEPS) * Math.PI * 2;
    ctx.drawImage(shape, Math.cos(angle) * OUTLINE_WIDTH, Math.sin(angle) * OUTLINE_WIDTH);
  }
  ctx.drawImage(source, 0, 0);
  return canvas;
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

export const hasLooks = (scene) => scene.outline || scene.shadow || scene.glow;

export function applyLooks(source, scene) {
  let result = source;
  if (scene.outline) result = withOutline(result, scene.outlineColor);
  if (scene.glow) result = withShadow(result, scene.glowColor, 36, 0);
  if (scene.shadow) result = withShadow(result, 'rgba(0,0,0,.6)', 18, 14);
  return result;
}
