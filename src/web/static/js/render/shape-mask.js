// The silhouette a picture is cut to. Templates are drawn with margins (they are
// badges too); a cut picture should instead fill the whole sticker.
import { createCanvas } from '../core/media.js';
import { CANVAS_SIZE } from './scene.js';

const HALF = CANVAS_SIZE / 2;
const SOLID = 128;
const fits = new Map();
const softMasks = new Map();

function silhouette(template, props, transform) {
  const canvas = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  transform?.(ctx);
  template.draw(ctx, { ...props, fill: '#000', line: '#000', text: '' });
  return canvas;
}

function solidPoints(canvas, visit) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] >= SOLID) visit((i >> 2) % CANVAS_SIZE, Math.floor((i >> 2) / CANVAS_SIZE));
  }
}

/** {scale, x, y, reach}: how to enlarge the shape to the edges, and how far from the centre it then gets */
export function shapeFit(template) {
  if (!fits.has(template.id)) {
    const points = [];
    solidPoints(silhouette(template, {}), (px, py) => points.push([px, py]));
    let [left, top, right, bottom] = [CANVAS_SIZE, CANVAS_SIZE, 0, 0];
    for (const [px, py] of points) {
      left = Math.min(left, px);
      top = Math.min(top, py);
      right = Math.max(right, px + 1);
      bottom = Math.max(bottom, py + 1);
    }
    const scale = CANVAS_SIZE / Math.max(right - left, bottom - top);
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    const reach = points.reduce((far, [px, py]) => Math.max(far, Math.hypot(px - x, py - y)), 0) * scale;
    fits.set(template.id, { scale, x, y, reach });
  }
  return fits.get(template.id);
}

/** percent resizes the shape around the centre; fill makes 100% reach the edges of the sticker */
export function shapeMask(template, props, percent = 100, fill = false) {
  const { scale, x, y } = fill ? shapeFit(template) : { scale: 1, x: HALF, y: HALF };
  return silhouette(template, props, (ctx) => {
    ctx.translate(HALF, HALF);
    ctx.scale((scale * percent) / 100, (scale * percent) / 100);
    ctx.translate(-x, -y);
  });
}

/** A cached feathered silhouette for gently softened cut-out edges. */
export function softShapeMask(template, props, percent = 100, fill = false, softness = 0) {
  const radius = Math.max(0, Math.min(24, Number(softness) || 0));
  if (!radius) return shapeMask(template, props, percent, fill);
  const key = `${template.id}|${percent}|${fill}|${radius}`;
  if (!softMasks.has(key)) {
    const mask = shapeMask(template, props, percent, fill);
    const feathered = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
    const ctx = feathered.getContext('2d');
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(mask, 0, 0);
    ctx.filter = 'none';
    if (softMasks.size >= 12) softMasks.delete(softMasks.keys().next().value);
    softMasks.set(key, feathered);
  }
  return softMasks.get(key);
}
