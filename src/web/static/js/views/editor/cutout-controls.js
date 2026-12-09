// Background removal of an image layer: an AI (server) cut-out and a color key that can be combined.
// The picture is always base -> smart cut-out (if on) -> color key (if on).
import { CUTOUT_FRAMES, cornerColor, cutOut, keyOut } from '../../core/chroma.js';
import { chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { guard } from '../../core/ui.js';

const CUT_MODELS = [['isnet', '🐱 ISNet'], ['u2net', '🎯 U2Net'], ['silueta', '👤 Silueta'], ['anime', '🎨 Anime']];

/** Rebuilds layer.source from the original with the current settings */
export async function rebuild(layer, onProgress = () => {}) {
  layer.base ||= layer.source;
  let picture = layer.base;
  if (layer.smartOn) {
    // finished cut-outs stay on the layer, so toggling back and forth is instant
    layer.cuts ||= {};
    if (!layer.cuts[layer.smartModel]) {
      layer.cuts[layer.smartModel] = await cutOut(layer.base, layer.smartModel, onProgress);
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

const working = new WeakSet();
let timer;
const rebuildSoon = (layer) => {
  clearTimeout(timer);
  timer = setTimeout(() => guard(() => rebuild(layer)), 120);
};

export function keyControls(layer, onChange) {
  layer.base ||= layer.source;
  layer.smartModel ||= 'isnet';
  const status = h('div', { class: 'cut-status', hidden: true });
  const buttons = [];
  const run = () => {
    if (working.has(layer)) return undefined; // one cut-out at a time per layer
    working.add(layer);
    buttons.forEach((b) => (b.disabled = true));
    status.hidden = false;
    status.textContent = t('⏳ Вирізаю фон…', '⏳ Cutting the background…');
    const progress = (done, total) => {
      status.textContent = t(`⏳ Вирізаю фон: ${done} із ${total} кадрів`, `⏳ Cutting the background: ${done} of ${total} frames`);
    };
    return guard(() => rebuild(layer, progress)).finally(() => {
      working.delete(layer);
      onChange();
    });
  };

  const key = h('button', {
    class: layer.keyOn ? 'on' : '',
    onclick: () => {
      layer.keyOn = !layer.keyOn;
      layer.keyColor ||= cornerColor(layer.base);
      layer.keyTolerance ||= 60;
      run();
    },
  }, t('🧽 Прибрати фон', '🧽 Remove background'));

  // a model cuts right away; tapping the active one again undoes the cut-out
  const models = chips(CUT_MODELS, layer.smartOn ? layer.smartModel : null, (model) => {
    layer.smartOn = !(layer.smartOn && layer.smartModel === model);
    layer.smartModel = model;
    run();
  });

  buttons.push(key, ...models.querySelectorAll('button'));
  const hint = h('span', { class: 'muted' }, t(
    'ISNet — тварини й предмети, U2Net — універсальна, Silueta — швидка, для людей, Anime — аніме й малюнки',
    'ISNet — animals and objects, U2Net — universal, Silueta — fast, for people, Anime — anime and drawings'));
  // the color key and its settings stay together, the AI models come after them
  const keySettings = layer.keyOn ? [
    h('div', { class: 'row' },
      colorInput(layer.keyColor, (v) => { layer.keyColor = v; rebuildSoon(layer); }),
      h('button', { onclick: () => { layer.keyColor = cornerColor(layer.base); run(); } }, t('Авто (з кута)', 'Auto (corner)')),
      h('span', { class: 'muted' }, t('колір фону', 'backdrop color'))),
    h('button', {
      class: layer.keyInner ? 'on' : '',
      onclick: () => { layer.keyInner = !layer.keyInner; run(); },
    }, t('Також усередині (між руками, у дірках)', 'Also inside (gaps, holes)')),
    slider(t('Чутливість', 'Tolerance'), 5, 200, layer.keyTolerance, (v) => { layer.keyTolerance = v; rebuildSoon(layer); }),
  ] : [];
  return [h('div', { class: 'row' }, key), ...keySettings, models, hint, status];
}
