// Folded sections of a picture layer: light, background removal and cropping to a shape
import { slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { adjustControls } from '../adjust-controls.js';
import { cornerControls } from '../corner-controls.js';
import { keyControls } from './cutout-controls.js';
import { frameControls } from './frame-controls.js';
import { shapeStrip } from './shape-strip.js';
import { editor } from './state.js';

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
  ...shapeStrip(layer, onChange),
  ...(layer.crop ? [
    ...cornerControls(layer, onChange),
    // the shape with its frame; the picture inside stays as it is
    slider(t('Розмір фігури', 'Shape size'), 40, 150, layer.shapeSize, (v) => (layer.shapeSize = v), 100),
    slider(t('М’якість краю', 'Edge softness'), 0, 24, layer.edgeSoftness || 0, (v) => (layer.edgeSoftness = v), 0),
    slider(t('Масштаб фото', 'Photo zoom'), 100, 400, layer.zoom, (v) => (layer.zoom = v), 100),
    slider(t('Зсув ←→', 'Shift ←→'), -50, 50, layer.shiftX, (v) => (layer.shiftX = v), 0),
    slider(t('Зсув ↑↓', 'Shift ↑↓'), -50, 50, layer.shiftY, (v) => (layer.shiftY = v), 0),
    ...frameControls(layer, onChange),
  ] : []),
];

export const imageFolds = (layer, onChange) => [
  h('div', { class: 'folds' },
    fold(layer, 'light', t('☀️ Світло і колір', '☀️ Light and colour'), adjustControls(layer)),
    // a cut-out is made for one picture, it cannot be repeated on a batch
    layer === editor.batch?.layer ? null
      : fold(layer, 'bg', t('🧽 Прибрати фон фото', '🧽 Remove photo background'), keyControls(layer, onChange)),
    fold(layer, 'crop', t('✂️ Форма і рамка', '✂️ Shape and frame'), cropControls(layer, onChange))),
];
