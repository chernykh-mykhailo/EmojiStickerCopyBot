// The picked stickers as they will look, redrawn while the settings are moved
import { telegramFile } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { createCanvas, drawSource, loadSource, withType } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { ADJUST_KEYS, adjust, isAdjusted } from '../../render/adjust.js';
import { renderScene } from '../../render/render.js';
import { changedScene } from './change-sticker.js';

const PREVIEW = 160;
const MAX_SHOWN = 8; // redrawing more would make the sliders lag on a phone
const FRAME_MS = 100; // enough to see how a movement looks

const UNLIT = Object.fromEntries(ADJUST_KEYS.map((key) => [key, 0]));

/** Light is applied to the small copy: many times less work than on the full picture */
function lit(source, settings) {
  const canvas = createCanvas(source.w, source.h);
  drawSource(canvas.getContext('2d', { willReadFrequently: true }), source, 0, 0, 0, canvas.width, canvas.height);
  return { img: adjust(canvas, settings), w: canvas.width, h: canvas.height, frames: 1, fps: 0 };
}

/** {element, update}: call update after the change is edited */
export function batchPreview(stickers, change) {
  const items = stickers.slice(0, MAX_SHOWN)
    .map((sticker) => ({ sticker, canvas: createCanvas(PREVIEW, PREVIEW), source: null }));
  const hidden = stickers.length - items.length;

  const paint = ({ canvas, source }) => {
    if (!source) return;
    const picture = isAdjusted(change.layer) ? lit(source, change.layer) : source;
    const scene = changedScene(picture, { ...change, layer: { ...change.layer, ...UNLIT } });
    renderScene(canvas.getContext('2d'), scene, performance.now() / 1000, PREVIEW);
  };
  let frame = 0;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => items.forEach(paint));
  };

  const element = h('div', { class: 'cut-preview' },
    h('div', { class: 'grid' }, items.map(({ canvas }) => canvas)),
    hidden ? h('div', { class: 'muted' }, t(`і ще ${hidden}, зміняться так само`, `and ${hidden} more, changed the same way`)) : null,
  );

  // a chosen movement is played; the timer ends with the sheet
  const player = setInterval(() => {
    if (!element.isConnected) clearInterval(player);
    else if (change.scene.motion !== 'none') update();
  }, FRAME_MS);

  // thumbnails are enough for a preview; the full files are loaded when applying
  for (const item of items) {
    const { thumb_id: thumb, file_id: file } = item.sticker;
    telegramFile(thumb || file)
      .then(async (blob) => {
        item.source = await loadSource(await withType(blob));
        paint(item);
      })
      .catch(console.error);
  }
  return { element, update };
}
