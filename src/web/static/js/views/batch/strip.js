// The stickers of the batch above the editor: one row, or all of them on request.
// Only the row follows the sliders live, the rest catch up once they stop.
// Tapping one shows it large underneath, where layers can be dragged.
import { telegramFile } from '../../core/api.js';
import { h } from '../../core/dom.js';
import { createCanvas, loadSource, withType } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { settingsKey } from '../editor/snapshot.js';
import { editor } from '../editor/state.js';
import { sceneWith, showSticker } from './state.js';

const ROW = 5;
const SIDE = 120;
const TICK_MS = 150;
const QUIET_MS = 500; // without changes before the others are redrawn
const PER_TICK = 2;

export function batchStrip() {
  const { batch } = editor;
  let key = '';
  let changedAt = 0;

  const items = batch.stickers.map((sticker) => {
    const canvas = createCanvas(SIDE, SIDE);
    const button = h('button', {
      class: 'tile',
      onclick: () => guard(async () => {
        // a second tap on the same one puts the large view away
        batch.zoomed = !(batch.zoomed && batch.current === sticker.uid);
        const loading = showSticker(sticker);
        arrange();
        await loading;
      }),
    }, canvas);
    return { sticker, canvas, button, source: null, loading: false, drawn: null };
  });

  /** The row that holds the sticker open in the editor */
  const row = () => {
    const current = Math.max(0, items.findIndex(({ sticker }) => sticker.uid === batch.current));
    const start = current - (current % ROW);
    return items.slice(start, start + ROW);
  };

  // thumbnails are enough here, and only those that are looked at are fetched
  const load = (item) => {
    if (item.loading) return;
    item.loading = true;
    const { thumb_id: thumb, file_id: file } = item.sticker;
    telegramFile(thumb || file)
      .then(async (blob) => (item.source = await loadSource(await withType(blob))))
      .catch(console.error);
  };

  const paint = (item) => {
    renderScene(item.canvas.getContext('2d'), sceneWith(editor.scene, batch.layer, item.source), 0, SIDE);
    item.drawn = key;
  };

  const toggle = h('button', {
    onclick: () => {
      batch.expanded = !batch.expanded;
      arrange();
    },
  });
  // next to each other, so they take one line: the hint, or the way back once enlarged
  const hint = h('span', { class: 'muted' }, t('👆 збільшити', '👆 tap to zoom'));
  const shrink = h('button', {
    onclick: () => {
      batch.zoomed = false;
      arrange();
    },
  }, t('✕ Сховати велике', '✕ Hide the big one'));
  const element = h('div', { class: 'batch-strip' },
    h('div', { class: 'grid' }, items.map(({ button }) => button)),
    h('div', { class: 'batch-row' }, items.length > ROW ? toggle : null, hint, shrink),
  );

  function arrange() {
    const visible = new Set(row());
    for (const item of items) {
      item.button.hidden = !batch.expanded && !visible.has(item);
      item.button.classList.toggle('current', batch.zoomed && item.sticker.uid === batch.current);
    }
    element.classList.toggle('zoomed', batch.zoomed);
    hint.hidden = batch.zoomed;
    shrink.hidden = !batch.zoomed;
    element.classList.toggle('open', batch.expanded);
    toggle.textContent = batch.expanded
      ? t('▴ Згорнути', '▴ Less')
      : t(`▾ Показати всі (${items.length})`, `▾ Show all (${items.length})`);
  }

  function tick() {
    const now = settingsKey(editor.scene);
    if (now !== key) {
      key = now;
      changedAt = Date.now();
    }
    const live = row();
    const quiet = Date.now() - changedAt > QUIET_MS;
    const others = batch.expanded && quiet ? items.filter((item) => !live.includes(item)) : [];
    [...live, ...others].forEach(load);
    const stale = (item) => item.source && item.drawn !== key;
    live.filter(stale).forEach(paint);
    others.filter(stale).slice(0, PER_TICK).forEach(paint);
  }

  arrange();
  // the timer ends when the editor is left
  const timer = setInterval(() => (element.isConnected ? tick() : clearInterval(timer)), TICK_MS);
  return element;
}
