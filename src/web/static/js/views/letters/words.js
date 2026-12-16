// Batch word emoji generator inside the letters generator
import { card, chips } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { addPin } from '../../core/pin.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { renderScene } from '../../render/render.js';
import { openPublishSheet } from '../publish.js';
import { STYLE_PRESETS, STYLE_PRESET_OPTIONS, style, wordScene } from './scene.js';

const MAX_WORDS = 120;
const MAX_PREVIEW_WORDS = 20;
const PREVIEW_SIZE = 112;
const PRESET_LABELS = {
  '🌈 Rainbow': '🌈 Веселка',
  '💗 Pink shimmer': '💗 Рожевий відблиск',
  '💎 Holographic': '💎 Голографія',
  '🔥 Fire': '🔥 Вогонь',
  '✨ Glitter': '✨ Блискітки',
  '💜 Neon': '💜 Неон',
  '🌊 Wave': '🌊 Хвиля',
  '🫧 Bounce': '🫧 Пружинка',
  '💡 Glowing font': '💡 Сяючий шрифт',
  '📼 Retro font': '📼 Ретро шрифт',
  '🚉 Table: light sweep': '🚉 Табло: світловий прохід',
  '🚉 Table: split-flap': '🚉 Табло: перегортання',
};

export function wordsView(rerender) {
  const root = h('div');
  let grouping = 'lines';
  let packType = 'custom_emoji';
  const input = h('textarea', {
    rows: 5,
    placeholder: t('Кожен рядок — окреме emoji\nMEOW\nLOVE\nПРИВІТ',
      'One line = one emoji\nMEOW\nLOVE\nHELLO'),
  });
  const preview = h('div', { class: 'words-preview' });
  const previewHost = addPin(
    h('div', { class: 'pinned words-pinned' }, h('div', { class: 'words-preview-wrap' }, preview)),
    'words',
  );
  const status = h('span', { class: 'muted' });
  const submit = h('button', {
    class: 'primary wide',
    onclick: () => guard(() => openPublishSheet(words().map(wordScene), undefined, packType)),
  }, t('Створити пак', 'Create pack'));
  let animationFrame = 0;
  let tiles = [];
  let redrawToken = 0;

  const words = (limit = true) => {
    const source = input.value.replace(/\r\n/g, '\n');
    const items = grouping === 'blocks'
      ? source.split(/\n\s*\n/).map((block) => block.split('\n').map((line) => line.trim()).filter(Boolean).join('\n'))
      : source.split('\n').map((line) => line.trim());
    const unique = [...new Set(items.filter(Boolean))];
    return limit ? unique.slice(0, MAX_WORDS) : unique;
  };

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
    const raw = words(false);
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

  const typePicker = chips([
    ['custom_emoji', t('😀 Emoji', '😀 Emoji')],
    ['regular', t('🎨 Стікери', '🎨 Stickers')],
  ], packType, (type) => { packType = type; });
  const groupingPicker = chips([
    ['lines', t('Кожен рядок', 'Each line')],
    ['blocks', t('Абзаци з переносами', 'Paragraphs with line breaks')],
  ], grouping, (next) => {
    grouping = next;
    redraw();
  });

  return [
    h('h1', {}, t('Слова', 'Words')),
    card(t('Текст', 'Text'), groupingPicker, input, status,
      h('span', { class: 'muted' }, t('У режимі «Абзаци» порожній рядок розділяє emoji, а звичайний перенос лишається всередині одного.',
        'In “Paragraphs” mode, an empty line separates emoji; regular line breaks stay inside one.'))),
    previewHost,
    card(t('Формат паку', 'Pack format'), typePicker,
      h('span', { class: 'muted' }, t('Стікери можна створювати з тією ж анімацією та стилем.',
        'Stickers use the same animation and style.'))),
    card(t('Готовий стиль', 'Ready style'), chips(
      STYLE_PRESET_OPTIONS.map(([id, label]) => [id, t(PRESET_LABELS[label] || label, label)]), style.preset, applyPreset,
    )),
    card(t('Шрифт', 'Font'), chips(FONTS.map((font) => [font, font, `font-family:"${font}"`]), style.font, (font) => {
      style.font = font;
      redraw();
    })),
    h('div', { class: 'dock' }, submit),
  ];
}
