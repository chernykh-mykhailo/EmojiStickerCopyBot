// One text or logo applied to many templates at once
import { h } from '../core/dom.js';
import { FONTS, loadFont } from '../core/fonts.js';
import { addPin } from '../core/pin.js';
import { foldToggle } from '../core/strip.js';
import { createCanvas } from '../core/media.js';
import { t } from '../core/telegram.js';
import { guard, toast } from '../core/ui.js';
import { renderScene } from '../render/render.js';
import { createScene, shapeLayer } from '../render/scene.js';
import { TEMPLATES } from '../templates/index.js';
import { openPublishSheet } from './publish.js';
import { templatesHistory } from './templates-history.js';
import { styleSections } from './templates-style.js';

const THUMB = 128;

// Kept between tab switches
const state = {
  text: '', font: FONTS[0], logo: null, fillShape: false, zoom: 100, shiftX: 0, shiftY: 0, fill: '#2e4058', line: '#cfe8ff',
  motion: 'none', selected: new Set(),
};

const history = templatesHistory(state);

function sceneFor(id) {
  const { fill, line, font, logo, fillShape, motion, zoom, shiftX, shiftY } = state;
  // a picture either sits inside the shape or fills it and is cut to its outline
  const picture = fillShape ? { photo: logo } : { logo };
  const layer = shapeLayer(id, { text: state.text || (logo ? '' : 'ABC'), fill, line, font, zoom, shiftX, shiftY, ...picture });
  return { ...createScene([layer]), motion };
}

export function templatesView(rerender) {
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
      const scenes = [...state.selected].map(sceneFor);
      await history.save(scenes[0]).catch(console.error); // history is a bonus, never fail the publish
      await openPublishSheet(scenes);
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

  updateButton();
  redraw();

  // Only the previews stay pinned: a strip and one small row of buttons
  const strip = h('div', { class: 'strip' }, tiles);
  const actions = h('div', { class: 'row' }, foldToggle(strip, t('Усі шаблони', 'All templates')));

  return [
    h('h1', {}, t('Шаблони', 'Templates')),
    history.panel(rerender),
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, h('input', {
        type: 'text', value: state.text, maxLength: 20, placeholder: t('Твій текст', 'Your text'),
        oninput: (e) => { state.text = e.target.value; redraw(); },
      })),
      selectAll),
    addPin(h('div', { class: 'pinned' }, strip, actions), 'templates', actions),
    h('div', { class: 'folds' }, styleSections(state, redraw)),
    h('div', { class: 'dock' }, create),
  ];
}
