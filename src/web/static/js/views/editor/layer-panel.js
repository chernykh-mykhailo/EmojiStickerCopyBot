// Settings of the selected layer
import { card, chips, colorInput, paletteRow, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { t } from '../../core/telegram.js';
import { imageFolds } from './image-folds.js';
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
  image: () => [],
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
      // the picture that differs from sticker to sticker has to stay
      layer === editor.batch?.layer ? null
        : h('button', { class: 'danger', onclick: act(removeLayer) }, t('🗑 Видалити шар', '🗑 Delete layer')),
    ),
    ...(layer.kind === 'image' ? imageFolds(layer, onChange) : []),
  );
}
