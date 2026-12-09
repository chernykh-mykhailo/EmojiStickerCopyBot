// Background removal for pictures and animations by key color (e.g. a white backdrop)
import { api } from './api.js';
import { t } from './telegram.js';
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

// Distance to the key color per pixel
function distances(data, [kr, kg, kb]) {
  const dist = new Float32Array(data.length / 4);
  for (let i = 0; i < dist.length; i += 1) {
    const p = i * 4;
    dist[i] = Math.hypot(data[p] - kr, data[p + 1] - kg, data[p + 2] - kb);
  }
  return dist;
}

/** Pixels that are backdrop: connected to the border (or anywhere, with `everywhere`) and close to the key color */
function backdropMask(dist, w, h, soft, everywhere) {
  const mask = new Uint8Array(dist.length);
  if (everywhere) {
    for (let i = 0; i < dist.length; i += 1) mask[i] = dist[i] < soft ? 1 : 0;
    return mask;
  }
  const stack = new Int32Array(dist.length);
  let top = 0;
  const push = (i) => {
    if (!mask[i] && dist[i] < soft) { mask[i] = 1; stack[top++] = i; }
  };
  for (let x = 0; x < w; x += 1) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { push(y * w); push(y * w + w - 1); }
  while (top) {
    const i = stack[--top];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < dist.length - w) push(i + w);
  }
  return mask;
}

// Clear inside `tolerance`, fading over the next 40%; faded edge pixels lose the backdrop color they picked up
function clear(data, key, w, h, tolerance, everywhere) {
  const soft = tolerance * 1.4;
  const dist = distances(data, key);
  const mask = backdropMask(dist, w, h, soft, everywhere);
  for (let i = 0; i < dist.length; i += 1) {
    if (!mask[i]) continue;
    const p = i * 4;
    if (dist[i] <= tolerance) { data[p + 3] = 0; continue; }
    const keep = (dist[i] - tolerance) / (soft - tolerance);
    for (let c = 0; c < 3; c += 1) {
      data[p + c] = Math.max(0, Math.min(255, (data[p + c] - key[c] * (1 - keep)) / keep));
    }
    data[p + 3] = Math.round(data[p + 3] * keep);
  }
}

/** A copy of the source with the key color made transparent, frame by frame */
export async function keyOut(source, color, tolerance, everywhere = false) {
  const rgb = hexToRgb(color);
  const out = createCanvas(source.w, source.h * source.frames);
  const octx = out.getContext('2d');
  const frame = createCanvas(source.w, source.h);
  const fctx = frame.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < source.frames; i += 1) {
    fctx.clearRect(0, 0, source.w, source.h);
    fctx.drawImage(source.img, 0, i * source.h, source.w, source.h, 0, 0, source.w, source.h);
    const pixels = fctx.getImageData(0, 0, source.w, source.h);
    clear(pixels.data, rgb, source.w, source.h, tolerance, everywhere);
    octx.putImageData(pixels, 0, i * source.h);
    if (i % 8 === 7) await new Promise((resolve) => setTimeout(resolve));
  }
  return { ...source, img: out };
}

// Must match MAX_CUTOUT_FRAMES on the server
export const CUTOUT_FRAMES = 40;

const POLL_MS = 1000;
const SLOW_POLL_MS = 2500; // a long job does not need a question every second
const POLL_LIMIT_MS = 10 * 60 * 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The server's neural cut-out (the same one the bot uses). It runs in the background and is
 * polled, because a request this long gets cut off by proxies and the mobile webview.
 * Longer animations are trimmed to the first frames; onProgress(done, total) reports the work.
 */
export async function cutOut(source, model = 'isnet', onProgress = () => {}) {
  const frames = Math.min(source.frames, CUTOUT_FRAMES);
  const sheet = createCanvas(source.w, source.h * frames);
  sheet.getContext('2d').drawImage(source.img, 0, 0);
  const form = new FormData();
  form.append('frames', String(frames));
  form.append('model', model);
  form.append('file', await toBlob(sheet), 'sheet.png');
  const { job } = await (await api('/cutout', { method: 'POST', form, raw: true })).json();

  onProgress(0, frames);
  const started = Date.now();
  while (Date.now() - started < POLL_LIMIT_MS) {
    await wait(Date.now() - started > 20000 ? SLOW_POLL_MS : POLL_MS);
    // the server forgets running cut-outs when it restarts: say so instead of a bare "not found"
    const response = await api(`/cutout/${job}`, { raw: true }).catch((error) => {
      if (/not found/i.test(error.message)) throw new Error(t('Сервер перезапустився під час вирізання. Спробуй ще раз', 'The server restarted during the cut-out. Try again'));
      throw error;
    });
    if (response.status === 202) {
      const state = await response.json();
      onProgress(state.done, state.total);
    } else {
      return { ...source, frames, img: await loadImage(await response.blob()) };
    }
  }
  throw new Error('Cut-out takes too long');
}
