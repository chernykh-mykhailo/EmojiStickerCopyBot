// Font, colors, logo and motion of the templates, in a panel that leaves the grid visible
import { chips, colorInput, filePicker, paletteRow } from '../core/controls.js';
import { h } from '../core/dom.js';
import { FONTS } from '../core/fonts.js';
import { loadSource } from '../core/media.js';
import { t } from '../core/telegram.js';
import { closeSheet, openPanel } from '../core/ui.js';
import { MOTION_OPTIONS } from '../render/motion.js';

export function openStylePanel(state, redraw) {
  const colors = h('div', { class: 'row' });
  const renderColors = () => colors.replaceChildren(
    colorInput(state.fill, (v) => { state.fill = v; redraw(); }),
    colorInput(state.line, (v) => { state.line = v; redraw(); }),
    h('span', { class: 'muted' }, t('фон і контур', 'fill and outline')),
  );
  renderColors();

  openPanel(
    h('h2', {}, t('Шрифт', 'Font')),
    chips(FONTS.map((f) => [f, f, `font-family:"${f}"`]), state.font, (v) => { state.font = v; redraw(); }),
    h('h2', {}, t('Кольори', 'Colors')),
    paletteRow((fill, line) => { Object.assign(state, { fill, line }); renderColors(); redraw(); }),
    colors,
    h('h2', {}, t('Лого', 'Logo')),
    h('div', { class: 'row' },
      filePicker(t('⬆️ Лого / GIF', '⬆️ Logo / GIF'), 'image/*,video/*', async (file) => {
        state.logo = await loadSource(file);
        await redraw();
      }),
      h('button', { onclick: () => { state.logo = null; redraw(); } }, t('Прибрати', 'Remove')),
    ),
    h('h2', {}, t('Рух', 'Motion')),
    chips(MOTION_OPTIONS, state.motion, (v) => { state.motion = v; }),
    h('button', { class: 'primary wide', onclick: closeSheet }, t('Готово', 'Done')),
  );
}
