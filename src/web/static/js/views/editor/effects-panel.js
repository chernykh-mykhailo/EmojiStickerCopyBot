// Movement and looks of the whole sticker
import { card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { STYLES } from './frame-controls.js';
import { editor } from './state.js';

/** A switch with its settings underneath, shown only while it is on. content: (redraw) => {colors, settings} */
function effect(scene, label, key, content) {
  const box = h('div', { class: 'effect' });
  const draw = () => {
    const on = scene[key];
    const { colors = [], settings } = on ? content(draw) : { settings: [] };
    box.replaceChildren(
      h('div', { class: 'row' }, h('button', {
        class: on ? 'on' : '',
        onclick: () => {
          scene[key] = !on;
          draw();
        },
      }, label), ...colors),
      ...settings,
    );
  };
  draw();
  return box;
}

const setter = (scene) => (key) => (v) => (scene[key] = v);

/** Style chips and the color pickers that style uses; prefix: 'outline' | 'glow' */
function styled(scene, prefix, styles, redraw) {
  const set = setter(scene);
  const style = scene[`${prefix}Style`];
  const colors = ['rainbow', 'theme-safe'].includes(style) ? [] : [colorInput(scene[`${prefix}Color`], set(`${prefix}Color`))];
  if (style === 'gradient') colors.push(colorInput(scene[`${prefix}Color2`], set(`${prefix}Color2`)));
  const picker = chips(styles, style, (value) => {
    scene[`${prefix}Style`] = value;
    redraw();
  });
  return { colors, picker };
}

const GLOW_STYLES = STYLES.filter(([id]) => ['solid', 'gradient', 'rainbow'].includes(id));

export function effectsPanel(scene = editor.scene) {
  const set = setter(scene);
  return card(t('Ефекти', 'Effects'),
    chips(MOTION_OPTIONS, scene.motion, set('motion')),
    slider(t('Сила руху', 'Intensity'), 10, 100, scene.intensity, set('intensity')),
    effect(scene, t('Обводка', 'Outline'), 'outline', (redraw) => {
      const { colors, picker } = styled(scene, 'outline', STYLES, redraw);
      return {
        colors,
        settings: [picker,
          scene.outlineStyle === 'theme-safe' ? h('span', { class: 'muted' }, t(
            'Це подвійний контур для контрасту. Автоматичне перефарбування Telegram обирається під час створення нового emoji-паку.',
            'This is a double outline for contrast. Telegram recoloring is selected when creating a new emoji pack.',
          )) : null,
          slider(t('Товщина обводки', 'Outline width'), 2, 40, scene.outlineWidth, set('outlineWidth'), 14)],
      };
    }),
    effect(scene, t('Сяйво', 'Glow'), 'glow', (redraw) => {
      const { colors, picker } = styled(scene, 'glow', GLOW_STYLES, redraw);
      return {
        colors,
        settings: [picker, slider(t('Розмір сяйва', 'Glow size'), 8, 90, scene.glowSize, set('glowSize'), 36)],
      };
    }),
    effect(scene, t('Тінь', 'Shadow'), 'shadow', () => ({
      settings: [
        slider(t('Розмиття тіні', 'Shadow blur'), 0, 50, scene.shadowBlur, set('shadowBlur'), 18),
        slider(t('Відступ тіні', 'Shadow offset'), 0, 40, scene.shadowOffset, set('shadowOffset'), 14),
        slider(t('Темність тіні', 'Shadow opacity'), 10, 100, scene.shadowOpacity, set('shadowOpacity'), 60),
      ],
    })),
  );
}
