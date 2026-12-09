// Settings of the selected layer
import { card, chips, colorInput, paletteRow, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { t } from '../../core/telegram.js';
import { CUTOUT_FRAMES, cornerColor, cutOut, keyOut } from '../../core/chroma.js';
import { openShapePicker } from '../shape-picker.js';
import { guard, toast } from '../../core/ui.js';
import { editor, raiseLayer, removeLayer } from './state.js';

const textInput = (layer) => h('input', {
  type: 'text',
  value: layer.text,
  maxLength: 40,
  oninput: (e) => {
    layer.text = e.target.value;
    loadFont(layer.font, layer.text);
  },
});

const fontChips = (layer) => chips(
  FONTS.map((f) => [f, f, `font-family:"${f}"`]),
  layer.font,
  (font) => {
    layer.font = font;
    loadFont(font, layer.text);
  },
);

/** Re-runs the background removal with the layer's current settings */
let keyTimer;
function applyKey(layer) {
  clearTimeout(keyTimer);
  keyTimer = setTimeout(async () => {
    layer.base ||= layer.source;
    if (!layer.keyOn) layer.source = layer.base;
    else if (layer.keyColor) layer.source = await keyOut(layer.base, layer.keyColor, layer.keyTolerance, layer.keyInner);
  }, 120);
}

const CUT_MODELS = [
  ['isnet', t('🐱 ISNet · тварини, предмети', '🐱 ISNet · animals, objects')],
  ['u2net', t('🎯 U2Net · універсальний', '🎯 U2Net · universal')],
  ['silueta', t('👤 Silueta · швидкий, люди', '👤 Silueta · fast, people')],
];

const keyControls = (layer, onChange) => {
  const runSmart = () => guard(async () => {
    layer.keyOn = false;
    // finished cut-outs stay on the layer, so toggling back and forth is instant
    layer.cuts ||= {};
    if (!layer.cuts[layer.smartModel]) {
      toast(t('Вирізаю фон, це може зайняти хвилину…', 'Cutting the background, this may take a minute…'));
      layer.cuts[layer.smartModel] = await cutOut(layer.base, layer.smartModel);
    }
    layer.source = layer.cuts[layer.smartModel];
    layer.smartOn = true;
    if (layer.base.frames > CUTOUT_FRAMES) {
      toast(t(`Анімацію обрізано до перших ${CUTOUT_FRAMES} кадрів`, `Animation trimmed to the first ${CUTOUT_FRAMES} frames`));
    }
    onChange();
  });
  const smart = h('button', {
    class: layer.smartOn ? 'on' : '',
    onclick: () => {
      layer.base ||= layer.source;
      if (!layer.smartOn) return runSmart();
      layer.smartOn = false;
      layer.source = layer.base;
      return onChange();
    },
  }, t('✨ Розумне вирізання', '✨ Smart cut-out'));
  layer.smartModel ||= 'isnet';
  const models = chips(CUT_MODELS, layer.smartOn ? layer.smartModel : null, (model) => {
    layer.smartModel = model;
    layer.base ||= layer.source;
    runSmart(); // picking a model cuts with it right away
  });
  const toggle = h('button', {
    class: layer.keyOn ? 'on' : '',
    onclick: () => {
      layer.base ||= layer.source;
      layer.smartOn = false;
      layer.keyOn = !layer.keyOn;
      if (layer.keyOn) {
        layer.keyColor ||= cornerColor(layer.base);
        layer.keyTolerance ||= 60;
      }
      applyKey(layer);
      onChange();
    },
  }, t('🧽 Прибрати фон', '🧽 Remove background'));
  if (!layer.keyOn) return [h('div', { class: 'row' }, smart, toggle), models];
  return [
    h('div', { class: 'row' }, smart, toggle),
    models,
    h('div', { class: 'row' },
      colorInput(layer.keyColor, (v) => { layer.keyColor = v; applyKey(layer); }),
      h('button', { onclick: () => { layer.keyColor = cornerColor(layer.base); applyKey(layer); onChange(); } },
        t('Авто (з кута)', 'Auto (corner)')),
      h('span', { class: 'muted' }, t('колір фону', 'backdrop color'))),
    h('button', {
      class: layer.keyInner ? 'on' : '',
      onclick: () => { layer.keyInner = !layer.keyInner; applyKey(layer); onChange(); },
    }, t('Також усередині (між руками, у дірках)', 'Also inside (gaps, holes)')),
    slider(t('Чутливість', 'Tolerance'), 5, 200, layer.keyTolerance, (v) => { layer.keyTolerance = v; applyKey(layer); }),
  ];
};

const EXTRA = {
  text: (layer) => [
    textInput(layer),
    fontChips(layer),
    h('div', { class: 'row' },
      colorInput(layer.color, (v) => (layer.color = v)),
      colorInput(layer.stroke, (v) => (layer.stroke = v)),
      h('span', { class: 'muted' }, t('колір і обводка', 'color and stroke')),
    ),
    slider(t('Обводка', 'Stroke'), 0, 20, layer.strokeWidth, (v) => (layer.strokeWidth = v)),
  ],
  shape: (layer) => [
    textInput(layer),
    fontChips(layer),
    paletteRow((fill, line) => Object.assign(layer, { fill, line })),
  ],
  image: (layer, onChange) => [
    ...keyControls(layer, onChange),
    h('div', { class: 'row' },
      h('button', {
        onclick: () => openShapePicker((id) => { layer.crop = id; onChange(); }),
      }, layer.crop ? t('✂️ Інша форма', '✂️ Another shape') : t('✂️ Обрізати формою', '✂️ Crop to shape')),
      layer.crop ? h('button', { onclick: () => { layer.crop = null; onChange(); } }, t('Без обрізання', 'No crop')) : null,
    ),
    ...(layer.crop ? [
      slider(t('Масштаб фото', 'Photo zoom'), 100, 400, layer.zoom, (v) => (layer.zoom = v)),
      slider(t('Зсув ←→', 'Shift ←→'), -50, 50, layer.shiftX, (v) => (layer.shiftX = v)),
      slider(t('Зсув ↑↓', 'Shift ↑↓'), -50, 50, layer.shiftY, (v) => (layer.shiftY = v)),
      h('div', { class: 'row' },
        h('button', { class: layer.frame ? 'on' : '', onclick: () => { layer.frame = !layer.frame; onChange(); } },
          t('🖼 Рамка', '🖼 Frame')),
        layer.frame ? colorInput(layer.frameColor, (v) => (layer.frameColor = v)) : null,
      ),
    ] : []),
  ],
};

export function layerPanel(onChange) {
  const layer = editor.selected;
  if (!layer) {
    return card(null, h('span', { class: 'muted' },
      t('Додай фото, GIF, текст або фігуру. Потім перетягни куди треба.',
        'Add a photo, GIF, text or shape, then drag it into place.')));
  }
  const act = (action) => () => {
    action(layer);
    onChange();
  };
  return card(t('Обраний шар', 'Selected layer'),
    ...EXTRA[layer.kind](layer, onChange),
    slider(t('Розмір', 'Size'), 10, 300, layer.size, (v) => (layer.size = v)),
    slider(t('Поворот', 'Rotation'), -180, 180, layer.angle, (v) => (layer.angle = v)),
    h('div', { class: 'row' },
      h('button', { onclick: act(raiseLayer) }, t('⬆️ Наверх', '⬆️ To front')),
      h('button', { class: 'danger', onclick: act(removeLayer) }, t('🗑 Прибрати', '🗑 Remove')),
    ),
  );
}
