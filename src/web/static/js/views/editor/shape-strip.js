// One row of shapes right above the sliders: tap and the preview changes at once
import { h } from '../../core/dom.js';
import { foldToggle } from '../../core/strip.js';
import { t } from '../../core/telegram.js';
import { TEMPLATES } from '../../templates/index.js';
import { shapeThumb } from '../shape-picker.js';

const thumbs = new Map(); // the panel is rebuilt often, the pictures never change

function thumb(id) {
  if (!thumbs.has(id)) thumbs.set(id, shapeThumb(id));
  return thumbs.get(id);
}

/** layer: anything with a `crop` field; none: whether "no shape" can be chosen */
export function shapeStrip(layer, onChange, { none = true } = {}) {
  const options = [...(none ? [null] : []), ...TEMPLATES.map(({ id }) => id)];
  const strip = h('div', { class: 'strip shapes' }, options.map((id) => h('button', {
    class: layer.crop === id ? 'tile on' : 'tile',
    onclick: () => {
      layer.crop = id;
      layer.shapeScroll = strip.scrollLeft;
      onChange(); // the sliders below depend on whether there is a shape
    },
  }, id ? thumb(id) : h('span', {}, t('Без', 'None')))));

  const toggle = foldToggle(strip, t('Усі форми', 'All shapes'));
  // the panel was just rebuilt: stay where the row was
  requestAnimationFrame(() => (strip.scrollLeft = layer.shapeScroll || 0));
  return [strip, h('div', { class: 'row' }, toggle)];
}
