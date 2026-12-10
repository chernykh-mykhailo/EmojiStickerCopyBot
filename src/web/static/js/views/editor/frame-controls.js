// The frame around a shaped picture
import { chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';

export const STYLES = [
  ['solid', t('Суцільна', 'Solid')],
  ['double', t('Подвійна', 'Double')],
  ['dashed', t('Пунктир', 'Dashed')],
  ['gradient', t('Градієнт', 'Gradient')],
  ['rainbow', t('Веселка', 'Rainbow')],
];

export function frameControls(layer, onChange) {
  const toggle = h('button', {
    class: layer.frame ? 'on' : '',
    onclick: () => {
      layer.frame = !layer.frame;
      onChange();
    },
  }, t('🖼 Рамка', '🖼 Frame'));
  if (!layer.frame) return [h('div', { class: 'row' }, toggle)];

  return [
    h('div', { class: 'row' },
      toggle,
      layer.frameStyle === 'rainbow' ? null : colorInput(layer.frameColor, (v) => (layer.frameColor = v)),
      layer.frameStyle === 'gradient' ? colorInput(layer.frameColor2, (v) => (layer.frameColor2 = v)) : null,
    ),
    chips(STYLES, layer.frameStyle, (style) => {
      layer.frameStyle = style;
      onChange(); // the color pickers depend on the style
    }),
    slider(t('Товщина рамки', 'Frame width'), 4, 56, layer.frameWidth, (v) => (layer.frameWidth = v), 18),
  ];
}
