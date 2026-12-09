// One pack: title and stickers
import { api } from '../../core/api.js';
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { stickerPreview } from '../../core/sticker-preview.js';
import { askConfirm, t, tg } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { openStickerSheet } from './sticker-sheet.js';

const stickerTile = (sticker, onClick) =>
  h('button', { class: 'tile', onclick: onClick }, stickerPreview(sticker), h('small', {}, sticker.emoji));

export async function packDetail(name, { back, openEditor }) {
  const root = h('div');

  async function load() {
    const pack = await api(`/packs/${name}`);
    const title = h('input', { type: 'text', value: pack.title, maxLength: 64 });
    const rename = () => guard(async () => {
      const result = await api(`/packs/${name}`, { method: 'PATCH', json: { title: title.value } });
      title.value = result.title;
      toast(t('Перейменовано', 'Renamed'));
    });
    const link = `https://t.me/addstickers/${name}`;
    const forget = () => guard(async () => {
      const sure = await askConfirm(t('Прибрати пак зі списку бота? У Telegram він залишиться.',
        'Remove the pack from the list? It stays in Telegram.'));
      if (!sure) return;
      await api(`/packs/${name}`, { method: 'DELETE' });
      back();
    });

    root.replaceChildren(
      h('div', { class: 'row' }, h('button', { onclick: back }, '←'), h('h1', { class: 'grow' }, pack.title)),
      card(t('Назва', 'Title'),
        h('div', { class: 'row' },
          h('div', { class: 'grow' }, title),
          h('button', { class: 'primary', onclick: rename }, '✓'),
        ),
      ),
      card(t('Стікери: натисни, щоб змінити', 'Stickers: tap to edit'),
        h('div', { class: 'grid' }, pack.stickers.map((sticker, index) =>
          stickerTile(sticker, () => openStickerSheet(pack, index, { reload: load, openEditor })))),
      ),
      h('div', { class: 'row' },
        h('button', {
          class: 'grow primary',
          onclick: () => (tg?.initData ? tg.openTelegramLink(link) : window.open(link)),
        }, t('Відкрити в Telegram', 'Open in Telegram')),
        h('button', { class: 'danger', onclick: forget }, t('Прибрати', 'Remove')),
      ),
    );
  }

  await load();
  return root;
}
