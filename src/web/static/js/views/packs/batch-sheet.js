// One change (a shape, light) for the picked stickers, shown on all of them before anything happens
import { telegramFile } from '../../core/api.js';
import { slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { createCanvas, loadSource, withType } from '../../core/media.js';
import { askConfirm, keepOpen, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy, toast } from '../../core/ui.js';
import { adjust, isAdjusted } from '../../render/adjust.js';
import { renderScene } from '../../render/render.js';
import { adjustControls } from '../adjust-controls.js';
import { becomesVideo } from '../editor/open-pack-sticker.js';
import { shapeStrip } from '../editor/shape-strip.js';
import { addCopies, changedScene, replaceSticker } from './change-sticker.js';

const PREVIEW = 160;
const MAX_SHOWN = 12; // redrawing more would make the sliders lag on a phone
const DEFAULT_SIZE = 96; // a little inside the edge, so no light rim is left around the picture

export function openBatchSheet(pack, stickers, { reload }) {
  const change = { crop: 'circle', shapeSize: DEFAULT_SIZE };
  const items = stickers.slice(0, MAX_SHOWN)
    .map((sticker) => ({ sticker, canvas: createCanvas(PREVIEW, PREVIEW), source: null }));
  const hidden = stickers.length - items.length;
  const replace = h('button', { class: 'primary wide' },
    t(`Замінити (${stickers.length})`, `Replace (${stickers.length})`));
  const add = h('button', { class: 'wide' },
    t(`➕ Додати як нові (${stickers.length})`, `➕ Add as new (${stickers.length})`));
  let running = false;

  const paint = ({ canvas, source }) => {
    if (!source) return;
    // light is applied to the small copy: many times less work than on the full picture
    const { crop, shapeSize } = change;
    renderScene(canvas.getContext('2d', { willReadFrequently: true }), changedScene(source, { crop, shapeSize }), 0, PREVIEW);
    adjust(canvas, change);
  };
  let frame = 0;
  const update = () => {
    replace.disabled = add.disabled = running || !(change.crop || isAdjusted(change));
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

  const progress = (button, done) => {
    button.textContent = t(`Обробляю ${done + 1} з ${stickers.length}…`, `Working on ${done + 1} of ${stickers.length}…`);
  };

  /** Runs one of the two actions with the sheet locked, then shows the pack again */
  const run = async (action) => {
    running = true;
    setSheetBusy(true);
    keepOpen(true);
    replace.disabled = add.disabled = true;
    try {
      await action({ ...change });
    } finally {
      keepOpen(false);
      closeSheet();
      await reload();
    }
  };

  replace.onclick = () => guard(async () => {
    const sure = await askConfirm(t(`Замінити стікерів: ${stickers.length}? Повернути як було не вийде.`,
      `Replace ${stickers.length} stickers? This cannot be undone.`));
    if (!sure) return;
    await run(async (chosen) => {
      let done = 0;
      try {
        // one at a time: the server encodes them, and Telegram limits the changes
        for (const sticker of stickers) {
          progress(replace, done);
          await replaceSticker(pack, sticker, chosen);
          done += 1;
        }
        toast(t(`Готово, змінено: ${done}`, `Done: ${done}`));
      } catch (error) {
        console.error(error);
        toast(t(`Змінено ${done} з ${stickers.length}. ${error.message}`,
          `Changed ${done} of ${stickers.length}. ${error.message}`), true);
      }
    });
  });

  // nothing is lost this way, so there is nothing to confirm
  add.onclick = () => guard(() => run(async (chosen) => {
    await addCopies(pack, stickers, chosen, (done) => progress(add, done));
    toast(t('Додаю в пак. Бот напише, коли буде готово', 'Adding to the pack. The bot will message you'));
  }));

  drawShapes();
  openSheet(
    h('h2', {}, t('Змінити вибрані', 'Change the picked')),
    h('div', { class: 'grid cut-preview' }, items.map(({ canvas }) => canvas)),
    hidden ? h('div', { class: 'muted' }, t(`і ще ${hidden}, зміняться так само`, `and ${hidden} more, changed the same way`)) : '',
    shapes,
    ...adjustControls(change, update),
    stickers.some(({ format }) => format === 'animated') ? h('div', { class: 'muted' }, becomesVideo()) : '',
    replace,
    add,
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
