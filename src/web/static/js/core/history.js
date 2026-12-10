// A short list of past settings with thumbnails: tap one to get them back
import { h } from './dom.js';
import { historyFold } from './history-fold.js';
import { createCanvas, toBlob } from './media.js';
import { t } from './telegram.js';
import { guard, toast } from './ui.js';
import { renderScene } from '../render/render.js';

const MAX_SAVED = 12;
const THUMB = 160;

/** restore(entry) puts a saved entry back; the view is rebuilt afterwards */
export function createHistory({ table, title, restore }) {
  /** `key` tells equal settings apart: saving them again only moves them up */
  async function save(key, scene, data) {
    const canvas = createCanvas(THUMB, THUMB);
    renderScene(canvas.getContext('2d'), scene, 0, THUMB);
    const entry = { ...data, key, id: Date.now(), thumb: await toBlob(canvas) };
    const older = (await table.all()).sort((a, b) => b.id - a.id);
    const same = older.filter((old) => old.key === key);
    const extra = older.filter((old) => old.key !== key).slice(MAX_SAVED - 1);
    await Promise.all([...same, ...extra].map((old) => table.remove(old.id)));
    await table.put(entry);
  }

  function tile(entry, reload) {
    const url = URL.createObjectURL(entry.thumb);
    return h('div', { class: 'saved' },
      h('button', {
        class: 'tile',
        onclick: () => guard(async () => {
          await restore(entry);
          toast(t('Налаштування повернуто: можна міняти', 'Settings restored: go ahead and edit'));
          reload();
        }),
      }, h('img', { src: url, onload: () => URL.revokeObjectURL(url) })),
      h('button', {
        class: 'remove',
        'aria-label': t('Видалити', 'Delete'),
        onclick: () => guard(async () => {
          await table.remove(entry.id);
          reload();
        }),
      }, '✕'));
  }

  /** Fills itself after the entries are read, so the view opens at once */
  function panel(reload) {
    const box = h('div');
    table.all().then((entries) => {
      if (!entries.length) return;
      entries.sort((a, b) => b.id - a.id);
      box.append(historyFold(title, h('div', { class: 'grid history stickers' }, entries.map((entry) => tile(entry, reload)))));
    }).catch(console.error);
    return box;
  }

  return { save, panel };
}
