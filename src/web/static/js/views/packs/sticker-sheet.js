// Actions on one sticker of a pack
import { api, telegramFile } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { splitEmojis } from '../../core/emojis.js';
import { loadSource, withType } from '../../core/media.js';
import { askConfirm, t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet, toast } from '../../core/ui.js';
import { editSticker } from '../editor/state.js';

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
    const isTgs = sticker.format === 'animated';
    const blob = await telegramFile(isTgs ? sticker.thumb_id : sticker.file_id);
    editSticker(await loadSource(await withType(blob)), { packName: pack.name, uid: sticker.uid, type: pack.type });
    closeSheet();
    openEditor();
    if (isTgs) toast(t('Векторна анімація відкрита як картинка', 'Vector animation opened as a still'));
  });

  openSheet(
    h('h2', {}, t('Емодзі стікера', 'Sticker emojis')),
    emojis,
    h('button', {
      class: 'wide',
      onclick: run(() => patch({ emojis: splitEmojis(emojis.value) }), t('Емодзі змінено', 'Emojis saved')),
    }, t('Зберегти емодзі', 'Save emojis')),
    h('button', { class: 'primary wide', onclick: edit }, t('✨ Ефекти та редагування', '✨ Effects and editing')),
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
