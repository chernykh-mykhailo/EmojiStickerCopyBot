// Motion, background and title of the banner
import { card, chips, colorInput, filePicker, slider } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { FONTS, loadFont } from '../../core/fonts.js';
import { loadImage } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { MOTION_OPTIONS } from '../../render/motion.js';
import { banner, GRADIENTS } from './state.js';

export const motionPanel = () => card(t('Рух', 'Motion'),
  chips(
    [['left', t('← Вліво', '← Left')], ['right', t('→ Вправо', '→ Right')], ['none', t('Без прокрутки', 'No scroll')]],
    banner.scroll,
    (v) => (banner.scroll = v),
  ),
  chips(
    [['slow', t('Повільно', 'Slow')], ['normal', t('Звичайно', 'Normal')], ['fast', t('Швидко', 'Fast')]],
    banner.speed,
    (v) => (banner.speed = v),
  ),
  chips(MOTION_OPTIONS, banner.motion, (v) => (banner.motion = v)),
);

export function backgroundPanel() {
  const setGradient = (colors) => Object.assign(banner.background, { kind: 'gradient', colors });
  const swatches = GRADIENTS.map((colors) => {
    const button = h('button', { class: 'swatch', onclick: () => setGradient(colors) });
    button.style.background = `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
    return button;
  });

  return card(t('Фон', 'Background'),
    h('div', { class: 'chips' }, swatches),
    h('div', { class: 'row' },
      colorInput(banner.background.colors[0], (v) => setGradient([v, v])),
      filePicker(t('Своє фото', 'Photo'), 'image/*', async (file) => {
        const img = await loadImage(file);
        const image = { img, frames: 1, fps: 0, w: img.width, h: img.height, blob: file };
        Object.assign(banner.background, { kind: 'image', image });
      }),
      h('button', { onclick: () => (banner.background.kind = 'none') }, t('Без фону', 'None')),
    ),
  );
}

export const titlePanel = () => card(t('Напис', 'Title'),
  h('input', {
    type: 'text',
    value: banner.title,
    maxLength: 60,
    placeholder: t('Наприклад, назва каналу', 'E.g. channel name'),
    oninput: (e) => {
      banner.title = e.target.value;
      loadFont(banner.font, banner.title);
    },
  }),
  chips(FONTS.map((f) => [f, f, `font-family:"${f}"`]), banner.font, (font) => {
    banner.font = font;
    loadFont(font, banner.title);
  }),
  h('div', { class: 'row' },
    colorInput(banner.titleColor, (v) => (banner.titleColor = v)),
    h('div', { class: 'grow' },
      slider(t('Розмір', 'Size'), 10, 60, banner.titleSize, (v) => (banner.titleSize = v))),
  ),
);
