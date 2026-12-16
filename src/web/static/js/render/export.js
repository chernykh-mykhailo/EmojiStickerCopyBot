// Scene -> encoded sticker stored on the server
import { api } from '../core/api.js';
import { createCanvas, toBlob } from '../core/media.js';
import { loadFont } from '../core/fonts.js';
import { renderScene } from './render.js';
import { CANVAS_SIZE, duration } from './scene.js';
import { createTgsAnimation } from './tgs.js';

const FPS = 15;
const MAX_SECONDS = 2.9;
const POSTER_TIME = 0.55;
export const SIDES = { custom_emoji: 100, regular: 512 };

async function renderFrames(scene, side) {
  const length = Math.min(duration(scene), MAX_SECONDS);
  const count = length ? Math.round(length * FPS) : 1;
  const full = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const output = createCanvas(side, side);
  const ctx = output.getContext('2d');
  ctx.imageSmoothingQuality = 'high';

  const frames = [];
  for (let i = 0; i < count; i += 1) {
    // Start the loop on a visually strong frame. Telegram can show only the
    // first frame when its own low-battery animation setting is enabled.
    renderScene(full.getContext('2d'), scene, POSTER_TIME + i / FPS, CANVAS_SIZE);
    ctx.clearRect(0, 0, side, side);
    ctx.drawImage(full, 0, 0, side, side);
    frames.push(await toBlob(output));
  }
  return frames;
}

export async function uploadSticker(scene, type, outputFormat = 'webm') {
  if (outputFormat === 'tgs') {
    await Promise.all(scene.layers.filter((layer) => layer.kind === 'text')
      .map((layer) => loadFont(layer.font, layer.text)));
    const animation = createTgsAnimation(scene);
    const { asset } = await api('/assets/tgs', { method: 'POST', json: { type, animation } });
    return asset;
  }
  const frames = await renderFrames(scene, SIDES[type]);
  const form = new FormData();
  form.append('type', type);
  form.append('fps', FPS);
  frames.forEach((frame, i) => form.append(`frame${i}`, frame, `${i}`));
  const { asset } = await api('/assets', { method: 'POST', form });
  return asset;
}
