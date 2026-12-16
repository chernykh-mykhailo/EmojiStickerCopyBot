// Batch word emoji generator inside the letters generator
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { addPin } from '../../core/pin.js';
import { t } from '../../core/telegram.js';
import { closeSheet, guard, openSheet } from '../../core/ui.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { renderScene } from '../../render/render.js';
import { openPublishSheet } from '../publish.js';
import { applyStylePreset, STYLE_PRESET_OPTIONS, style, TILE_COLORS, tgsPreviewScene, wordScene } from './scene.js';

const MAX_WORDS = 120;
const MAX_PREVIEW_WORDS = 20;
const PREVIEW_SIZE = 96;
const MIN_WORD_SCALE = 0.3;
const MAX_WORD_SCALE = 2.5;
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

export function wordsView(rerender, start = null, onFormatChange = () => {}) {
  const root = h('div');
  if (start?.project?.settings) Object.assign(style, start.project.settings);
  let grouping = start?.project?.grouping || 'lines';
  let packType = start?.target?.type || 'custom_emoji';
  let outputFormat = start?.project?.outputFormat || 'webm';
  const wordScales = { ...(start?.project?.scales || {}) };
  const wordPositions = { ...(start?.project?.positions || {}) };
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
  const wordPicker = h('select', {
    onchange: () => {
      selectedWord = wordPicker.value;
      preview.querySelectorAll('.word-tile').forEach((item) => item.classList.toggle('selected', item.dataset.word === selectedWord));
    },
  });
  let openWordEditor = () => {};
  const scaleCard = card(t('Розмір і розташування', 'Size and position'),
    wordPicker,
    h('button', { class: 'wide', onclick: () => openWordEditor(selectedWord) },
      t('Відкрити полотно', 'Open canvas')),
    h('button', {
      class: 'wide',
      onclick: () => {
        const scale = wordScales[selectedWord] || 1;
        words().forEach((word) => { wordScales[word] = scale; });
        renderPreview();
      },
    }, t('Застосувати масштаб до всіх', 'Apply scale to all')),
    h('span', { class: 'muted' }, t('На великому прозорому полотні перетягуй емодзі одним пальцем і змінюй розмір щипком двома.',
      'On the large transparent canvas, drag with one finger and pinch with two to resize.')));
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
    onclick: () => guard(() => {
      const previousFormat = start?.target?.generatorProject?.outputFormat || 'webm';
      const targetName = start?.target?.generatorProject && previousFormat !== outputFormat ? '' : start?.target?.name || '';
      return openPublishSheet(words().map((word) => wordScene(word, wordScales[word] || 1, wordPositions[word])), undefined, packType,
        targetName, {
      mode: 'words', text: input.value, grouping, outputFormat, scales: { ...wordScales }, positions: { ...wordPositions }, selectedWord,
      settings: { ...style },
      });
    }),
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
      const scene = wordScene(word, wordScales[word] || 1, wordPositions[word]);
      renderScene(canvas.getContext('2d'), outputFormat === 'tgs' ? tgsPreviewScene(scene) : scene, time, PREVIEW_SIZE);
    });
  };

  const editWord = (word) => {
    if (!word) return;
    selectedWord = word;
    wordPicker.value = word;
    preview.querySelectorAll('.word-tile').forEach((item) => item.classList.toggle('selected', item.dataset.word === word));

    const canvas = h('canvas', { width: 512, height: 512, 'aria-label': word });
    const stage = h('div', { class: 'word-layout-stage' }, canvas);
    const zoomLabel = h('span', { class: 'word-layout-zoom' });
    const scale = () => wordScales[word] || 1;
    const position = () => wordPositions[word] || { x: 0, y: 0 };
    const paint = (time = performance.now() / 1000) => {
      const scene = wordScene(word, scale(), position());
      renderScene(canvas.getContext('2d'), outputFormat === 'tgs' ? tgsPreviewScene(scene) : scene, time, 512);
      zoomLabel.textContent = `${Math.round(scale() * 100)}%`;
    };
    const setScale = (value) => {
      wordScales[word] = clampScale(value);
      paint();
      renderPreview();
    };
    const zoomOut = h('button', { onclick: () => setScale(scale() - 0.1) }, '−');
    const zoomIn = h('button', { onclick: () => setScale(scale() + 0.1) }, '+');
    const center = h('button', {
      onclick: () => {
        wordPositions[word] = { x: 0, y: 0 };
        paint();
        renderPreview();
      },
    }, t('По центру', 'Center'));
    const footer = h('div', { class: 'word-layout-actions' }, zoomOut, zoomLabel, zoomIn, center);
    const pointers = new Map();
    let gesture = null;
    const midpoint = (points) => {
      const [a, b] = [...points.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const distance = (points) => {
      const [a, b] = [...points.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        gesture = { mode: 'drag', point: { x: event.clientX, y: event.clientY }, position: { ...position() } };
      } else if (pointers.size === 2) {
        gesture = {
          mode: 'pinch', points: new Map([...pointers].map(([id, point]) => [id, { ...point }])),
          distance: Math.max(distance(pointers), 1), midpoint: midpoint(pointers),
          scale: scale(), position: { ...position() },
        };
      }
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const bounds = canvas.getBoundingClientRect();
      const unit = 512 / Math.max(bounds.width, 1);
      if (pointers.size >= 2 && gesture?.mode === 'pinch') {
        const mid = midpoint(pointers);
        wordScales[word] = clampScale(gesture.scale * distance(pointers) / gesture.distance);
        wordPositions[word] = {
          x: Math.max(-256, Math.min(256, gesture.position.x + (mid.x - gesture.midpoint.x) * unit)),
          y: Math.max(-256, Math.min(256, gesture.position.y + (mid.y - gesture.midpoint.y) * unit)),
        };
      } else if (pointers.size === 1 && gesture?.mode === 'drag') {
        const point = pointers.get(event.pointerId);
        wordPositions[word] = {
          x: Math.max(-256, Math.min(256, gesture.position.x + (point.x - gesture.point.x) * unit)),
          y: Math.max(-256, Math.min(256, gesture.position.y + (point.y - gesture.point.y) * unit)),
        };
      }
      paint();
      renderPreview();
    });
    const endPointer = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 1) {
        const [id, point] = [...pointers][0];
        gesture = { mode: 'drag', point: { ...point }, position: { ...position() } };
      } else if (pointers.size === 0) gesture = null;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      setScale(scale() * Math.exp(-event.deltaY * 0.002));
    }, { passive: false });
    openSheet(
      h('h2', {}, `${t('Розмір і розташування', 'Size and position')}: ${word.replace(/\n/g, ' ')}`),
      stage,
      footer,
      h('span', { class: 'muted' }, t('Перетягуй одним пальцем. Щипок двома пальцями одночасно змінює розмір і позицію.',
        'Drag with one finger. Pinch with two fingers to resize and move together.')),
      h('button', { class: 'primary wide', onclick: closeSheet }, t('Готово', 'Done')),
    );
    document.getElementById('sheet').classList.add('word-layout-sheet');
    let frame = 0;
    const animateCanvas = (time) => {
      if (!canvas.isConnected) return cancelAnimationFrame(frame);
      paint(time / 1000);
      frame = requestAnimationFrame(animateCanvas);
    };
    frame = requestAnimationFrame(animateCanvas);
  };
  openWordEditor = editWord;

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
    wordPicker.value = selectedWord;
    preview.classList.toggle('show-all', showAll);
    preview.parentElement.classList.toggle('show-all', showAll);
    tiles.forEach(({ canvas }) => previewObserver.unobserve(canvas));
    tiles = shown.map((word) => {
      const canvas = h('canvas', { width: PREVIEW_SIZE, height: PREVIEW_SIZE });
      previewObserver.observe(canvas);
      const tile = h('div', {
        class: `word-tile${word === selectedWord ? ' selected' : ''}`,
        onclick: () => editWord(word),
      }, canvas, h('span', {}, word));
      tile.dataset.word = word;
      return { canvas, word, tile };
    });
    preview.replaceChildren(...tiles.map(({ tile }) => tile));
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

  let backgroundScale;
  const set = (key) => (value) => {
    style[key] = value;
    if (key === 'color') style.gradientColors[0] = value;
    if (key === 'color2') style.gradientColors[style.gradientColors.length - 1] = value;
    if (key === 'tile' && backgroundScale) backgroundScale.hidden = value === 'none';
    redraw();
  };
  const options = (key, values) => chips(values, style[key], set(key));
  const color = (key) => colorInput(style[key], set(key));
  backgroundScale = slider(t('Розмір фону', 'Background size'), 10, 100, style.tileSize, set('tileSize'), 100);
  backgroundScale.hidden = style.tile === 'none';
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
  const outputDescription = h('span', { class: 'muted' });
  const updateOutputDescription = () => {
    outputDescription.textContent = outputFormat === 'tgs'
      ? t('TGS зберігає текст як вектор і лишає контур та простий рух. Сяйво, тінь, пікселі й анімований градієнт спрощуються. Ліміт Telegram — 64 КБ.',
        'TGS keeps text as vector paths, with outline and simple motion. Glow, shadow, pixelation and animated gradients are simplified. Telegram limit: 64 KB.')
      : t('WebM зберігає всі ефекти, але текст у ньому растровий.',
        'WebM keeps all effects, but its text is rasterized.');
  };
  updateOutputDescription();
  const outputPicker = chips([
    ['webm', '🎞 WebM'], ['tgs', '✨ TGS'],
  ], outputFormat, (format) => { outputFormat = format; onFormatChange(format); updateOutputDescription(); });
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
    card(t('Формат анімації', 'Animation format'), outputPicker, outputDescription),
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
      slider(t('Точна товщина контуру', 'Fine outline width'), 0, 20, style.outline, set('outline'), 0),
      h('div', { class: 'row' }, color('outlineColor'))),
    card(t('Фон символу', 'Character background'),
      options('tile', [['none', t('Без фону', 'None')], ['circle', t('Коло', 'Circle')], ['square', t('Квадрат', 'Square')], ['table', t('Табло', 'Board')]]),
      backgroundScale,
      h('div', { class: 'row' }, TILE_COLORS.map((value) => h('button', {
        class: 'swatch',
        style: `background:${value}`,
        title: value,
        onclick: () => set('tileColor')(value),
      })), color('tileColor'))),
    card(t('Ефекти', 'Effects'),
      h('div', { class: 'row' }, toggle(t('Тінь', 'Shadow'), 'shadow'), toggle(t('Сяйво', 'Glow'), 'glow'), color('glowColor')),
      toggle(t('Подвійний контур', 'Double outline'), 'themeSafe'),
      style.themeSafe ? h('span', { class: 'muted' }, t(
        'Візуальний контур для кращого контрасту на різному тлі. Автоматичне перефарбування Telegram вмикається окремо під час створення нового паку емодзі.',
        'A visual outline for contrast on varied backgrounds. Enable Telegram recoloring separately when creating a new emoji pack.',
      )) : null,
      slider(t('Інтенсивність руху', 'Motion intensity'), 0, 100, style.motionIntensity, set('motionIntensity'), 100),
      slider(t('Яскравість сяйва', 'Glow strength'), 0, 100, style.glowOpacity, set('glowOpacity'), 100),
      slider(t('Розмір сяйва', 'Glow size'), 0, 80, style.glowSize, set('glowSize'), 36),
      slider(t('Сила тіні', 'Shadow strength'), 0, 100, style.shadowOpacity, set('shadowOpacity'), 60),
      slider(t('Розмиття тіні', 'Shadow blur'), 0, 60, style.shadowBlur, set('shadowBlur'), 18),
      options('pixel', [[0, t('Без пікселів', 'Smooth')], [24, t('Крупні', 'Large')], [40, t('Середні', 'Medium')], [64, t('Дрібні', 'Small')]]),
      options('motion', MOTION_OPTIONS)),
    h('div', { class: 'dock' }, submit),
  ];
}
