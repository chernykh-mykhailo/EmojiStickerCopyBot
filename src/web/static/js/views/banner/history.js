// Saved banners: tap one to bring its settings and items back
import { h } from '../../core/dom.js';
import { historyFold } from '../../core/history-fold.js';
import { createCanvas, loadImage, loadSource, toBlob } from '../../core/media.js';
import { store } from '../../core/store.js';
import { t } from '../../core/telegram.js';
import { guard, toast } from '../../core/ui.js';
import { drawBanner } from './draw.js';
import { banner, bannerSize } from './state.js';
import { templateSource } from './items-panel.js';

const MAX_SAVED = 12;
const THUMB_WIDTH = 320;
const SETTINGS = [
  'size', 'customWidth', 'customHeight', 'itemSize', 'gap', 'scroll', 'speed', 'motion', 'title', 'font',
  'titleColor', 'titleSize', 'format',
];

async function thumbnail() {
  const { width, height } = bannerSize();
  const canvas = createCanvas(THUMB_WIDTH, Math.round((THUMB_WIDTH * height) / width));
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBanner(ctx, 0);
  return toBlob(canvas, 'image/jpeg', 0.8);
}

/** Items come from a shape or from a file; both can be rebuilt later */
const itemOrigin = (item) => (item.shape ? { shape: item.shape } : { blob: item.blob });

export async function saveBanner() {
  const { background } = banner;
  const entry = {
    id: banner.historyId ?? Date.now(),
    savedAt: Date.now(),
    thumb: await thumbnail(),
    settings: Object.fromEntries(SETTINGS.map((key) => [key, banner[key]])),
    background: { kind: background.kind, colors: background.colors, image: background.image?.blob ?? null },
    items: banner.items.map(itemOrigin),
  };
  banner.historyId = entry.id;
  await store.put(entry);
  const saved = (await store.all()).sort((a, b) => b.savedAt - a.savedAt);
  await Promise.all(saved.slice(MAX_SAVED).map((old) => store.remove(old.id)));
}

async function restore(entry) {
  Object.assign(banner, entry.settings, { historyId: entry.id });
  banner.items = await Promise.all(entry.items.map((item) =>
    (item.shape ? templateSource(item.shape) : loadSource(item.blob))));
  const { kind, colors, image } = entry.background;
  const picture = image ? await loadImage(image) : null;
  banner.background = {
    kind,
    colors,
    image: picture && { img: picture, frames: 1, fps: 0, w: picture.width, h: picture.height, blob: image },
  };
}

function tile(entry, reload) {
  const url = URL.createObjectURL(entry.thumb);
  return h('div', { class: 'saved' },
    h('button', {
      class: 'tile',
      onclick: () => guard(async () => {
        await restore(entry);
        toast(t('Банер відновлено: можна міняти', 'Banner restored: go ahead and edit'));
        reload();
      }),
    }, h('img', { src: url, onload: () => URL.revokeObjectURL(url) })),
    h('button', {
      class: 'remove',
      'aria-label': t('Видалити', 'Delete'),
      onclick: () => guard(async () => {
        await store.remove(entry.id);
        if (banner.historyId === entry.id) banner.historyId = null;
        reload();
      }),
    }, '✕'));
}

/** Fills itself after the saved banners are read, so the view opens at once */
export function historyPanel(reload) {
  const box = h('div');
  store.all().then((entries) => {
    if (!entries.length) return;
    entries.sort((a, b) => b.savedAt - a.savedAt);
    box.append(historyFold(t('Мої банери', 'My banners'),
      h('div', { class: 'grid history' }, entries.map((entry) => tile(entry, reload)))));
  }).catch(console.error);
  return box;
}
