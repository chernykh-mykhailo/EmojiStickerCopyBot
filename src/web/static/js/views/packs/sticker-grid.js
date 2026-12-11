// The stickers of a pack: tap one to edit it, or pick several to change them all at once
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { stickerPreview } from '../../core/sticker-preview.js';
import { t } from '../../core/telegram.js';
import { openBatchSheet } from './batch-sheet.js';
import { openStickerSheet } from './sticker-sheet.js';

// a vector animation can only be opened as a still picture: changing it would stop it
const canChange = (sticker) => sticker.format !== 'animated';

export function stickerGrid(pack, { reload, openEditor }) {
  const root = h('div');
  const changeable = pack.stickers.filter(canChange);
  let picked = null; // Set of uids while picking

  const toggle = (uid) => {
    if (!picked.delete(uid)) picked.add(uid);
    draw();
  };

  const tile = (sticker, index) => h('button', {
    class: picked?.has(sticker.uid) ? 'tile on' : 'tile',
    disabled: Boolean(picked) && !canChange(sticker),
    onclick: () => (picked
      ? toggle(sticker.uid)
      : openStickerSheet(pack, index, { reload, openEditor })),
  }, previews[index], h('small', {}, sticker.emoji));

  // made once: picking redraws the grid, the pictures stay
  const previews = pack.stickers.map(stickerPreview);

  const change = () => openBatchSheet(pack, changeable.filter(({ uid }) => picked.has(uid)), { reload });

  const pickControls = () => {
    const all = picked.size === changeable.length;
    return [
      h('div', { class: 'row' },
        h('button', {
          class: 'grow',
          onclick: () => {
            picked = new Set(all ? [] : changeable.map(({ uid }) => uid));
            draw();
          },
        }, all ? t('Зняти всі', 'Select none') : t('Обрати всі', 'Select all')),
        h('button', {
          class: 'grow',
          onclick: () => {
            picked = null;
            draw();
          },
        }, t('Скасувати', 'Cancel')),
      ),
      h('button', { class: 'primary wide', disabled: !picked.size, onclick: change },
        t(`✂️ Форма і світло (${picked.size})`, `✂️ Shape and light (${picked.size})`)),
    ];
  };

  function draw() {
    root.replaceChildren(card(
      picked ? t('Познач, які змінити', 'Pick the ones to change') : t('Стікери: натисни, щоб змінити', 'Stickers: tap to edit'),
      h('div', { class: 'grid' }, pack.stickers.map(tile)),
      ...(picked ? pickControls() : [changeable.length ? h('div', { class: 'row' }, h('button', {
        class: 'grow',
        onclick: () => {
          picked = new Set();
          draw();
        },
      }, t('✂️ Змінити кілька одразу', '✂️ Change several at once'))) : null]),
    ));
  }

  draw();
  return root;
}
