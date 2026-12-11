// "Darker or brighter" in one slider, the rest folded away for those who want it
import { slider } from '../core/controls.js';
import { h } from '../core/dom.js';
import { t } from '../core/telegram.js';

// far enough to turn a picture almost white or black. Below -100 contrast and
// saturation would turn the colours inside out, so they only go further up.
const RANGES = {
  light: [-250, 250],
  exposure: [-300, 300],
  contrast: [-100, 300],
  saturation: [-100, 300],
  warmth: [-300, 300],
};

const control = (settings, key, label, onInput) => slider(label, ...RANGES[key], settings[key] || 0, (value) => {
  settings[key] = value;
  onInput?.();
}, 0);

/** settings: anything that keeps the values of ADJUST_KEYS, e.g. an image layer */
export function adjustControls(settings, onInput) {
  const details = h('details', { class: 'fine', open: !!settings.fineOpen },
    h('summary', {}, t('Детальніше', 'More')),
    control(settings, 'exposure', t('Експозиція', 'Exposure'), onInput),
    control(settings, 'contrast', t('Контраст', 'Contrast'), onInput),
    control(settings, 'saturation', t('Насиченість', 'Saturation'), onInput),
    control(settings, 'warmth', t('Холодніше ↔ тепліше', 'Cooler ↔ warmer'), onInput));
  details.addEventListener('toggle', () => { settings.fineOpen = details.open; });
  return [control(settings, 'light', t('☀️ Темніше ↔ яскравіше', '☀️ Darker ↔ brighter'), onInput), details];
}
