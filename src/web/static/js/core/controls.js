// Reusable form controls
import { h } from './dom.js';
import { t } from './telegram.js';
import { guard } from './ui.js';

export const card = (title, ...children) =>
  h('div', { class: 'card' }, title ? h('h2', {}, title) : null, ...children);

/** A row of buttons with one active. options: [value, label, cssText?][] */
export function chips(options, current, onPick) {
  const box = h('div', { class: 'chips' });
  for (const [value, label, style] of options) {
    const button = h('button', {
      class: value === current ? 'on' : '',
      onclick: () => {
        box.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
        button.classList.add('on');
        onPick(value);
      },
    }, label);
    if (style) button.style.cssText = style;
    box.append(button);
  }
  return box;
}

/** resetTo: when given, a ↺ button puts the slider back exactly to that value */
export function slider(label, min, max, value, onInput, resetTo = null) {
  const paint = (input) => input.style.setProperty('--fill', `${((input.value - min) / (max - min)) * 100}%`);
  const input = h('input', {
    type: 'range', min, max, value,
    oninput: () => {
      paint(input);
      onInput(+input.value);
    },
  });
  paint(input);
  if (resetTo === null) return h('label', { class: 'slider' }, label, input);

  const reset = h('button', {
    class: 'slider-reset',
    title: t('Скинути', 'Reset'),
    onclick: () => {
      input.value = resetTo;
      paint(input);
      onInput(resetTo);
    },
  }, '↺');
  return h('div', { class: 'slider' }, h('div', { class: 'slider-head' }, label, reset), input);
}

export const colorInput = (value, onInput) =>
  h('input', { type: 'color', value, oninput: (e) => onInput(e.target.value) });

export function filePicker(label, accept, onFile) {
  const input = h('input', {
    type: 'file',
    accept,
    hidden: true,
    onchange: async () => {
      const file = input.files[0];
      input.value = '';
      if (file) await guard(() => onFile(file));
    },
  });
  return h('button', { onclick: (e) => e.target !== input && input.click() }, label, input);
}

export const PALETTES = [
  ['#2e4058', '#cfe8ff'], ['#ffffff', '#111111'], ['#111111', '#ffffff'], ['#c6f24e', '#1b2405'],
  ['#e8394a', '#ffffff'], ['#6d45f0', '#e6dcff'], ['#ff8a2a', '#2a1402'], ['#14b8a6', '#eafffb'],
  ['#2f6bff', '#ffffff'], ['#ffd45c', '#4a2c00'], ['#ff5fa8', '#fff0f7'], ['#103d2b', '#6ee787'],
];

export function paletteRow(onPick) {
  return h('div', { class: 'chips' }, PALETTES.map(([fill, line]) => {
    const button = h('button', { class: 'swatch', onclick: () => onPick(fill, line) });
    button.style.background = `linear-gradient(135deg, ${fill} 50%, ${line} 50%)`;
    return button;
  }));
}
