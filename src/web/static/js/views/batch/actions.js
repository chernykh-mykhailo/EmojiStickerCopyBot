// The buttons under the editor while several stickers are being changed
import { h } from '../../core/dom.js';
import { askConfirm, keepOpen, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy, toast } from '../../core/ui.js';
import { becomesVideo } from '../editor/open-pack-sticker.js';
import { editor, resetEditor } from '../editor/state.js';
import { frozenScene } from './state.js';
import { addCopies, replaceSticker } from './upload.js';

/** Covers the editor while the stickers are made one by one */
async function working(total, action) {
  const status = h('h2', {});
  const progress = (done) => (status.textContent = t(`Обробляю ${done + 1} з ${total}…`, `Working on ${done + 1} of ${total}…`));
  progress(0);
  openSheet(status);
  setSheetBusy(true);
  keepOpen(true);
  try {
    await action(progress);
  } finally {
    keepOpen(false);
    closeSheet();
  }
}

async function replaceAll(rerender) {
  const { pack, stickers } = editor.batch;
  const total = stickers.length;
  const sure = await askConfirm(t(`Замінити стікерів: ${total}? Повернути як було не вийде.`,
    `Replace ${total} stickers? This cannot be undone.`));
  if (!sure) return;

  const sceneOf = frozenScene();
  let done = 0;
  try {
    // one at a time: the server encodes them, and Telegram limits the changes
    await working(total, async (progress) => {
      for (const sticker of stickers) {
        progress(done);
        await replaceSticker(pack, sticker, sceneOf);
        done += 1;
      }
    });
  } catch (error) {
    // the finished ones are out of the batch, so pressing again does the rest
    editor.batch.stickers = stickers.slice(done);
    editor.batch.current = editor.batch.stickers[0].uid;
    rerender();
    throw new Error(t(`Змінено ${done} з ${total}. ${error.message}`, `Changed ${done} of ${total}. ${error.message}`));
  }
  resetEditor();
  rerender();
  toast(t(`Готово, змінено: ${total}`, `Done: ${total}`));
}

async function addAll(rerender) {
  const { pack, stickers } = editor.batch;
  const sceneOf = frozenScene();
  await working(stickers.length, (progress) => addCopies(pack, stickers, sceneOf, progress));
  resetEditor();
  rerender();
  toast(t('Додаю в пак. Бот напише, коли буде готово', 'Adding to the pack. The bot will message you'));
}

export function batchActions(rerender) {
  const count = editor.batch.stickers.length;
  const animated = editor.batch.stickers.some(({ format }) => format === 'animated');
  return [
    animated ? h('p', { class: 'muted' }, becomesVideo()) : null,
    h('button', { class: 'primary wide', onclick: () => guard(() => replaceAll(rerender)) },
      t(`Замінити всі (${count})`, `Replace all (${count})`)),
    h('div', { style: 'height:8px' }),
    // nothing is lost this way, so there is nothing to confirm
    h('button', { class: 'wide', onclick: () => guard(() => addAll(rerender)) },
      t(`➕ Додати як нові (${count})`, `➕ Add as new (${count})`)),
    h('div', { style: 'height:8px' }),
    h('button', {
      class: 'wide',
      onclick: () => guard(async () => {
        const sure = await askConfirm(t('Скасувати? Усі налаштування пропадуть.', 'Cancel? All the settings will be lost.'));
        if (!sure) return;
        resetEditor();
        rerender();
      }),
    }, t('Скасувати', 'Cancel')),
  ].filter(Boolean);
}
