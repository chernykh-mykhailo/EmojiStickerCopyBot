// Actions on one sticker of a pack
import { api } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { splitEmojis } from '../../core/emojis.js';
import { askConfirm, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, toast } from '../../core/ui.js';
import { openPackSticker } from '../editor/open-pack-sticker.js';

export function openStickerSheet(pack, index, { reload, openEditor }) {
  const sticker = pack.stickers[index];
  const url = `/packs/${pack.name}/stickers/${sticker.uid}`;
  const emojis = h('input', { type: 'text', value: sticker.emoji || '', maxLength: 40 });

  const run = (action, done) => () => guard(async () => {
    await action();
    closeSheet();
    if (done) toast(done);
    await reload();
  });
  const patch = (json) => api(url, { method: 'PATCH', json });

  const edit = () => guard(async () => {
    toast(t('Відкриваю…', 'Opening…'));
    const note = await openPackSticker(pack, sticker);
    closeSheet();
    openEditor();
    if (note) toast(note);
  });

  openSheet(
    h('h2', {}, t('Емодзі стікера', 'Sticker emojis')),
    emojis,
    h('button', {
      class: 'wide',
      onclick: run(() => patch({ emojis: splitEmojis(emojis.value) }), t('Емодзі змінено', 'Emojis saved')),
    }, t('Зберегти емодзі', 'Save emojis')),
    h('button', { class: 'primary wide', onclick: edit }, t('✨ Ефекти та редагування', '✨ Effects and editing')),
    h('button', {
      class: 'wide',
      onclick: () => guard(async () => {
        toast(t('Ставлю обкладинку…', 'Setting the cover…'));
        await api(`${url}/cover`, { method: 'POST' });
        closeSheet();
        toast(t('Обкладинку змінено. Telegram покаже її за кілька хвилин', 'Cover changed. Telegram shows it within a few minutes'));
      }),
    }, t('⭐ Зробити обкладинкою паку', '⭐ Make it the pack cover')),
    h('div', { class: 'row' },
      h('button', {
        class: 'grow', disabled: index === 0, onclick: run(() => patch({ position: index - 1 })),
      }, t('← Раніше', '← Earlier')),
      h('button', {
        class: 'grow', disabled: index === pack.stickers.length - 1, onclick: run(() => patch({ position: index + 1 })),
      }, t('Пізніше →', 'Later →')),
    ),
    h('button', {
      class: 'danger wide',
      disabled: pack.stickers.length === 1,
      onclick: () => guard(async () => {
        const sure = await askConfirm(t('Видалити стікер з паку назавжди?', 'Delete the sticker for good?'));
        if (sure) await run(() => api(url, { method: 'DELETE' }), t('Видалено', 'Deleted'))();
      }),
    }, t('🗑 Видалити з паку', '🗑 Delete from pack')),
  );
}
