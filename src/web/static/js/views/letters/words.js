// Batch word emoji generator inside the letters generator
import { card, chips } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { openPublishSheet } from '../publish.js';
import { STYLE_PRESETS, STYLE_PRESET_OPTIONS, style, wordScene } from './scene.js';

const MAX_WORDS = 120;
const MAX_PREVIEW_WORDS = 20;
const PREVIEW_SIZE = 112;

export function wordsView(rerender) {
  const root = h('div');
  const input = h('textarea', {
    rows: 5,
    placeholder: t('Введи слова, кожне з нового рядка\nMEOW\nLOVE\nПРИВІТ',
      'Enter one word per line\nMEOW\nLOVE\nHELLO'),
  });
  const preview = h('div', { class: 'words-preview' });
  const status = h('span', { class: 'muted' });
  const submit = h('button', {
    class: 'primary wide',
    onclick: () => guard(() => openPublishSheet(words().map(wordScene))),
  }, t('Створити emoji-пак зі слів', 'Create word emoji pack'));
  let animationFrame = 0;
  let tiles = [];
  let redrawToken = 0;

  const words = () => [...new Set(input.value.split(/\r?\n/).map((word) => word.trim()).filter(Boolean))]
    .slice(0, MAX_WORDS);

  const renderPreview = (time = 0.55) => {
    tiles.forEach(({ canvas, word }) => {
      renderScene(canvas.getContext('2d'), wordScene(word), time, PREVIEW_SIZE);
    });
  };

  const animatePreview = (now) => {
    animationFrame = requestAnimationFrame(animatePreview);
    if (!root.isConnected) return cancelAnimationFrame(animationFrame);
    renderPreview(now / 1000);
  };

  const redraw = () => {
    const raw = input.value.split(/\r?\n/).map((word) => word.trim()).filter(Boolean);
    const list = words();
    const shown = list.slice(0, MAX_PREVIEW_WORDS);
    status.textContent = raw.length > MAX_WORDS || list.length > MAX_PREVIEW_WORDS
      ? t(`У прев’ю перші ${shown.length}, у паку ${list.length} слів`,
        `Previewing the first ${shown.length}; the pack will contain ${list.length} words`)
      : t(`${list.length} слів`, `${list.length} words`);
    submit.disabled = !list.length;
    tiles = shown.map((word) => {
      const canvas = h('canvas', { width: PREVIEW_SIZE, height: PREVIEW_SIZE });
      return { canvas, word };
    });
    preview.replaceChildren(...tiles.map(({ canvas, word }) =>
      h('div', { class: 'word-tile' }, canvas, h('span', {}, word))));
    renderPreview();
    if (!animationFrame && tiles.length) animationFrame = requestAnimationFrame(animatePreview);
    const token = ++redrawToken;
    loadFont(style.font, list.join('')).then(() => {
      if (token === redrawToken) renderPreview();
    });
  };

  const applyPreset = (name) => {
    Object.assign(style, STYLE_PRESETS[name], { preset: name });
    style.color = style.gradientColors?.[0] || style.color;
    style.color2 = style.gradientColors?.[1] || style.color2;
    redraw();
  };

  input.addEventListener('input', redraw);
  redraw();

  return [
    h('h1', {}, t('Слова', 'Words')),
    card(t('Список слів', 'Word list'), input, status,
      h('span', { class: 'muted' }, t('Кожне слово стане окремим анімованим emoji.',
        'Each word becomes a separate animated emoji.'))),
    h('div', { class: 'words-preview-wrap' }, preview),
    card(t('Готовий стиль', 'Ready style'), chips(
      STYLE_PRESET_OPTIONS.map(([id, label]) => [id, label]), style.preset, applyPreset,
    )),
    card(t('Шрифт', 'Font'), chips(FONTS.map((font) => [font, font, `font-family:"${font}"`]), style.font, (font) => {
      style.font = font;
      redraw();
    })),
    h('div', { class: 'dock' }, submit),
  ];
}
