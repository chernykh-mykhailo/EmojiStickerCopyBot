// A pin on a preview: pinned it stays at the top while the page scrolls, unpinned it scrolls away
import { h } from './dom.js';
import { t } from './telegram.js';

const storageKey = (name) => `pin:${name}`;

function remembered(name) {
  try {
    return localStorage.getItem(storageKey(name)) !== '0';
  } catch {
    return true; // no storage: stay pinned
  }
}

function remember(name, pinned) {
  try {
    localStorage.setItem(storageKey(name), pinned ? '1' : '0');
  } catch {
    // the choice just will not survive a reload
  }
}

/** Adds the 📌 button to `target` (or into `slot`, a row of it); the choice is kept per `name` */
export function addPin(target, name, slot = null) {
  const apply = (pinned) => {
    target.classList.toggle('unpinned', !pinned);
    button.classList.toggle('off', !pinned);
    button.title = pinned ? t('Відкріпити', 'Unpin') : t('Закріпити', 'Pin');
  };
  const button = h('button', {
    class: 'pin-btn',
    onclick: (e) => {
      e.stopPropagation();
      const pinned = target.classList.contains('unpinned');
      remember(name, pinned);
      apply(pinned);
    },
  }, '📌');
  target.classList.add('pin-host');
  if (slot) {
    button.classList.add('inline');
    slot.append(button);
  } else {
    target.append(button);
  }
  apply(remembered(name));
  return target;
}
