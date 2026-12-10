// Font, colors, picture and motion of the templates: folded sections on the page itself
import { chips, colorInput, filePicker, paletteRow, slider } from '../core/controls.js';
import { h } from '../core/dom.js';
import { FONTS } from '../core/fonts.js';
import { loadSource } from '../core/media.js';
import { t } from '../core/telegram.js';
import { guard } from '../core/ui.js';
import { MOTION_OPTIONS } from '../render/motion.js';
import { openPackPicker } from './pack-picker.js';

/** A folded section; refresh() rebuilds its content and keeps it open */
function section(title, build) {
  const body = h('div', { class: 'fold-body' });
  const box = h('details', { class: 'fold' }, h('summary', {}, title), body);
  box.refresh = () => body.replaceChildren(...build());
  box.refresh();
  return box;
}

export function styleSections(state, redraw) {
  const colors = () => [
    paletteRow((fill, line) => { Object.assign(state, { fill, line }); sections.colors.refresh(); redraw(); }),
    h('div', { class: 'row' },
      colorInput(state.fill, (v) => { state.fill = v; redraw(); }),
      colorInput(state.line, (v) => { state.line = v; redraw(); }),
      h('span', { class: 'muted' }, t('фон і контур', 'fill and outline'))),
  ];

  const picture = () => {
    const use = async (source) => {
      state.logo = source;
      state.fillShape = true; // a photo is usually meant as the background
      await redraw();
      sections.picture.refresh();
    };
    const set = (key) => (v) => { state[key] = v; redraw(); };
    return [
      h('div', { class: 'row' },
        filePicker(t('⬆️ Фото / GIF', '⬆️ Photo / GIF'), 'image/*,video/*', async (file) => use(await loadSource(file))),
        h('button', { onclick: () => guard(() => openPackPicker(use)) }, t('📦 З паку', '📦 From pack')),
        h('button', {
          onclick: () => {
            Object.assign(state, { logo: null, zoom: 100, shiftX: 0, shiftY: 0 });
            redraw();
          },
        }, t('Прибрати', 'Remove'))),
      chips(
        [[false, t('Всередині форми', 'Inside the shape')], [true, t('Заливає форму', 'Fills the shape')]],
        state.fillShape,
        set('fillShape'),
      ),
      slider(t('Масштаб', 'Zoom'), 50, 300, state.zoom, set('zoom'), 100),
      slider(t('← Зсув →', '← Shift →'), -50, 50, state.shiftX, set('shiftX'), 0),
      slider(t('↑ Зсув ↓', '↑ Shift ↓'), -50, 50, state.shiftY, set('shiftY'), 0),
    ];
  };

  const sections = {
    picture: section(t('📷 Фото або стікер', '📷 Photo or sticker'), picture),
    font: section(t('🔤 Шрифт', '🔤 Font'), () => [
      chips(FONTS.map((f) => [f, f, `font-family:"${f}"`]), state.font, (v) => { state.font = v; redraw(); }),
    ]),
    colors: section(t('🎨 Кольори', '🎨 Colors'), colors),
    motion: section(t('✨ Рух', '✨ Motion'), () => [
      chips(MOTION_OPTIONS, state.motion, (v) => { state.motion = v; }),
    ]),
  };
  return Object.values(sections);
}
