// History stays behind a small clock button until asked for
import { card } from './controls.js';
import { h } from './dom.js';

export function historyFold(title, grid) {
  const list = card(title, grid);
  list.hidden = true;
  const button = h('button', {
    class: 'history-toggle',
    title,
    'aria-label': title,
    'aria-expanded': 'false',
    onclick: () => {
      list.hidden = !list.hidden;
      button.classList.toggle('on', !list.hidden);
      button.setAttribute('aria-expanded', String(!list.hidden));
    },
  }, '🕘');
  return h('div', { class: 'history-fold' }, button, list);
}
