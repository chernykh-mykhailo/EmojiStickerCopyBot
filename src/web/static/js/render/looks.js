// Outline, shadow and glow around the whole composition
import { createCanvas } from '../core/media.js';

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

function withOutline(source, color, width) {
  const shape = silhouette(source, color);
  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < OUTLINE_STEPS; i += 1) {
    const angle = (i / OUTLINE_STEPS) * Math.PI * 2;
    ctx.drawImage(shape, Math.cos(angle) * width, Math.sin(angle) * width);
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

export const hasLooks = (scene) => scene.outline || scene.shadow || scene.glow || scene.pixel;

export function applyLooks(source, scene) {
  let result = scene.pixel ? pixelated(source, scene.pixel) : source;
  if (scene.outline) result = withOutline(result, scene.outlineColor, scene.outlineWidth);
  if (scene.glow) result = withShadow(result, scene.glowColor, scene.glowSize, 0);
  if (scene.shadow) result = withShadow(result, `rgba(0,0,0,${scene.shadowOpacity / 100})`, scene.shadowBlur, scene.shadowOffset);
  return result;
}
