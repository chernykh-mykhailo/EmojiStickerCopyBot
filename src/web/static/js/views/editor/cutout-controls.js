// Background removal of an image layer: a smart (server) cut-out and a color key that can be combined.
// The picture is always base -> smart cut-out (if on) -> color key (if on).
import { CUTOUT_FRAMES, cornerColor, cutOut, keyOut } from '../../core/chroma.js';
import { chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';

const CUT_MODELS = [
  ['isnet', t('🐱 ISNet · тварини, предмети', '🐱 ISNet · animals, objects')],
  ['u2net', t('🎯 U2Net · універсальний', '🎯 U2Net · universal')],
  ['silueta', t('👤 Silueta · швидкий, люди', '👤 Silueta · fast, people')],
];

/** Rebuilds layer.source from the original with the current settings */
async function rebuild(layer) {
  layer.base ||= layer.source;
  let picture = layer.base;
  if (layer.smartOn) {
    // finished cut-outs stay on the layer, so toggling back and forth is instant
    layer.cuts ||= {};
    if (!layer.cuts[layer.smartModel]) {
      toast(t('Вирізаю фон, це може зайняти хвилину…', 'Cutting the background, this may take a minute…'));
      layer.cuts[layer.smartModel] = await cutOut(layer.base, layer.smartModel);
      if (layer.base.frames > CUTOUT_FRAMES) {
        toast(t(`Анімацію обрізано до перших ${CUTOUT_FRAMES} кадрів`, `Animation trimmed to the first ${CUTOUT_FRAMES} frames`));
      }
    }
    picture = layer.cuts[layer.smartModel];
  }
  layer.source = layer.keyOn && layer.keyColor
    ? await keyOut(picture, layer.keyColor, layer.keyTolerance, layer.keyInner)
    : picture;
}

let timer;
const rebuildSoon = (layer) => {
  clearTimeout(timer);
  timer = setTimeout(() => guard(() => rebuild(layer)), 120);
};

export function keyControls(layer, onChange) {
  layer.base ||= layer.source;
  layer.smartModel ||= 'isnet';
  const run = () => guard(async () => {
    await rebuild(layer);
    onChange();
  });

  const smart = h('button', {
    class: layer.smartOn ? 'on' : '',
    onclick: () => { layer.smartOn = !layer.smartOn; run(); },
  }, t('✨ Розумне вирізання', '✨ Smart cut-out'));

  const key = h('button', {
    class: layer.keyOn ? 'on' : '',
    onclick: () => {
      layer.keyOn = !layer.keyOn;
      layer.keyColor ||= cornerColor(layer.base);
      layer.keyTolerance ||= 60;
      run();
    },
  }, t('🧽 Прибрати фон', '🧽 Remove background'));

  // picking a model cuts with it right away
  const models = chips(CUT_MODELS, layer.smartOn ? layer.smartModel : null, (model) => {
    layer.smartModel = model;
    layer.smartOn = true;
    run();
  });

  const head = [h('div', { class: 'row' }, smart, key), models];
  if (!layer.keyOn) return head;
  return [
    ...head,
    h('div', { class: 'row' },
      colorInput(layer.keyColor, (v) => { layer.keyColor = v; rebuildSoon(layer); }),
      h('button', { onclick: () => { layer.keyColor = cornerColor(layer.base); run(); } }, t('Авто (з кута)', 'Auto (corner)')),
      h('span', { class: 'muted' }, t('колір фону', 'backdrop color'))),
    h('button', {
      class: layer.keyInner ? 'on' : '',
      onclick: () => { layer.keyInner = !layer.keyInner; run(); },
    }, t('Також усередині (між руками, у дірках)', 'Also inside (gaps, holes)')),
    slider(t('Чутливість', 'Tolerance'), 5, 200, layer.keyTolerance, (v) => { layer.keyTolerance = v; rebuildSoon(layer); }),
  ];
}
