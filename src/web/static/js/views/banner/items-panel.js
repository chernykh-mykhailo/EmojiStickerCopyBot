// Choosing what flies across the banner
import { api, telegramFile } from '../../core/api.js';
import { card, filePicker, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { createCanvas, loadSource, withType } from '../../core/media.js';
import { stickerPreview } from '../../core/sticker-preview.js';
import { t } from '../../core/telegram.js';
import { guard, openSheet, toast } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { createScene, shapeLayer } from '../../render/scene.js';
import { TEMPLATES } from '../../templates/index.js';
import { banner } from './state.js';

const SIDE = 256;
const MAX_ITEMS = 12;

function templateSource(id) {
  const canvas = createCanvas(SIDE, SIDE);
  renderScene(canvas.getContext('2d'), createScene([shapeLayer(id)]), 0, SIDE);
  return { img: canvas, frames: 1, fps: 0, w: SIDE, h: SIDE };
}

// TGS cannot be drawn here, so animated stickers use their still thumbnail
async function stickerSource(sticker) {
  const isTgs = sticker.format === 'animated';
  const blob = await telegramFile(isTgs ? sticker.thumb_id : sticker.file_id);
  return loadSource(await withType(blob));
}

async function openPackPicker(add) {
  const { packs } = await api('/packs');
  if (!packs.length) return toast(t('Паків ще нема', 'No packs yet'));
  const grid = h('div', { class: 'grid' });
  const select = h('select', { onchange: () => guard(show) },
    packs.map((p) => h('option', { value: p.name }, p.title)));

  async function show() {
    const pack = await api(`/packs/${select.value}`);
    grid.replaceChildren(...pack.stickers.map((sticker) => h('button', {
      class: 'tile',
      onclick: () => guard(async () => add(await stickerSource(sticker))),
    }, stickerPreview(sticker))));
  }

  openSheet(select, grid);
  return show();
}

export function itemsPanel(onChange) {
  const add = (source) => {
    if (banner.items.length >= MAX_ITEMS) return toast(t('Максимум 12', 'Up to 12'), true);
    banner.items.push(source);
    toast(t('Додано', 'Added'));
    return onChange();
  };

  const shapes = h('select', {
    onchange: () => {
      if (shapes.value) add(templateSource(shapes.value));
    },
  },
  h('option', { value: '' }, t('➕ Фігура…', '➕ Shape…')),
  TEMPLATES.map(({ id }) => h('option', { value: id }, id)));

  const list = h('div', { class: 'grid' }, banner.items.map((source, index) => {
    const canvas = createCanvas(96, 96);
    canvas.getContext('2d').drawImage(source.img, 0, 0, source.w, source.h, 0, 0, 96, 96);
    return h('button', {
      class: 'tile',
      onclick: () => {
        banner.items.splice(index, 1);
        onChange();
      },
    }, canvas, h('small', {}, '✕'));
  }));

  return card(t('Що летить по банеру', 'Banner items'),
    list,
    h('div', { class: 'row' },
      h('button', { onclick: () => guard(() => openPackPicker(add)) }, t('📦 З паку', '📦 From pack')),
      filePicker(t('🖼 Свій файл', '🖼 Upload'), 'image/*,video/*', async (file) => add(await loadSource(file))),
      h('div', { class: 'grow' }, shapes),
    ),
    slider(t('Розмір', 'Size'), 15, 80, banner.itemSize, (v) => (banner.itemSize = v)),
    slider(t('Відступ', 'Gap'), 0, 150, banner.gap, (v) => (banner.gap = v)),
  );
}
