// One change (a shape, light) for the picked stickers, shown on all of them before anything happens
import { telegramFile } from '../../core/api.js';
import { slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { createCanvas, loadSource, withType } from '../../core/media.js';
import { askConfirm, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy, toast } from '../../core/ui.js';
import { isAdjusted } from '../../render/adjust.js';
import { renderScene } from '../../render/render.js';
import { adjustControls } from '../adjust-controls.js';
import { shapeStrip } from '../editor/shape-strip.js';
import { changeSticker, changedScene } from './change-sticker.js';

const PREVIEW = 160;
const DEFAULT_SIZE = 96; // a little inside the edge, so no light rim is left around the picture

export function openBatchSheet(pack, stickers, { reload }) {
  const change = { crop: 'circle', shapeSize: DEFAULT_SIZE };
  const items = stickers.map((sticker) => ({ sticker, canvas: createCanvas(PREVIEW, PREVIEW), source: null }));
  const start = h('button', { class: 'primary wide' },
    t(`Застосувати (${stickers.length})`, `Apply (${stickers.length})`));
  let running = false;

  const paint = ({ canvas, source }) => {
    if (source) renderScene(canvas.getContext('2d'), changedScene(source, change), 0, PREVIEW);
  };
  let frame = 0;
  const update = () => {
    start.disabled = running || !(change.crop || isAdjusted(change));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => items.forEach(paint));
  };

  const shapes = h('div', { class: 'batch-shape' });
  const drawShapes = () => shapes.replaceChildren(
    ...shapeStrip(change, () => {
      drawShapes();
      update();
    }),
    ...(change.crop ? [slider(t('Розмір форми', 'Shape size'), 50, 100, change.shapeSize, (value) => {
      change.shapeSize = value;
      update();
    }, DEFAULT_SIZE)] : []),
  );

  start.onclick = () => guard(async () => {
    const sure = await askConfirm(t(`Замінити стікерів: ${stickers.length}? Повернути як було не вийде.`,
      `Replace ${stickers.length} stickers? This cannot be undone.`));
    if (!sure) return;

    running = true;
    setSheetBusy(true);
    start.disabled = true;
    const chosen = { ...change };
    let done = 0;
    try {
      // one at a time: the server encodes them, and Telegram limits the changes
      for (const sticker of stickers) {
        start.textContent = t(`Обробляю ${done + 1} з ${stickers.length}…`, `Working on ${done + 1} of ${stickers.length}…`);
        await changeSticker(pack, sticker, chosen);
        done += 1;
      }
      toast(t(`Готово, змінено: ${done}`, `Done: ${done}`));
    } catch (error) {
      console.error(error);
      toast(t(`Змінено ${done} з ${stickers.length}. ${error.message}`,
        `Changed ${done} of ${stickers.length}. ${error.message}`), true);
    }
    closeSheet();
    await reload();
  });

  drawShapes();
  openSheet(
    h('h2', {}, t('Змінити вибрані', 'Change the picked')),
    h('div', { class: 'grid cut-preview' }, items.map(({ canvas }) => canvas)),
    shapes,
    ...adjustControls(change, update),
    start,
  );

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
}
