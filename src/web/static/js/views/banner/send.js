// Renders every frame and asks the server to send the file to the chat
import { api } from '../../core/api.js';
import { createCanvas, toBlob } from '../../core/media.js';
import { drawBanner, loopSeconds } from './draw.js';
import { banner, bannerSize } from './state.js';

const FPS = 15; // keeps the upload bearable on mobile internet
const MAX_FRAMES = 160;

export async function sendBanner(onProgress) {
  const { width, height } = bannerSize();
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const length = banner.format === 'png' ? 0 : loopSeconds();
  const count = length ? Math.min(MAX_FRAMES, Math.round(length * FPS)) : 1;
  // Keep transparent frames lossless; WebP avoids a second heavy JPEG pass on
  // banners with a background while preserving crisp item edges much better.
  const type = banner.background.kind === 'none' ? 'image/png' : 'image/webp';

  const form = new FormData();
  Object.entries({ format: banner.format, width, height, fps: FPS })
    .forEach(([key, value]) => form.append(key, value));
  for (let i = 0; i < count; i += 1) {
    drawBanner(ctx, i / FPS);
    form.append(`frame${i}`, await toBlob(canvas, type, 0.96), `${i}`);
    onProgress((i + 1) / count);
  }
  await api('/banner', { method: 'POST', form });
}
