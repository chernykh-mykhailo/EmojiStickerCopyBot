// Picking a sticker from the user's packs and turning it into a source
import { api, telegramFile } from '../core/api.js';
import { h } from '../core/dom.js';
import { loadSource, withType } from '../core/media.js';
import { stickerPreview } from '../core/sticker-preview.js';
import { t } from '../core/telegram.js';
import { guard, openSheet, toast } from '../core/ui.js';

// TGS cannot be drawn here, so animated stickers use their still thumbnail
async function stickerSource(sticker) {
  const isTgs = sticker.format === 'animated';
  const blob = await telegramFile(isTgs ? sticker.thumb_id : sticker.file_id);
  return loadSource(await withType(blob));
}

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
        const source = await stickerSource(sticker);
        add(source);
      }),
    }, stickerPreview(sticker))));
  }

  openSheet(select, grid);
  return show();
}
