// Saved editor work: tap one to bring back every layer and setting
import { h } from '../../core/dom.js';
import { loadFont } from '../../core/fonts.js';
import { historyFold } from '../../core/history-fold.js';
import { createCanvas, toBlob } from '../../core/media.js';
import { editorStore } from '../../core/store.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { rebuild } from './cutout-controls.js';
import { packScene, unpackScene } from './snapshot.js';
import { editor } from './state.js';
import { findSticker } from './work-target.js';

const MAX_SAVED = 12;
const THUMB = 160;

async function thumbnail(scene) {
  const canvas = createCanvas(THUMB, THUMB);
  renderScene(canvas.getContext('2d'), scene, 0, THUMB);
  return toBlob(canvas);
}

/** Keeps the current work; saving the same work again replaces its entry */
export async function saveEditor() {
  const { scene } = editor;
  if (!scene.layers.length) return;
  const entry = {
    id: editor.historyId ?? Date.now(),
    savedAt: Date.now(),
    thumb: await thumbnail(scene),
    target: editor.replacing || editor.target,
    ...(await packScene(scene)),
  };
  editor.historyId = entry.id;
  await editorStore.put(entry);
  const saved = (await editorStore.all()).sort((a, b) => b.savedAt - a.savedAt);
  await Promise.all(saved.slice(MAX_SAVED).map((old) => editorStore.remove(old.id)));
}

async function restore(entry) {
  const scene = await unpackScene(entry);
  await Promise.all(scene.layers.filter((l) => l.font).map((l) => loadFont(l.font, l.text)));
  // key color and smart cut-out are applied from the saved cut-out, no server work
  await Promise.all(scene.layers.filter((l) => l.kind === 'image' && (l.keyOn || l.smartOn)).map((l) => rebuild(l)));
  const replacing = await findSticker(entry.target);
  Object.assign(editor, {
    scene, selected: scene.layers.at(-1) ?? null, replacing, historyId: entry.id, target: entry.target ?? null, clip: null, batch: null,
  });
}

function tile(entry, reload) {
  const url = URL.createObjectURL(entry.thumb);
  return h('div', { class: 'saved' },
    h('button', {
      class: 'tile',
      onclick: () => guard(async () => {
        await restore(entry);
        toast(editor.replacing
          ? t('Роботу відновлено: можна замінити її стікер', 'Work restored: you can replace its sticker')
          : t('Роботу відновлено: можна міняти', 'Work restored: go ahead and edit'));
        reload();
      }),
    }, h('img', { src: url, onload: () => URL.revokeObjectURL(url) })),
    h('button', {
      class: 'remove',
      'aria-label': t('Видалити', 'Delete'),
      onclick: () => guard(async () => {
        await editorStore.remove(entry.id);
        if (editor.historyId === entry.id) editor.historyId = null;
        reload();
      }),
    }, '✕'));
}

/** Fills itself after the saved work is read, so the view opens at once */
export function historyPanel(reload) {
  const box = h('div');
  editorStore.all().then((entries) => {
    if (!entries.length) return;
    entries.sort((a, b) => b.savedAt - a.savedAt);
    box.append(historyFold(t('Мої роботи', 'My work'),
      h('div', { class: 'grid history stickers' }, entries.map((entry) => tile(entry, reload)))));
  }).catch(console.error);
  return box;
}
