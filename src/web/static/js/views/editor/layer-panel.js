// Settings of the selected layer
import { card, chips, colorInput, paletteRow, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { t } from '../../core/telegram.js';
import { openShapePicker } from '../shape-picker.js';
import { keyControls } from './cutout-controls.js';
import { editor, raiseLayer, removeLayer } from './state.js';

const textInput = (layer) => h('input', {
  type: 'text',
  value: layer.text,
  maxLength: 40,
  oninput: (e) => {
    layer.text = e.target.value;
    loadFont(layer.font, layer.text);
  },
});

const fontChips = (layer) => chips(
  FONTS.map((f) => [f, f, `font-family:"${f}"`]),
  layer.font,
  (font) => {
    layer.font = font;
    loadFont(font, layer.text);
  },
);

const EXTRA = {
  text: (layer) => [
    textInput(layer),
    fontChips(layer),
    h('div', { class: 'row' },
      colorInput(layer.color, (v) => (layer.color = v)),
      colorInput(layer.stroke, (v) => (layer.stroke = v)),
      h('span', { class: 'muted' }, t('колір і обводка', 'color and stroke')),
    ),
    slider(t('Обводка', 'Stroke'), 0, 20, layer.strokeWidth, (v) => (layer.strokeWidth = v)),
  ],
  shape: (layer) => [
    textInput(layer),
    fontChips(layer),
    paletteRow((fill, line) => Object.assign(layer, { fill, line })),
  ],
  image: (layer, onChange) => [
    ...keyControls(layer, onChange),
    h('div', { class: 'row' },
      h('button', {
        onclick: () => openShapePicker((id) => { layer.crop = id; onChange(); }),
      }, layer.crop ? t('✂️ Інша форма', '✂️ Another shape') : t('✂️ Обрізати формою', '✂️ Crop to shape')),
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
  ],
};

export function layerPanel(onChange) {
  const layer = editor.selected;
  if (!layer) {
    return card(null, h('span', { class: 'muted' },
      t('Додай фото, GIF, текст або фігуру. Потім перетягни куди треба.',
        'Add a photo, GIF, text or shape, then drag it into place.')));
  }
  const act = (action) => () => {
    action(layer);
    onChange();
  };
  return card(t('Обраний шар', 'Selected layer'),
    ...EXTRA[layer.kind](layer, onChange),
    slider(t('Розмір', 'Size'), 10, 300, layer.size, (v) => (layer.size = v), 100),
    slider(t('Поворот', 'Rotation'), -180, 180, layer.angle, (v) => (layer.angle = v), 0),
    h('div', { class: 'row' },
      h('button', { onclick: act(raiseLayer) }, t('⬆️ Наверх', '⬆️ To front')),
      h('button', { class: 'danger', onclick: act(removeLayer) }, t('🗑 Видалити шар', '🗑 Delete layer')),
    ),
  );
}
