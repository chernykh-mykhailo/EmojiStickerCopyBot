import { api } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { uploadSticker } from '../../render/export.js';
import { openPublishSheet } from '../publish.js';
import { addPanel } from './add-panel.js';
import { backdropPanel } from './backdrop-panel.js';
import { effectsPanel } from './effects-panel.js';
import { historyPanel, saveEditor } from './history.js';
import { layerPanel } from './layer-panel.js';
import { createStage } from './stage.js';
import { editor, resetEditor } from './state.js';
import { trimPanel } from './trim-panel.js';

async function replaceSticker() {
  const { packName, uid, type } = editor.replacing;
  toast(t('Зберігаю…', 'Saving…'));
  const asset = await uploadSticker(editor.scene, type);
  try {
    await api(`/packs/${packName}/stickers/${uid}`, { method: 'PATCH', json: { asset } });
  } catch (error) {
    if (error.message !== 'Sticker not found') throw error;
    // replaced or deleted since the editor was opened: the work can still be added
    editor.replacing = null;
    toast(t('Того стікера вже нема в паку. Натисни «Додати в пак»', 'That sticker is gone. Tap “Add to a pack”'), true);
    return;
  }
  resetEditor();
  toast(t('Стікер оновлено', 'Sticker updated'));
}

export function editorView(rerender) {
  const panel = h('div');
  const refresh = () => panel.replaceChildren(layerPanel(refresh));
  refresh();

  const save = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      if (!editor.scene.layers.length) throw new Error(t('Спершу додай щось', 'Add something first'));
      await saveEditor().catch(console.error); // history is a bonus, never fail the publish
      if (!editor.replacing) return openPublishSheet([editor.scene]);
      save.disabled = true;
      try {
        await replaceSticker();
        rerender();
      } finally {
        save.disabled = false;
      }
      return undefined;
    }),
  }, editor.replacing ? t('Замінити стікер у паку', 'Replace the sticker') : t('Додати в пак', 'Add to a pack'));

  const reset = h('button', {
    class: 'wide',
    onclick: () => guard(async () => {
      await saveEditor().catch(console.error); // clearing must never lose the work
      resetEditor();
      rerender();
    }),
  }, t('Очистити', 'Clear'));

  return [
    h('h1', {}, editor.replacing ? t('Редагування стікера', 'Edit sticker') : t('Редактор', 'Editor')),
    historyPanel(rerender),
    createStage(refresh),
    trimPanel(),
    addPanel(refresh),
    panel,
    backdropPanel(),
    effectsPanel(),
    save,
    h('div', { style: 'height:8px' }),
    reset,
  ];
}
