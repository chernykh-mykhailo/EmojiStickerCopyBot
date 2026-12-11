// Pictures and animations. A source is {img, frames, fps, w, h}; animated
// sources are a vertical sprite sheet with `frames` pictures of w*h.
import { api } from './api.js';
import { t } from './telegram.js';

export function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t('Не вдалося прочитати зображення', 'Cannot read the image')));
    img.src = URL.createObjectURL(blob);
  });
}

export async function loadSource(blob) {
  // the original is kept so a saved banner can rebuild the source later
  if (blob.type === 'image/gif' || blob.type.startsWith('video/')) {
    return { ...(await decodeAnimation(blob)), blob };
  }
  const img = await loadImage(blob);
  return { img, frames: 1, fps: 0, w: img.width || 512, h: img.height || 512, blob };
}

// GIF, video and TGS are split into frames on the server: not every WebView can do it
async function decodeAnimation(blob) {
  const form = new FormData();
  form.append('file', blob, 'source');
  return sheetSource(await api('/decode', { method: 'POST', form, raw: true }));
}

/** The server's answer with a sprite sheet -> source */
export async function sheetSource(response) {
  const frames = +response.headers.get('X-Frames');
  const fps = +response.headers.get('X-Fps');
  const img = await loadImage(await response.blob());
  return { img, frames, fps, w: img.width, h: img.height / frames };
}

/** Telegram files come without a content type, so detect it by the first bytes */
export async function withType(blob) {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  const isWebm = head[0] === 0x1a && head[1] === 0x45;
  const isTgs = head[0] === 0x1f && head[1] === 0x8b; // a vector animation, gzipped
  const type = isWebm ? 'video/webm' : isTgs ? 'video/tgs' : 'image/webp';
  return new Blob([blob], { type });
}

export function drawSource(ctx, source, time, x, y, width, height) {
  const frame = source.frames > 1 ? Math.floor(time * source.fps) % source.frames : 0;
  ctx.drawImage(source.img, 0, frame * source.h, source.w, source.h, x, y, width, height);
}

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// canvas.toBlob waits for browser idle time (about a second per frame while an
// animation is running), so encode synchronously and just yield between frames
export async function toBlob(canvas, type = 'image/png', quality) {
  const [head, base64] = canvas.toDataURL(type, quality).split(',');
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  await new Promise((resolve) => setTimeout(resolve));
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
}
