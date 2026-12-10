// Choosing what flies across the banner
import { card, filePicker, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { createCanvas, loadSource } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { createScene, shapeLayer } from '../../render/scene.js';
import { openPackPicker } from '../pack-picker.js';
import { openShapePicker } from '../shape-picker.js';
import { banner } from './state.js';

const SIDE = 256;
const MAX_ITEMS = 12;

export function templateSource(id) {
  const canvas = createCanvas(SIDE, SIDE);
  renderScene(canvas.getContext('2d'), createScene([shapeLayer(id)]), 0, SIDE);
  return { img: canvas, frames: 1, fps: 0, w: SIDE, h: SIDE, shape: id };
}

export function itemsPanel(onChange) {
  const add = (source) => {
    if (banner.items.length >= MAX_ITEMS) return toast(t('Максимум 12', 'Up to 12'), true);
    banner.items.push(source);
    toast(t('Додано', 'Added'));
    return onChange();
  };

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
      filePicker(t('📁 Свій файл', '📁 Upload'), 'image/*,video/*', async (file) => add(await loadSource(file))),
      h('button', { onclick: () => openShapePicker((id) => add(templateSource(id))) }, t('➕ Фігура', '➕ Shape')),
    ),
    slider(t('Розмір', 'Size'), 15, 80, banner.itemSize, (v) => (banner.itemSize = v)),
    slider(t('Відступ', 'Gap'), 0, 150, banner.gap, (v) => (banner.gap = v)),
  );
}
