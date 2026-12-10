// A film strip with a window on it: drag the window or its edges
import { h } from '../../core/dom.js';

export const MIN_PIECE = 0.5;
const round = (value) => Math.round(value * 10) / 10;

/** Keeps the piece inside the video and between the shortest and longest allowed */
export function fitPiece(start, end, total, longest, moved) {
  const limit = Math.min(longest, total);
  let a = Math.max(0, Math.min(start, total - MIN_PIECE));
  let b = Math.min(total, Math.max(end, MIN_PIECE));
  if (moved === 'start') {
    a = Math.min(a, b - MIN_PIECE);
    if (b - a > limit) b = a + limit; // pulling one edge too far drags the other along
  } else {
    b = Math.max(b, a + MIN_PIECE);
    if (b - a > limit) a = b - limit;
  }
  return [round(a), round(b)];
}

export function trimBar({ total, longest, piece, onMove, onDone }) {
  const pick = h('div', { class: 'trim-pick' },
    h('i', { class: 'trim-edge', 'data-edge': 'start' }),
    h('i', { class: 'trim-edge end', 'data-edge': 'end' }));
  const bar = h('div', { class: 'trim' }, pick);
  const draw = ([a, b]) => {
    pick.style.left = `${(a / total) * 100}%`;
    pick.style.width = `${((b - a) / total) * 100}%`;
  };
  draw(piece);

  bar.addEventListener('pointerdown', (down) => {
    const box = bar.getBoundingClientRect();
    const at = (event) => ((event.clientX - box.left) / box.width) * total;
    const edge = down.target.dataset.edge;
    let [a, b] = piece;
    // a tap outside the window brings the window there
    if (!edge && !pick.contains(down.target)) {
      const length = b - a;
      a = Math.max(0, Math.min(at(down) - length / 2, total - length));
      b = a + length;
    }
    const from = at(down);
    const origin = [a, b];
    const move = (event) => {
      const delta = at(event) - from;
      if (edge === 'start') piece = fitPiece(origin[0] + delta, origin[1], total, longest, 'start');
      else if (edge === 'end') piece = fitPiece(origin[0], origin[1] + delta, total, longest, 'end');
      else {
        const length = origin[1] - origin[0];
        const left = Math.max(0, Math.min(origin[0] + delta, total - length));
        piece = [round(left), round(left + length)];
      }
      draw(piece);
      onMove(piece);
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      onDone(piece);
    };
    bar.setPointerCapture(down.pointerId);
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
    move(down);
  });

  return {
    element: bar,
    set(next) {
      piece = next;
      draw(piece);
    },
  };
}
