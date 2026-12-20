// The stickers of a pack: tap one to edit it, or pick several to change them all at once
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { stickerPreview } from '../../core/sticker-preview.js';
import { t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, toast } from '../../core/ui.js';
import { startBatch } from '../batch/state.js';
import { openStickerSheet } from './sticker-sheet.js';

export function stickerGrid(pack, { reload, openEditor, openGenerator }) {
  const root = h('div');
  let picked = null; // Set of uids while picking

  const toggle = (uid) => {
    if (!picked.delete(uid)) picked.add(uid);
    draw();
  };

  const tile = (sticker, index) => h('button', {
    class: picked?.has(sticker.uid) ? 'tile on' : 'tile',
    onclick: () => (picked
      ? toggle(sticker.uid)
      : openStickerSheet(pack, index, { reload, openEditor })),
  }, previews[index], h('small', {}, sticker.emoji));

  // made once: picking redraws the grid, the pictures stay
  const previews = pack.stickers.map(stickerPreview);

  const editPicked = () => guard(async () => {
    closeSheet();
    toast(t('Відкриваю в редакторі…', 'Opening in the editor…'));
    await startBatch(pack, pack.stickers.filter(({ uid }) => picked.has(uid)));
    openEditor();
  });
  const change = () => {
    if (!pack.generatorProject) return editPicked();
    openSheet(
      h('h2', {}, t('Як редагувати вибрані?', 'How do you want to edit the selection?')),
      h('button', { class: 'primary wide', onclick: editPicked },
        t('✂️ Редактор вибраних стікерів', '✂️ Edit the selected stickers')),
      h('button', { class: 'wide', onclick: () => { closeSheet(); openGenerator(pack, pack.generatorProject); } },
        pack.generatorProject.mode === 'letters'
          ? t('🔤 Відкрити проєкт літер', '🔤 Open letter project')
          : pack.generatorProject.mode === 'words'
            ? t('🔡 Відкрити проєкт слів', '🔡 Open word project')
            : t('✦ Відкрити проєкт символів', '✦ Open symbol project')),
      h('span', { class: 'muted' }, t(
        'Генератор відкриє вихідний проєкт усього паку. Щоб змінити лише позначені стікери, вибери редактор.',
        'The generator opens the source project for the whole pack. Choose the editor to change only the selected stickers.',
      )),
    );
  };

  const pickControls = () => {
    const all = picked.size === pack.stickers.length;
    return [
      h('div', { class: 'row' },
        h('button', {
          class: 'grow',
          onclick: () => {
            picked = new Set(all ? [] : pack.stickers.map(({ uid }) => uid));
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
        t(`✂️ Редагувати вибрані (${picked.size})`, `✂️ Edit the picked (${picked.size})`)),
    ];
  };

  function draw() {
    root.replaceChildren(card(
      picked ? t('Познач, які змінити', 'Pick the ones to change') : t('Стікери: натисни, щоб змінити', 'Stickers: tap to edit'),
      h('div', { class: 'grid' }, pack.stickers.map(tile)),
      ...(picked ? pickControls() : [h('div', { class: 'row' }, h('button', {
        class: 'grow',
        onclick: () => {
          picked = new Set();
          draw();
        },
      }, t('✂️ Змінити кілька одразу', '✂️ Change several at once')))]),
    ));
  }

  draw();
  return root;
}
