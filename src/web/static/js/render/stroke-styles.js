// How frames, outlines and glows are painted: plain, two colors, rainbow, dashes
import { CANVAS_SIZE } from './scene.js';

const DASHES = 24;
const RAINBOW = ['#ff4d4d', '#ff9f1c', '#ffe14d', '#4ade80', '#38bdf8', '#8b5cf6', '#ff4d4d'];

export function paintOf(ctx, style, color, color2) {
  if (style !== 'gradient' && style !== 'rainbow') return color;
  const colors = style === 'rainbow' ? RAINBOW : [color, color2];
  const half = CANVAS_SIZE / 2;
  const gradient = style === 'rainbow' && ctx.createConicGradient
    ? ctx.createConicGradient(0, half, half)
    : ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  colors.forEach((stop, i) => gradient.addColorStop(i / (colors.length - 1), stop));
  return gradient;
}

/** Repaints everything already drawn, keeping its shape */
export function recolor(ctx, style, color, color2) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = paintOf(ctx, style, color, color2);
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.restore();
}

/** Cuts gaps into a ring around the centre */
export function cutDashes(ctx) {
  const half = CANVAS_SIZE / 2;
  const step = (Math.PI * 2) / DASHES;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < DASHES; i += 1) {
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, CANVAS_SIZE, i * step, i * step + step * 0.4);
    ctx.fill();
  }
  ctx.restore();
}
