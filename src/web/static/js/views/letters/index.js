// An alphabet pack with a live preview of every letter
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { createCanvas } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { addPin } from '../../core/pin.js';
import { foldToggle } from '../../core/strip.js';
import { guard } from '../../core/ui.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { renderScene } from '../../render/render.js';
import { openPublishSheet } from '../publish.js';
import { lettersHistory, saveLetters } from './history.js';
import { ALPHABETS, applyStylePreset, letterScene, style, STYLE_PRESET_OPTIONS, TILE_COLORS, tgsPreviewScene } from './scene.js';
import { wordsView } from './words.js';

const THUMB = 96;
const SYMBOL_CATEGORIES = {
  popular: ['★', '☆', '♥', '♡', '✓', '✕', '→', '∞'],
  arrows: [...'←↑→↓↔↕↖↗↘↙⇐⇑⇒⇓⇔➜➤'],
  math: [...'＋−×÷=≠≈≤≥±∞√∑∏%‰'],
  punctuation: [...'!?¿¡…—–·:;()[]{}<>«»"\'`'],
  shapes: [...'●○◉◎■□▪▫▲△▼▽◆◇✦✧'],
  currency: [...'₴$€£¥₿₹₽¢'],
  marks: [...'©®™§¶№†‡✓✔✕✖'],
};
const DEFAULT_SYMBOLS = ['★', '♥', '✓', '→', '∞', '!', '?'];
const MAX_GENERATED_SYMBOLS = 120;
const symbolState = { category: 'popular', selected: new Set(DEFAULT_SYMBOLS), customInput: '', projectKey: null };
let activeMode = 'letters';
let activeModeOwner = null;
const FONT_LABELS = {
  Rye: '🎮 GTA-style',
  'Alfa Slab One': '🧱 GTA Heavy',
  'Black Ops One': '🎯 Action',
  'Bowlby One SC': '🕹 Arcade',
  Bungee: '🏁 Street',
  'Russo One': '⚡ Racing',
  Audiowide: '🚘 Future',
  Teko: '📼 Tall display',
  'Bebas Neue': '🎬 Poster',
};

function letterEditorView(rerender, start = null, onFormatChange = () => {}, mode = 'letters', symbols = symbolState) {
  const strip = h('div', { class: 'strip letters-strip' });
  if (start?.project?.settings) Object.assign(style, start.project.settings);
  let packType = start?.target?.type || 'custom_emoji';
  let outputFormat = start?.project?.outputFormat || 'webm';
  const visible = new Map();
  let animationFrame = 0;
  let lastFrame = 0;
  let drawToken = 0;

  const drawVisible = (now) => {
    animationFrame = 0;
    if (!strip.isConnected) return;
    if (now - lastFrame >= 1000 / 15) {
      lastFrame = now;
      visible.forEach((char, tile) => {
        const canvas = tile.firstElementChild;
        const scene = letterScene(char);
        renderScene(canvas.getContext('2d'), outputFormat === 'tgs' ? tgsPreviewScene(scene) : scene, now / 1000, THUMB);
      });
    }
    if (visible.size) animationFrame = requestAnimationFrame(drawVisible);
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.set(entry.target, entry.target.dataset.char);
      else visible.delete(entry.target);
    });
    if (!animationFrame && visible.size) animationFrame = requestAnimationFrame(drawVisible);
  }, { root: strip, threshold: 0.01 });

  const redraw = async () => {
    const token = ++drawToken;
    const chars = mode === 'symbols' ? [...symbols.selected] : ALPHABETS[style.alphabet];
    await loadFont(style.font, chars.join(''));
    if (token !== drawToken) return;
    observer.disconnect();
    visible.clear();
    strip.replaceChildren(...chars.map((char) => {
      const canvas = createCanvas(THUMB, THUMB);
      const tile = h('div', { class: 'letter' }, canvas);
      tile.dataset.char = char;
      observer.observe(tile);
      return tile;
    }));
  };
  let backgroundScale;
  const set = (key) => (value) => {
    style[key] = value;
    if (key === 'color') style.gradientColors = [value, ...style.gradientColors.slice(1)];
    if (key === 'color2') style.gradientColors[style.gradientColors.length - 1] = value;
    if (key === 'tile' && backgroundScale) backgroundScale.hidden = value === 'none';
    if (key === 'gradient') return rerender();
    redraw();
  };
  const preset = (name) => {
    applyStylePreset(name);
    // Rebuild the controls too, so colors, gradient, glow and motion show the
    // values that the selected preset actually applied.
    rerender();
  };
  const clearPreset = () => {
    Object.assign(style, {
      preset: null,
      gradient: false,
      gradientColors: ['#ffffff', '#ffd45c'],
      gradientAnimation: 'none',
      color: '#ffffff',
      color2: '#ffd45c',
      outline: 0,
      outlineColor: '#111111',
      outlineColor2: '#ff5fa8',
      outlineGradient: false,
      pixel: 0,
      shadow: false,
      shadowOpacity: 60,
      shadowBlur: 18,
      glow: false,
      glowColor: '#c6f24e',
      glowSize: 36,
      glowOpacity: 100,
      motionIntensity: 100,
      motion: 'none',
      themeSafe: false,
      tile: 'none',
      tileColor: '#e63232',
      tileSize: 100,
    });
    rerender();
  };
  const options = (key, list) => chips(list, style[key], set(key));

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
  const swatches = h('div', { class: 'chips' }, TILE_COLORS.map((color) => {
    const button = h('button', { class: 'swatch', onclick: () => set('tileColor')(color) });
    button.style.background = color;
    return button;
  }));
  const color = (key) => colorInput(style[key], set(key));
  backgroundScale = slider(t('Розмір фону', 'Background size'), 10, 100, style.tileSize, set('tileSize'), 100);
  backgroundScale.hidden = style.tile === 'none';
  const gradientEditor = () => {
    const preview = h('div', { class: 'gradient-preview' });
    const stops = h('div', { class: 'gradient-stops' });
    const updatePreview = () => {
      preview.style.background = `linear-gradient(90deg, ${style.gradientColors.join(', ')})`;
    };
    const redrawStops = () => {
      stops.replaceChildren(...style.gradientColors.map((value, index) => {
        const input = colorInput(value, (next) => {
          style.gradientColors[index] = next;
          style.color = style.gradientColors[0];
          style.color2 = style.gradientColors[style.gradientColors.length - 1];
          updatePreview();
          redraw();
        });
        return h('div', { class: 'gradient-stop' }, input,
          h('button', {
            class: 'gradient-remove',
            disabled: style.gradientColors.length <= 2,
            onclick: () => {
              style.gradientColors.splice(index, 1);
              style.color = style.gradientColors[0];
              style.color2 = style.gradientColors[style.gradientColors.length - 1];
              rerender();
            },
          }, '−'));
      }));
      updatePreview();
    };
    redrawStops();
    return h('div', { class: 'gradient-editor' },
      style.preset
        ? h('span', { class: 'muted' }, t('Початкові кольори готового стилю — їх можна змінювати.',
          'Starting colors from the ready style — you can edit them.'))
        : null,
      preview,
      stops,
      h('button', {
        class: 'gradient-add',
        onclick: () => {
          style.gradientColors.splice(style.gradientColors.length - 1, 0, '#ff4d9d');
          rerender();
        },
      }, t('＋ Додати колір', '＋ Add color')),
    );
  };
  const letterColors = style.gradient
    ? gradientEditor()
    : h('div', { class: 'row' }, color('color'),
      h('span', { class: 'muted' }, mode === 'symbols'
        ? t('Один колір символу', 'Single symbol color')
        : t('Один колір літери', 'Single letter color')));

  const actions = h('div', { class: 'row' }, foldToggle(strip, t(mode === 'symbols' ? 'Усі символи' : 'Усі літери', mode === 'symbols' ? 'All symbols' : 'All letters')));
  const symbolGrid = h('div', { class: 'chips' });
  const symbolCount = h('span', { class: 'muted' });
  const customSymbolInput = h('textarea', {
    rows: 2,
    value: symbols.customInput,
    placeholder: t('Встав свої символи: © ☆ → 🏳️‍🌈', 'Paste your symbols: © ☆ → 🏳️‍🌈'),
    oninput: () => { symbols.customInput = customSymbolInput.value; },
  });
  const customSymbolMessage = h('span', { class: 'muted' });
  const updateSymbolGrid = () => {
    symbolCount.textContent = t(`Обрано: ${symbols.selected.size}`, `Selected: ${symbols.selected.size}`);
    symbolGrid.replaceChildren(...SYMBOL_CATEGORIES[symbols.category].map((symbol) => {
      const button = h('button', {
        class: symbols.selected.has(symbol) ? 'on' : '',
        onclick: () => {
          if (symbols.selected.has(symbol)) symbols.selected.delete(symbol);
          else if (symbols.selected.size < MAX_GENERATED_SYMBOLS) symbols.selected.add(symbol);
          else customSymbolMessage.textContent = t(`Максимум — ${MAX_GENERATED_SYMBOLS} символів у паку.`, `The pack limit is ${MAX_GENERATED_SYMBOLS} symbols.`);
          updateSymbolGrid();
          redraw();
        },
      }, symbol);
      return button;
    }));
  };
  const symbolControls = h('div', {},
    chips([
      ['popular', t('Популярні', 'Popular')],
      ['arrows', t('Стрілки', 'Arrows')],
      ['math', t('Математика', 'Math')],
      ['punctuation', t('Пунктуація', 'Punctuation')],
      ['shapes', t('Фігури', 'Shapes')],
      ['currency', t('Валюти', 'Currencies')],
      ['marks', t('Знаки', 'Marks')],
    ], symbols.category, (category) => {
      symbols.category = category;
      updateSymbolGrid();
    }),
    symbolGrid,
    h('span', { class: 'muted' }, t('Торкнись знаків, щоб додати або прибрати їх із паку.', 'Tap symbols to add or remove them from the pack.')),
    h('div', { class: 'row' }, customSymbolInput,
      h('button', {
        onclick: () => {
          const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(customSymbolInput.value)]
            .map(({ segment }) => segment.trim())
            .filter(Boolean);
          let added = 0;
          for (const symbol of parts) {
            if (symbols.selected.has(symbol) || symbols.selected.size >= MAX_GENERATED_SYMBOLS) continue;
            symbols.selected.add(symbol);
            added += 1;
          }
          symbols.customInput = '';
          customSymbolInput.value = '';
          customSymbolMessage.textContent = symbols.selected.size >= MAX_GENERATED_SYMBOLS
            ? t(`Додано: ${added}. Максимум — ${MAX_GENERATED_SYMBOLS}.`, `Added: ${added}. Maximum: ${MAX_GENERATED_SYMBOLS}.`)
            : t(`Додано символів: ${added}`, `Symbols added: ${added}`);
          updateSymbolGrid();
          redraw();
        },
      }, t('＋ Додати', '＋ Add'))),
    customSymbolMessage,
  );
  updateSymbolGrid();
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

  redraw();
  return [
    h('h1', {}, mode === 'symbols' ? t('Символи', 'Symbols') : t('Літери', 'Letters')),
    mode === 'letters' ? lettersHistory.panel(rerender) : null,
    mode === 'symbols' ? card(t('Вибери символи', 'Choose symbols'), symbolControls, symbolCount) : null,
    addPin(h('div', { class: 'pinned' }, strip, actions), mode, actions),
    card(t('Готовий стиль', 'Ready style'),
      chips(
        STYLE_PRESET_OPTIONS.map(([id, label]) => [id, t({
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
        }[label] || label, label)]),
        style.preset,
        preset,
      ),
      h('button', { class: 'wide', onclick: clearPreset },
        t('↶ Прибрати готовий стиль', '↶ Remove ready style')),
    ),
    mode === 'letters' ? card(t('Абетка', 'Alphabet'), options('alphabet', [['uk', 'Українська'], ['en', 'English']])) : null,
    card(t('Шрифт', 'Font'), chips(FONTS.map((f) => [f, FONT_LABELS[f] || f, `font-family:"${f}"`]), style.font, set('font'))),
    card(mode === 'symbols' ? t('Колір символу', 'Symbol color') : t('Колір літери', 'Letter color'),
      options('gradient', [[false, t('Один колір', 'Solid')], [true, t('Градієнт', 'Gradient')]]),
      letterColors),
    card(t('Обведення', 'Outline'),
      options('outline', [[0, t('Без', 'None')], [3, t('Тонке', 'Thin')], [6, t('Середнє', 'Medium')], [10, t('Товсте', 'Thick')]]),
      slider(t('Точна товщина контуру', 'Fine outline width'), 0, 20, style.outline, set('outline'), 0),
      options('outlineGradient', [[false, t('Один колір', 'Solid')], [true, t('Градієнт', 'Gradient')]]),
      h('div', { class: 'row' }, color('outlineColor'), color('outlineColor2'))),
    card(t('Піксельний стиль', 'Pixel style'),
      options('pixel', [[0, t('Вимк.', 'Off')], [24, t('Крупні', 'Large')], [40, t('Середні', 'Medium')], [64, t('Дрібні', 'Small')]])),
    card(t('Фон', 'Background'),
      options('tile', [['none', t('Без фону', 'None')], ['circle', t('Коло', 'Circle')], ['square', t('Квадрат', 'Square')], ['table', t('🚉 Табло', '🚉 Table')]]),
      backgroundScale,
      swatches,
      h('div', { class: 'row' }, color('tileColor'))),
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
      options('motion', MOTION_OPTIONS)),
    card(t('Формат паку', 'Pack format'), typePicker,
      h('span', { class: 'muted' }, t('Можна створити як emoji, так і звичайні анімовані стікери.',
        'Create custom emoji or regular animated stickers.'))),
    card(t('Формат анімації', 'Animation format'), outputPicker, outputDescription),
    h('div', { class: 'dock' },
      h('button', {
        class: 'primary wide',
        onclick: () => guard(async () => {
          if (mode === 'letters') await saveLetters().catch(console.error); // history is a bonus, never fail the publish
          const chars = mode === 'symbols' ? [...symbols.selected] : ALPHABETS[style.alphabet];
          if (!chars.length) throw new Error(t('Обери хоча б один символ', 'Select at least one symbol'));
          const project = mode === 'symbols'
            ? { mode: 'symbols', category: symbols.category, symbols: chars, outputFormat, settings: { ...style } }
            : { mode: 'letters', alphabet: style.alphabet, outputFormat, settings: { ...style } };
          const previousFormat = start?.target?.generatorProject?.outputFormat || 'webm';
          const targetName = start?.target?.generatorProject && previousFormat !== outputFormat ? '' : start?.target?.name || '';
          await openPublishSheet(chars.map(letterScene), undefined, packType,
            targetName, project);
        }),
      }, mode === 'symbols' ? t('Створити пак символів', 'Create symbol pack') : t('Створити пак літер', 'Create letter pack'))),
  ];
}

/** One generator with a compact switch between alphabet and word batches. */
export function lettersView(rerender, start = null, onFormatChange = () => {}) {
  const root = h('div');
  if (start?.project?.settings) Object.assign(style, start.project.settings);
  const symbolProjectKey = start?.target?.name || 'new';
  if (symbolState.projectKey !== symbolProjectKey) {
    symbolState.projectKey = symbolProjectKey;
    symbolState.category = start?.project?.category || 'popular';
    symbolState.customInput = '';
    symbolState.selected = new Set(start?.project?.mode === 'symbols' && Array.isArray(start.project.symbols)
      ? start.project.symbols : DEFAULT_SYMBOLS);
  }
  const modeOwner = `${start?.target?.name || 'new'}:${start?.project?.mode || ''}`;
  if (activeModeOwner !== modeOwner) {
    activeModeOwner = modeOwner;
    activeMode = start?.project?.mode || 'letters';
  }
  let mode = activeMode;
  let outputFormat = start?.project?.outputFormat || 'webm';
  const switcher = chips(
    [['letters', t('🔤 Літери', '🔤 Letters')], ['words', t('🔡 Слова', '🔡 Words')], ['symbols', t('✦ Символи', '✦ Symbols')]],
    mode,
    (next) => {
      mode = next;
      activeMode = next;
      draw();
    },
  );

  const draw = () => {
    const viewStart = { ...(start || {}), project: { ...(start?.project || {}), outputFormat } };
    root.replaceChildren(
      h('div', { class: 'generator-switch' }, switcher),
      ...(mode === 'words'
        ? wordsView(rerender, viewStart, (format) => { outputFormat = format; onFormatChange(format); })
        : letterEditorView(rerender, viewStart, (format) => { outputFormat = format; onFormatChange(format); }, mode)),
    );
  };
  draw();
  return [root];
}
