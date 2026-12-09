// Movement and looks of the whole sticker
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { editor } from './state.js';

function toggle(label, key) {
  const button = h('button', {
    class: editor.scene[key] ? 'on' : '',
    onclick: () => {
      editor.scene[key] = !editor.scene[key];
      button.classList.toggle('on');
    },
  }, label);
  return button;
}

export function effectsPanel() {
  const { scene } = editor;
  return card(t('Ефекти', 'Effects'),
    chips(MOTION_OPTIONS, scene.motion, (v) => (editor.scene.motion = v)),
    slider(t('Сила руху', 'Intensity'), 10, 100, scene.intensity, (v) => (editor.scene.intensity = v)),
    h('div', { class: 'row' },
      toggle(t('Обводка', 'Outline'), 'outline'),
      colorInput(scene.outlineColor, (v) => (editor.scene.outlineColor = v)),
      toggle(t('Сяйво', 'Glow'), 'glow'),
      colorInput(scene.glowColor, (v) => (editor.scene.glowColor = v)),
    ),
    h('div', { class: 'row' }, toggle(t('Тінь', 'Shadow'), 'shadow')),
  );
}
