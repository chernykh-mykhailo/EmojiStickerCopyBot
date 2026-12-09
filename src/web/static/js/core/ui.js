// Toasts, the bottom sheet and error handling
import { h } from './dom.js';
import { makeResizable } from './panel-resize.js';

let toastTimer;

export function toast(message, isError = false) {
  const box = document.getElementById('toast');
  box.textContent = message;
  box.className = isError ? 'error' : '';
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 3500);
}

/** Runs an action and shows its error to the user */
export async function guard(action) {
  try {
    await action();
  } catch (error) {
    console.error(error);
    toast(error.message || String(error), true);
  }
}

const sheetBox = () => document.getElementById('sheet');

export function openSheet(...children) {
  const box = sheetBox();
  box.className = '';
  box.replaceChildren(h('div', {}, ...children));
  box.hidden = false;
  box.onclick = (e) => {
    if (e.target === box && !box.dataset.busy) closeSheet();
  };
}

/** A low sheet without a dark backdrop: the page behind stays visible and usable */
export function openPanel(...children) {
  const grip = h('div', { class: 'grip' });
  openSheet(grip, ...children);
  const box = sheetBox();
  box.classList.add('panel');
  makeResizable(box.firstElementChild, grip);
}

/** A busy sheet cannot be closed by tapping outside */
export function setSheetBusy(isBusy) {
  if (isBusy) sheetBox().dataset.busy = '1';
  else delete sheetBox().dataset.busy;
}

export function closeSheet() {
  setSheetBusy(false);
  sheetBox().hidden = true;
  sheetBox().replaceChildren();
}
