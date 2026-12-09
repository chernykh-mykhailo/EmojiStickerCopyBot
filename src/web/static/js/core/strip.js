// A one-row strip of previews that a small button opens into the whole grid
import { h } from './dom.js';
import { dragScroll } from './drag-scroll.js';
import { t } from './telegram.js';

/** Returns the toggle button for `strip`, which must have class "strip" */
export function foldToggle(strip, whatAll) {
  dragScroll(strip);
  const closed = `▾ ${whatAll}`;
  const toggle = h('button', {
    onclick: () => {
      const open = strip.classList.toggle('open');
      toggle.textContent = open ? t('▴ Згорнути', '▴ Fold') : closed;
    },
  }, closed);
  return toggle;
}
