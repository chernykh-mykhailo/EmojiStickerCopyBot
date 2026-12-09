// A sheet with all shapes drawn, instead of a list of names
import { h } from '../core/dom.js';
import { createCanvas } from '../core/media.js';
import { t } from '../core/telegram.js';
import { closeSheet, openSheet } from '../core/ui.js';
import { renderScene } from '../render/render.js';
import { createScene, shapeLayer } from '../render/scene.js';
import { TEMPLATES } from '../templates/index.js';

const THUMB = 96;

export function openShapePicker(onPick) {
  const grid = h('div', { class: 'grid' }, TEMPLATES.map(({ id }) => {
    const canvas = createCanvas(THUMB, THUMB);
    renderScene(canvas.getContext('2d'), createScene([shapeLayer(id)]), 0, THUMB);
    return h('button', {
      class: 'tile',
      onclick: () => {
        closeSheet();
        onPick(id);
      },
    }, canvas);
  }));
  openSheet(h('h2', {}, t('Фігура', 'Shape')), grid);
}
