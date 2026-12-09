// Movement and looks of the whole sticker
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { editor } from './state.js';

/** A switch with its settings underneath, shown only while it is on */
function effect(label, key, settings, extra = []) {
  const box = h('div', { class: 'effect' });
  const draw = () => box.replaceChildren(
    h('div', { class: 'row' }, h('button', {
      class: editor.scene[key] ? 'on' : '',
      onclick: () => {
        editor.scene[key] = !editor.scene[key];
        draw();
      },
    }, label), ...(editor.scene[key] ? extra : [])),
    ...(editor.scene[key] ? settings : []),
  );
  draw();
  return box;
}

const set = (key) => (v) => (editor.scene[key] = v);

export function effectsPanel() {
  const { scene } = editor;
  return card(t('Ефекти', 'Effects'),
    chips(MOTION_OPTIONS, scene.motion, set('motion')),
    slider(t('Сила руху', 'Intensity'), 10, 100, scene.intensity, set('intensity')),
    effect(t('Обводка', 'Outline'), 'outline',
      [slider(t('Товщина обводки', 'Outline width'), 2, 40, scene.outlineWidth, set('outlineWidth'))],
      [colorInput(scene.outlineColor, set('outlineColor'))]),
    effect(t('Сяйво', 'Glow'), 'glow',
      [slider(t('Розмір сяйва', 'Glow size'), 8, 90, scene.glowSize, set('glowSize'))],
      [colorInput(scene.glowColor, set('glowColor'))]),
    effect(t('Тінь', 'Shadow'), 'shadow', [
      slider(t('Розмиття тіні', 'Shadow blur'), 0, 50, scene.shadowBlur, set('shadowBlur')),
      slider(t('Відступ тіні', 'Shadow offset'), 0, 40, scene.shadowOffset, set('shadowOffset')),
      slider(t('Темність тіні', 'Shadow opacity'), 10, 100, scene.shadowOpacity, set('shadowOpacity')),
    ]),
  );
}
