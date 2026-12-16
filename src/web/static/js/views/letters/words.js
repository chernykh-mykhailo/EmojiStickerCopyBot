// Batch word emoji generator inside the letters generator
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { addPin } from '../../core/pin.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { renderScene } from '../../render/render.js';
import { openPublishSheet } from '../publish.js';
import { applyStylePreset, STYLE_PRESET_OPTIONS, style, TILE_COLORS, wordScene } from './scene.js';

const MAX_WORDS = 120;
const MAX_PREVIEW_WORDS = 20;
const PREVIEW_SIZE = 96;
const MIN_WORD_SCALE = 0.65;
const MAX_WORD_SCALE = 1.6;
const clampScale = (value) => Math.min(MAX_WORD_SCALE, Math.max(MIN_WORD_SCALE, value));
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

export function wordsView(rerender, start = null) {
  const root = h('div');
  if (start?.project?.settings) Object.assign(style, start.project.settings);
  let grouping = start?.project?.grouping || 'lines';
  let packType = start?.target?.type || 'custom_emoji';
  const wordScales = { ...(start?.project?.scales || {}) };
  let selectedWord = start?.project?.selectedWord || '';
  const input = h('textarea', {
    rows: 5,
    value: start?.project?.text || '',
    placeholder: t('Кожен рядок — окреме emoji\nMEOW\nLOVE\nПРИВІТ',
      'One line = one emoji\nMEOW\nLOVE\nHELLO'),
  });
  const preview = h('div', { class: 'words-preview' });
  let showAll = false;
  const showAllButton = h('button', {
    onclick: () => { showAll = !showAll; redraw(); },
  }, 'Показати всі');
  const scaleLabel = h('span', {}, '—');
  const wordPicker = h('select', {
    onchange: () => {
      selectedWord = wordPicker.value;
      preview.querySelectorAll('.word-tile').forEach((item) => item.classList.toggle('selected', item.dataset.word === selectedWord));
      updateScaleControl();
      renderPreview();
    },
  });
  let scaleInput;
  const updateScaleControl = () => {
    const scale = wordScales[selectedWord] || 1;
    scaleLabel.textContent = selectedWord ? `${selectedWord.replace(/\n/g, ' ')} · ${Math.round(scale * 100)}%` : '—';
    wordPicker.value = selectedWord;
    if (scaleInput) {
      scaleInput.value = String(scale);
      scaleInput.style.setProperty('--fill', `${((scale - MIN_WORD_SCALE) / (MAX_WORD_SCALE - MIN_WORD_SCALE)) * 100}%`);
    }
  };
  const scaleCard = card(t('Масштаб вибраного емодзі', 'Selected emoji scale'),
    wordPicker,
    slider(scaleLabel, MIN_WORD_SCALE, MAX_WORD_SCALE, 1, (value) => {
      if (!selectedWord) return;
      wordScales[selectedWord] = clampScale(value);
      renderPreview();
      updateScaleControl();
    }, 1),
    h('button', {
      class: 'wide',
      onclick: () => {
        const scale = wordScales[selectedWord] || 1;
        words().forEach((word) => { wordScales[word] = scale; });
        renderPreview();
        updateScaleControl();
      },
    }, t('Застосувати масштаб до всіх', 'Apply scale to all')),
    h('span', { class: 'muted' }, t('Вибери слово зі списку або торкнись прев’ю. Масштабуй двома пальцями чи повзунком.',
      'Choose a word or tap its preview. Pinch to zoom or use the slider.')));
  scaleInput = scaleCard.querySelector('input[type="range"]');
  const scaleControl = scaleCard;
  const previewHost = addPin(
    h('div', { class: 'pinned words-pinned' }, h('div', { class: 'words-preview-wrap' }, preview)),
    'words',
  );
  const visibility = new WeakMap();
  const previewObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => visibility.set(entry.target, entry.isIntersecting));
  }, { root: previewHost.querySelector('.words-preview-wrap') });
  const status = h('span', { class: 'muted' });
  const submit = h('button', {
    class: 'primary wide',
    onclick: () => guard(() => openPublishSheet(words().map((word) => wordScene(word, wordScales[word] || 1)), undefined, packType,
      start?.target?.name || '', {
      mode: 'words', text: input.value, grouping, scales: { ...wordScales }, selectedWord,
      settings: { ...style },
      })),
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
      if (visibility.get(canvas) === false) return;
      renderScene(canvas.getContext('2d'), wordScene(word, wordScales[word] || 1), time, PREVIEW_SIZE);
    });
  };

  const animatePreview = (now) => {
    animationFrame = requestAnimationFrame(animatePreview);
    if (!root.isConnected) {
      cancelAnimationFrame(animationFrame);
      previewObserver.disconnect();
      return;
    }
    renderPreview(now / 1000);
  };

  const redraw = () => {
    const raw = words(false);
    const list = words();
    const shown = showAll ? list : list.slice(0, MAX_PREVIEW_WORDS);
    status.textContent = raw.length > MAX_WORDS || list.length > MAX_PREVIEW_WORDS
      ? t(`У прев’ю перші ${shown.length}, у паку ${list.length} слів`,
        `Previewing the first ${shown.length}; the pack will contain ${list.length} words`)
      : t(`${list.length} слів`, `${list.length} words`);
    submit.disabled = !list.length;
    showAllButton.textContent = showAll
      ? t('Згорнути прев’ю', 'Collapse preview')
      : t(`Показати всі (${list.length})`, `Show all (${list.length})`);
    if (!selectedWord || !list.includes(selectedWord)) selectedWord = list[0] || '';
    wordPicker.replaceChildren(...list.map((word) => h('option', { value: word }, word.replace(/\n/g, ' '))));
    preview.classList.toggle('show-all', showAll);
    preview.parentElement.classList.toggle('show-all', showAll);
    tiles.forEach(({ canvas }) => previewObserver.unobserve(canvas));
    tiles = shown.map((word) => {
      const canvas = h('canvas', { width: PREVIEW_SIZE, height: PREVIEW_SIZE });
      previewObserver.observe(canvas);
      const tile = h('div', {
        class: `word-tile${word === selectedWord ? ' selected' : ''}`,
        onclick: () => {
          selectedWord = word;
          preview.querySelectorAll('.word-tile').forEach((item) => item.classList.toggle('selected', item.dataset.word === word));
          updateScaleControl();
        },
      }, canvas, h('span', {}, word));
      tile.dataset.word = word;

      // Pinch on a preview to change only that word's export scale.
      const pointers = new Map();
      let pinchStart = null;
      const distance = (points) => {
        const [a, b] = [...points.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
      };
      canvas.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        selectedWord = word;
        preview.querySelectorAll('.word-tile').forEach((item) => item.classList.toggle('selected', item.dataset.word === word));
        updateScaleControl();
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size === 2) pinchStart = { distance: Math.max(distance(pointers), 1), scale: wordScales[word] || 1 };
      });
      canvas.addEventListener('pointermove', (event) => {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size < 2 || !pinchStart) return;
        wordScales[word] = clampScale(pinchStart.scale * distance(pointers) / pinchStart.distance);
        renderPreview();
        updateScaleControl();
      });
      const endPointer = (event) => {
        pointers.delete(event.pointerId);
        if (pointers.size < 2) pinchStart = null;
      };
      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', endPointer);
      return { canvas, word, tile };
    });
    preview.replaceChildren(...tiles.map(({ tile }) => tile));
    updateScaleControl();
    renderPreview();
    if (!animationFrame && tiles.length) animationFrame = requestAnimationFrame(animatePreview);
    const token = ++redrawToken;
    loadFont(style.font, list.join('')).then(() => {
      if (token === redrawToken) renderPreview();
    });
  };

  const applyPreset = (name) => {
    applyStylePreset(name);
    redraw();
  };

  const set = (key) => (value) => {
    style[key] = value;
    if (key === 'color') style.gradientColors[0] = value;
    if (key === 'color2') style.gradientColors[style.gradientColors.length - 1] = value;
    redraw();
  };
  const options = (key, values) => chips(values, style[key], set(key));
  const color = (key) => colorInput(style[key], set(key));
  const toggle = (label, key) => {
    const button = h('button', {
      class: style[key] ? 'on' : '',
      onclick: () => {
        style[key] = !style[key];
        button.classList.toggle('on', style[key]);
        redraw();
      },
    }, label);
    return button;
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
    showAllButton,
    scaleControl,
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
    card(t('Колір тексту', 'Text color'),
      options('gradient', [[false, t('Один колір', 'Solid')], [true, t('Градієнт', 'Gradient')]]),
      style.gradient
        ? h('div', { class: 'row' }, color('color'), color('color2'),
          h('span', { class: 'muted' }, t('Перший і останній кольори градієнта', 'First and last gradient colors')))
        : h('div', { class: 'row' }, color('color')),
      options('gradientAnimation', [
        ['none', t('Статичний', 'Static')],
        ['shimmer', t('Відблиск', 'Shimmer')],
        ['rainbow', t('Веселка', 'Rainbow')],
      ])),
    card(t('Контур', 'Outline'),
      options('outline', [[0, t('Без', 'Off')], [3, t('Тонкий', 'Thin')], [6, t('Середній', 'Medium')], [10, t('Товстий', 'Thick')]]),
      h('div', { class: 'row' }, color('outlineColor'))),
    card(t('Фон символу', 'Character background'),
      options('tile', [['none', t('Без фону', 'None')], ['circle', t('Коло', 'Circle')], ['square', t('Квадрат', 'Square')], ['table', t('Табло', 'Board')]]),
      h('div', { class: 'row' }, TILE_COLORS.map((value) => h('button', {
        class: 'swatch',
        style: `background:${value}`,
        title: value,
        onclick: () => set('tileColor')(value),
      })), color('tileColor'))),
    card(t('Ефекти', 'Effects'),
      h('div', { class: 'row' }, toggle(t('Тінь', 'Shadow'), 'shadow'), toggle(t('Сяйво', 'Glow'), 'glow'), color('glowColor')),
      options('pixel', [[0, t('Без пікселів', 'Smooth')], [24, t('Крупні', 'Large')], [40, t('Середні', 'Medium')], [64, t('Дрібні', 'Small')]]),
      options('motion', MOTION_OPTIONS)),
    h('div', { class: 'dock' }, submit),
  ];
}
