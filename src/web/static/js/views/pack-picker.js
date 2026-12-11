// Picking a sticker from the user's packs and turning it into a source
import { api } from '../core/api.js';
import { h } from '../core/dom.js';
import { stickerPreview } from '../core/sticker-preview.js';
import { t } from '../core/telegram.js';
import { guard, openSheet, toast } from '../core/ui.js';
import { loadPackSticker } from './editor/open-pack-sticker.js';

export async function openPackPicker(add) {
  const { packs } = await api('/packs');
  if (!packs.length) return toast(t('Паків ще нема', 'No packs yet'));
  const grid = h('div', { class: 'grid' });
  const select = h('select', { onchange: () => guard(show) },
    packs.map((p) => h('option', { value: p.name }, p.title)));

  async function show() {
    grid.replaceChildren(h('span', { class: 'muted' }, t('Завантажую…', 'Loading…')));
    let pack;
    try {
      pack = await api(`/packs/${select.value}`);
    } catch {
      // e.g. the pack was deleted in Telegram: say so instead of leaving a stale grid
      grid.replaceChildren(h('span', { class: 'muted' }, t('Цей пак недоступний у Telegram', 'This pack is not available in Telegram')));
      return;
    }
    grid.replaceChildren(...pack.stickers.map((sticker) => h('button', {
      class: 'tile',
      onclick: () => guard(async () => {
        toast(t('Завантажую…', 'Loading…'));
        add(await loadPackSticker(sticker));
      }),
    }, stickerPreview(sticker))));
  }

  openSheet(select, grid);
  return show();
}
