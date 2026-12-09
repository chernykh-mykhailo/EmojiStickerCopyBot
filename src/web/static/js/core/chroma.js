// Background removal for pictures and animations by key color (e.g. a white backdrop)
import { api } from './api.js';
import { createCanvas, loadImage, toBlob } from './media.js';

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** The color of the top-left corner of the first frame: the usual backdrop */
export function cornerColor(source) {
  const canvas = createCanvas(1, 1);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source.img, 0, 0, 1, 1, 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return toHex(r, g, b);
}

// Fully transparent inside `tolerance`, fading out over the next 40%
function clear(data, [kr, kg, kb], tolerance) {
  const soft = tolerance * 1.4;
  for (let i = 0; i < data.length; i += 4) {
    const dist = Math.hypot(data[i] - kr, data[i + 1] - kg, data[i + 2] - kb);
    if (dist <= tolerance) data[i + 3] = 0;
    else if (dist < soft) data[i + 3] = Math.round((data[i + 3] * (dist - tolerance)) / (soft - tolerance));
  }
}

/** A copy of the source with the key color made transparent, frame by frame */
export async function keyOut(source, color, tolerance) {
  const rgb = hexToRgb(color);
  const out = createCanvas(source.w, source.h * source.frames);
  const octx = out.getContext('2d');
  const frame = createCanvas(source.w, source.h);
  const fctx = frame.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < source.frames; i += 1) {
    fctx.clearRect(0, 0, source.w, source.h);
    fctx.drawImage(source.img, 0, i * source.h, source.w, source.h, 0, 0, source.w, source.h);
    const pixels = fctx.getImageData(0, 0, source.w, source.h);
    clear(pixels.data, rgb, tolerance);
    octx.putImageData(pixels, 0, i * source.h);
    if (i % 8 === 7) await new Promise((resolve) => setTimeout(resolve));
  }
  return { ...source, img: out };
}

// Must match MAX_CUTOUT_FRAMES on the server
export const CUTOUT_FRAMES = 40;

/** The server's neural cut-out (the same one the bot uses). Longer animations are trimmed to the first frames. */
export async function cutOut(source) {
  const frames = Math.min(source.frames, CUTOUT_FRAMES);
  const sheet = createCanvas(source.w, source.h * frames);
  sheet.getContext('2d').drawImage(source.img, 0, 0);
  const form = new FormData();
  form.append('frames', String(frames));
  form.append('file', await toBlob(sheet), 'sheet.png');
  const response = await api('/cutout', { method: 'POST', form, raw: true });
  return { ...source, frames, img: await loadImage(await response.blob()) };
}
