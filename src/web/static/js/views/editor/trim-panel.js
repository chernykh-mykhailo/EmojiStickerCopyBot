// Which part of a long video goes into the sticker
import { api } from '../../core/api.js';
import { card } from '../../core/controls.js';
import { h } from '../../core/dom.js';
import { t } from '../../core/telegram.js';
import { toast } from '../../core/ui.js';
import { clipSource, MAX_PIECE, STICKER_SECONDS } from './clip-source.js';
import { fitPiece, trimBar } from './trim-bar.js';
import { editor } from './state.js';

let latest = 0; // only the answer to the last request is shown

async function load(clip, status) {
  const request = (latest += 1);
  status.textContent = t('Вирізаю шматок…', 'Cutting…');
  try {
    const source = await clipSource(clip);
    if (request !== latest) return;
    // cut-outs were made for the old frames
    Object.assign(clip.layer, { source, base: undefined, cuts: undefined, keyOn: false, smartOn: false });
    status.textContent = '';
  } catch (error) {
    if (request !== latest) return;
    status.textContent = '';
    toast(error.message, true);
  }
}

export function trimPanel() {
  const { clip } = editor;
  if (!clip || !editor.scene.layers.includes(clip.layer)) return h('div');
  const { total } = clip;
  const piece = () => [clip.start, clip.start + clip.length];
  const status = h('div', { class: 'cut-status' });
  const summary = h('div', { class: 'muted' });
  const field = (label, edge) => {
    const input = h('input', {
      type: 'number', inputMode: 'decimal', step: 0.1, min: 0, max: total, 'aria-label': label,
      onchange: () => {
        const [a, b] = piece();
        const value = Number(input.value.replace(',', '.'));
        const next = edge === 'start' ? fitPiece(value, b, total, MAX_PIECE, edge) : fitPiece(a, value, total, MAX_PIECE, edge);
        apply(next);
      },
    });
    return { input, element: h('label', { class: 'grow' }, h('span', { class: 'muted' }, label), input) };
  };
  const from = field(t('Від, с', 'From, s'), 'start');
  const to = field(t('До, с', 'To, s'), 'end');

  const show = ([a, b]) => {
    from.input.value = a.toFixed(1);
    to.input.value = b.toFixed(1);
    const length = b - a;
    summary.textContent = length > STICKER_SECONDS
      ? t(`${length.toFixed(1)} с, прискорено в ${(length / 2.9).toFixed(1)} раза`,
        `${length.toFixed(1)} s, sped up ${(length / 2.9).toFixed(1)}×`)
      : t(`${length.toFixed(1)} с, звичайна швидкість`, `${length.toFixed(1)} s, normal speed`);
  };
  const keep = ([a, b]) => {
    const changed = a !== clip.start || Math.abs(b - a - clip.length) > 0.01;
    Object.assign(clip, { start: a, length: Math.round((b - a) * 10) / 10 });
    if (changed) load(clip, status);
  };
  const bar = trimBar({ total, longest: MAX_PIECE, piece: piece(), onMove: show, onDone: keep });
  const apply = (next) => {
    bar.set(next);
    show(next);
    keep(next);
  };
  show(piece());

  api(`/clip/${encodeURIComponent(clip.fileId)}/timeline?seconds=${total}`, { raw: true })
    .then((response) => response.blob())
    .then((blob) => {
      bar.element.style.backgroundImage = `url(${URL.createObjectURL(blob)})`;
    })
    .catch(console.error); // the bar works without pictures too

  return card(t('✂️ Який шматок взяти', '✂️ Which part to take'),
    bar.element,
    h('div', { class: 'row trim-numbers' }, from.element, to.element),
    summary,
    status,
    h('div', { class: 'muted' }, t(
      `Стікер триває 3 с. Довший шматок (до ${MAX_PIECE} с) прискориться.`,
      `A sticker lasts 3 s. A longer part (up to ${MAX_PIECE} s) is sped up.`,
    )));
}
