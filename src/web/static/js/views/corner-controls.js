// What to put where a round picture has white corners
import { chips, colorInput } from '../core/controls.js';
import { h } from '../core/dom.js';
import { t } from '../core/telegram.js';
import { cornerMode } from '../render/corners.js';

const MODES = [
  ['keep', t('Лишити', 'Keep')],
  ['zoom', t('Збільшити фото', 'Enlarge the photo')],
  ['blur', t('✨ Розмиття', '✨ Blur')],
  ['color', t('Колір', 'Colour')],
];

/** redraw: rebuilds the panel, the colour picker comes and goes */
export function cornerControls(layer, redraw) {
  const mode = cornerMode(layer);
  return [
    h('span', { class: 'muted' }, t('Білі кути навколо кружечка', 'White corners around a round photo')),
    chips(MODES, mode, (value) => {
      layer.corners = value;
      redraw();
    }),
    mode === 'color' ? h('div', { class: 'row' },
      colorInput(layer.cornerColor, (value) => (layer.cornerColor = value)),
      h('span', { class: 'muted' }, t('свій колір', 'your colour'))) : null,
  ].filter(Boolean);
}
