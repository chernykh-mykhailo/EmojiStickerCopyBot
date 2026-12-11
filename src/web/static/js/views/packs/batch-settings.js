// Everything that can be set for many stickers at once: the same controls as in the editor
import { slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { isAdjusted } from '../../render/adjust.js';
import { CANVAS_SIZE, createScene, imageLayer } from '../../render/scene.js';
import { adjustControls } from '../adjust-controls.js';
import { cornerControls } from '../corner-controls.js';
import { backdropPanel } from '../editor/backdrop-panel.js';
import { effectsPanel } from '../editor/effects-panel.js';
import { frameControls } from '../editor/frame-controls.js';
import { fold } from '../editor/image-folds.js';
import { shapeStrip } from '../editor/shape-strip.js';

const DEFAULT_SIZE = 96; // a little inside the edge, so no light rim is left around the picture

/** {layer, scene}: what will be done to each picture */
export const newChange = () => ({
  layer: imageLayer(null, { box: CANVAS_SIZE, crop: 'circle', shapeSize: DEFAULT_SIZE }),
  scene: createScene(),
});

export const changesAnything = ({ layer, scene }) => Boolean(
  layer.crop || isAdjusted(layer) || layer.size !== 100 || layer.angle
  || scene.motion !== 'none' || scene.outline || scene.glow || scene.shadow || scene.bg !== 'none',
);

const range = (layer, key, label, min, max, reset) =>
  slider(label, min, max, layer[key], (value) => (layer[key] = value), reset);

/** onInput runs after anything is touched */
export function batchSettings({ layer, scene }, onInput) {
  const box = h('div', { class: 'batch-settings' });

  function draw() {
    box.replaceChildren(
      ...shapeStrip(layer, draw),
      ...(layer.crop ? cornerControls(layer, draw) : []),
      ...(layer.crop ? [range(layer, 'shapeSize', t('Розмір форми', 'Shape size'), 50, 150, DEFAULT_SIZE)] : []),
      ...adjustControls(layer),
      h('div', { class: 'folds' },
        fold(layer, 'photo', t('📷 Фото: розмір і положення', '📷 Photo: size and place'), [
          range(layer, 'size', t('Розмір', 'Size'), 10, 200, 100),
          range(layer, 'angle', t('Поворот', 'Rotation'), -180, 180, 0),
          // the picture moves inside its shape, so these need one
          ...(layer.crop ? [
            range(layer, 'zoom', t('Масштаб фото', 'Photo zoom'), 100, 400, 100),
            range(layer, 'shiftX', t('Зсув ←→', 'Shift ←→'), -50, 50, 0),
            range(layer, 'shiftY', t('Зсув ↑↓', 'Shift ↑↓'), -50, 50, 0),
          ] : []),
        ]),
        layer.crop ? fold(layer, 'frame', t('🔲 Рамка', '🔲 Frame'), frameControls(layer, draw)) : null,
        fold(layer, 'effects', t('✨ Ефекти', '✨ Effects'), [effectsPanel(scene)]),
        fold(layer, 'backdrop', t('🎨 Задній фон', '🎨 Background'), [backdropPanel(scene)]),
      ),
    );
  }

  draw();
  // every control reports through these two, so none needs to know about the preview
  box.addEventListener('input', onInput);
  box.addEventListener('click', onInput);
  return box;
}
