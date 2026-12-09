// Folded sections of a picture layer: background removal and cropping to a shape
import { colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { openShapePicker } from '../shape-picker.js';
import { keyControls } from './cutout-controls.js';

/** A <details> that remembers on the layer whether it is open, because the panel is rebuilt on changes */
function fold(layer, key, title, children) {
  layer.folds ||= {};
  const box = h('details', { class: 'fold', open: !!layer.folds[key] },
    h('summary', {}, title),
    h('div', { class: 'fold-body' }, ...children));
  box.addEventListener('toggle', () => { layer.folds[key] = box.open; });
  return box;
}

const cropControls = (layer, onChange) => [
  h('div', { class: 'row' },
    h('button', {
      onclick: () => openShapePicker((id) => { layer.crop = id; layer.folds.crop = true; onChange(); }),
    }, layer.crop ? t('✂️ Інша форма', '✂️ Another shape') : t('✂️ Обрати форму', '✂️ Pick a shape')),
    layer.crop ? h('button', { onclick: () => { layer.crop = null; onChange(); } }, t('Без обрізання', 'No crop')) : null,
  ),
  ...(layer.crop ? [
    slider(t('Масштаб фото', 'Photo zoom'), 100, 400, layer.zoom, (v) => (layer.zoom = v), 100),
    slider(t('Зсув ←→', 'Shift ←→'), -50, 50, layer.shiftX, (v) => (layer.shiftX = v), 0),
    slider(t('Зсув ↑↓', 'Shift ↑↓'), -50, 50, layer.shiftY, (v) => (layer.shiftY = v), 0),
    h('div', { class: 'row' },
      h('button', { class: layer.frame ? 'on' : '', onclick: () => { layer.frame = !layer.frame; onChange(); } },
        t('🖼 Рамка', '🖼 Frame')),
      layer.frame ? colorInput(layer.frameColor, (v) => (layer.frameColor = v)) : null,
    ),
  ] : []),
];

export const imageFolds = (layer, onChange) => [
  h('div', { class: 'folds' },
    fold(layer, 'bg', t('🧽 Фон', '🧽 Background'), keyControls(layer, onChange)),
    fold(layer, 'crop', t('✂️ Форма', '✂️ Shape'), cropControls(layer, onChange))),
];
