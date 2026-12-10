// The background behind everything: nothing, the blurred picture, a color or a gradient
import { PALETTES, card, chips, colorInput, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { editor } from './state.js';

const KINDS = [
  ['none', t('Прозорий', 'None')],
  ['picture', t('✨ Під картинку', '✨ From the picture')],
  ['color', t('Колір', 'Color')],
  ['gradient', t('Градієнт', 'Gradient')],
];
const SHAPES = [
  ['rounded', t('Заокруглений', 'Rounded')],
  ['circle', t('Круг', 'Circle')],
  ['square', t('Квадрат', 'Square')],
];

const set = (key) => (v) => (editor.scene[key] = v);

const blurSliders = (scene) => [
  slider(t('Розмиття', 'Blur'), 0, 100, scene.bgBlur, set('bgBlur'), 75),
  slider(t('Наближення фону', 'Background zoom'), 100, 300, scene.bgZoom, set('bgZoom'), 150),
  slider(t('Затемнення', 'Darkening'), 0, 70, scene.bgShade, set('bgShade'), 18),
];

export function backdropPanel() {
  const box = h('div');
  const draw = () => {
    const { scene } = editor;
    const apply = (changes) => {
      Object.assign(scene, changes);
      draw();
    };
    const swatches = PALETTES.map(([first, second]) => {
      const button = h('button', { class: 'swatch', onclick: () => apply({ bgColor: first, bgColor2: second }) });
      button.style.background = scene.bg === 'gradient' ? `linear-gradient(135deg, ${first}, ${second})` : first;
      return button;
    });

    box.replaceChildren(card(t('Задній фон', 'Background'),
      chips(KINDS, scene.bg, (bg) => apply({ bg })),
      ...(scene.bg === 'none' ? [] : [
        ...(scene.bg === 'picture' ? blurSliders(scene) : [
          h('div', { class: 'chips' }, swatches),
          h('div', { class: 'row' },
            colorInput(scene.bgColor, (v) => (scene.bgColor = v)),
            scene.bg === 'gradient' ? colorInput(scene.bgColor2, (v) => (scene.bgColor2 = v)) : null,
            h('span', { class: 'muted' }, t('свій колір', 'your color')),
          ),
        ]),
        chips(SHAPES, scene.bgShape, (bgShape) => (scene.bgShape = bgShape)),
        slider(t('Розмір фону', 'Background size'), 40, 100, scene.bgSize, (v) => (scene.bgSize = v), 100),
        h('span', { class: 'muted' }, t(
          'Щоб фон було краще видно, зменш «Розмір» картинки або вибери їй форму.',
          'To see more of it, make the picture smaller or give it a shape.',
        )),
      ]),
    ));
  };
  draw();
  return box;
}
