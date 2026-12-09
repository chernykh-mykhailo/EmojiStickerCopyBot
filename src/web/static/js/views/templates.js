// One text or logo applied to many templates at once
import { card, chips, colorInput, filePicker, paletteRow } from '../core/controls.js';
import { h } from '../core/dom.js';
import { FONTS, loadFont } from '../core/fonts.js';
import { createCanvas, loadSource } from '../core/media.js';
import { t } from '../core/telegram.js';
import { guard, toast } from '../core/ui.js';
import { MOTION_OPTIONS } from '../render/motion.js';
import { renderScene } from '../render/render.js';
import { createScene, shapeLayer } from '../render/scene.js';
import { TEMPLATES } from '../templates/index.js';
import { openPublishSheet } from './publish.js';

const THUMB = 128;

// Kept between tab switches
const state = {
  text: '', font: FONTS[0], logo: null, fill: '#2e4058', line: '#cfe8ff',
  motion: 'none', selected: new Set(),
};

function sceneFor(id) {
  const { fill, line, font, logo, motion } = state;
  const layer = shapeLayer(id, { text: state.text || 'ABC', fill, line, font, logo });
  return { ...createScene([layer]), motion };
}

export function templatesView() {
  const canvases = new Map(TEMPLATES.map(({ id }) => [id, createCanvas(THUMB, THUMB)]));
  const redraw = async () => {
    await loadFont(state.font, state.text);
    canvases.forEach((canvas, id) => {
      renderScene(canvas.getContext('2d'), { ...sceneFor(id), motion: 'none' }, 0, THUMB);
    });
  };

  const create = h('button', {
    class: 'primary wide',
    onclick: () => guard(async () => {
      if (!state.text && !state.logo) toast(t('Без тексту буде «ABC»', 'Without text you get "ABC"'));
      await openPublishSheet([...state.selected].map(sceneFor));
    }),
  });
  const updateButton = () => {
    create.disabled = !state.selected.size;
    create.textContent = t(`Створити пак (${state.selected.size})`, `Create pack (${state.selected.size})`);
  };

  const tiles = TEMPLATES.map(({ id }) => {
    const tile = h('button', {
      class: state.selected.has(id) ? 'tile on' : 'tile',
      onclick: () => {
        if (!state.selected.delete(id)) state.selected.add(id);
        tile.classList.toggle('on');
        updateButton();
      },
    }, canvases.get(id));
    return tile;
  });

  const selectAll = h('button', {
    onclick: () => {
      const all = state.selected.size !== TEMPLATES.length;
      TEMPLATES.forEach(({ id }) => (all ? state.selected.add(id) : state.selected.delete(id)));
      tiles.forEach((tile) => tile.classList.toggle('on', all));
      updateButton();
    },
  }, t('✓ Обрати всі', '✓ Select all'));

  const colors = h('div', { class: 'row' });
  const renderColors = () => colors.replaceChildren(
    colorInput(state.fill, (v) => { state.fill = v; redraw(); }),
    colorInput(state.line, (v) => { state.line = v; redraw(); }),
    h('span', { class: 'muted' }, t('фон і контур', 'fill and outline')),
  );
  renderColors();
  updateButton();
  redraw();

  return [
    h('h1', {}, t('Шаблони', 'Templates')),
    card(t('Текст або лого', 'Text or logo'),
      h('input', {
        type: 'text', value: state.text, maxLength: 20, placeholder: t('Твій текст', 'Your text'),
        oninput: (e) => { state.text = e.target.value; redraw(); },
      }),
      h('div', { class: 'row' },
        filePicker(t('⬆️ Лого / GIF', '⬆️ Logo / GIF'), 'image/*,video/*', async (file) => {
          state.logo = await loadSource(file);
          await redraw();
        }),
        h('button', { onclick: () => { state.logo = null; redraw(); } }, t('Прибрати', 'Remove')),
      ),
      chips(FONTS.map((f) => [f, f, `font-family:"${f}"`]), state.font, (v) => { state.font = v; redraw(); }),
    ),
    card(t('Кольори', 'Colors'),
      paletteRow((fill, line) => { Object.assign(state, { fill, line }); renderColors(); redraw(); }),
      colors,
    ),
    card(t('Рух', 'Motion'), chips(MOTION_OPTIONS, state.motion, (v) => { state.motion = v; })),
    card(null, h('div', { class: 'row' }, selectAll), h('div', { class: 'grid' }, tiles)),
    create,
  ];
}
