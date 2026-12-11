// One change for all the picked stickers, shown on them before anything happens
import { h } from '../../core/dom.js';
import { askConfirm, keepOpen, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, setSheetBusy, toast } from '../../core/ui.js';
import { becomesVideo } from '../editor/open-pack-sticker.js';
import { batchPreview } from './batch-preview.js';
import { batchSettings, changesAnything, newChange } from './batch-settings.js';
import { addCopies, replaceSticker } from './change-sticker.js';

export function openBatchSheet(pack, stickers, { reload }) {
  const change = newChange();
  const preview = batchPreview(stickers, change);
  const replace = h('button', { class: 'primary wide' },
    t(`Замінити (${stickers.length})`, `Replace (${stickers.length})`));
  const add = h('button', { class: 'wide' },
    t(`➕ Додати як нові (${stickers.length})`, `➕ Add as new (${stickers.length})`));
  let running = false;

  const update = () => {
    replace.disabled = add.disabled = running || !changesAnything(change);
    preview.update();
  };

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
      // a copy: a slider touched meanwhile must not change the ones still waiting
      await action({ layer: { ...change.layer }, scene: { ...change.scene } });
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

  openSheet(
    h('h2', {}, t('Змінити вибрані', 'Change the picked')),
    preview.element,
    batchSettings(change, update),
    stickers.some(({ format }) => format === 'animated') ? h('div', { class: 'muted' }, becomesVideo()) : '',
    replace,
    add,
  );
}
