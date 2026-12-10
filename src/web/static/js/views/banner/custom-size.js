// Width and height typed by hand
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { banner, clampSide, LIMITS } from './state.js';

export function customSize(onChange) {
  const field = (key, side, label) => {
    const [min, max] = LIMITS[side];
    const input = h('input', {
      type: 'number', inputMode: 'numeric', min, max, value: banner[key], 'aria-label': label,
      // on "change", not on every key: "1" on the way to "1200" must not jump to the minimum
      onchange: () => {
        banner[key] = clampSide(input.value, side, banner[key]);
        input.value = banner[key];
        onChange();
      },
    });
    return h('label', { class: 'grow' }, h('span', { class: 'muted' }, `${label} (${min}–${max})`), input);
  };
  return h('div', { class: 'row custom-size' },
    field('customWidth', 'width', t('Ширина', 'Width')),
    field('customHeight', 'height', t('Висота', 'Height')));
}
