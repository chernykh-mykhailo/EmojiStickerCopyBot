import { api } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { uploadSticker } from '../../render/export.js';
import { batchActions } from '../batch/actions.js';
import { batchStrip } from '../batch/strip.js';
import { openPublishSheet } from '../publish.js';
import { addPanel } from './add-panel.js';
import { backdropPanel } from './backdrop-panel.js';
import { effectsPanel } from './effects-panel.js';
import { historyPanel, saveEditor } from './history.js';
import { layerPanel } from './layer-panel.js';
import { createStage } from './stage.js';
import { editor, resetEditor } from './state.js';
import { trimPanel } from './trim-panel.js';
import { rememberTarget } from './work-target.js';

async function replaceSticker() {
  const { packName, uid, type } = editor.replacing;
  toast(t('Зберігаю…', 'Saving…'));
  const asset = await uploadSticker(editor.scene, type);
  let result;
  try {
    result = await api(`/packs/${packName}/stickers/${uid}`, { method: 'PATCH', json: { asset } });
  } catch (error) {
    if (error.message !== 'Sticker not found') throw error;
    // replaced or deleted since the editor was opened: the work can still be added
    editor.replacing = null;
    toast(t('Того стікера вже нема в паку. Натисни «Додати в пак»', 'That sticker is gone. Tap “Add to a pack”'), true);
    return;
  }
  // the replacement is a new sticker, the saved work must point at it
  const target = result.uid ? { packName, uid: result.uid, type } : null;
  await rememberTarget(editor.historyId, target).catch(console.error);
  resetEditor();
  toast(t('Стікер оновлено', 'Sticker updated'));
}

/** Adds the work as a new sticker and notes which one it becomes */
function addToPack(rerender, defaultTarget = null) {
  const workId = editor.historyId;
  return openPublishSheet([editor.scene], ([asset]) => {
    // the open work now belongs to the new sticker, or the next save would forget it
    if (editor.historyId === workId) {
      Object.assign(editor, { target: { asset }, replacing: null });
      rerender();
    }
    return rememberTarget(workId, { asset });
  }, defaultTarget?.type || 'custom_emoji', defaultTarget?.name || '');
}

export function editorView(rerender, defaultTarget = null) {
  const panel = h('div');
  const refresh = () => panel.replaceChildren(layerPanel(refresh));
  refresh();

  const keepWork = async () => {
    if (!editor.scene.layers.length) throw new Error(t('Спершу додай щось', 'Add something first'));
    await saveEditor().catch(console.error); // history is a bonus, never fail the publish
  };

  const save = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      await keepWork();
      if (!editor.replacing) return addToPack(rerender, defaultTarget);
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

  const asNew = editor.replacing && h('button', {
    class: 'wide',
    onclick: () => guard(async () => {
      await keepWork();
      await addToPack(rerender, defaultTarget);
    }),
  }, t('➕ Додати як новий', '➕ Add as a new one'));

  const reset = h('button', {
    class: 'wide',
    onclick: () => guard(async () => {
      await saveEditor().catch(console.error); // clearing must never lose the work
      resetEditor();
      rerender();
    }),
  }, t('Очистити', 'Clear'));

  if (editor.batch) {
    const stage = createStage(refresh);
    stage.prepend(batchStrip()); // pinned together with the preview
    return [
      h('h1', {}, t(`Стікерів: ${editor.batch.stickers.length}`, `${editor.batch.stickers.length} stickers`)),
      stage,
      addPanel(refresh),
      panel,
      backdropPanel(),
      effectsPanel(),
      ...batchActions(rerender),
    ];
  }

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
    ...(asNew ? [asNew, h('div', { style: 'height:8px' })] : []),
    reset,
  ];
}
