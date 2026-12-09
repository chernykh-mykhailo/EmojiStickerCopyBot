import { telegramFile } from './api.js';
import { h } from './dom.js';
import { withType } from './media.js';

/** Small picture of a sticker from a pack */
export function stickerPreview(sticker) {
  const isVideo = !sticker.thumb_id && sticker.format === 'video';
  const element = isVideo
    ? h('video', { autoplay: true, loop: true, muted: true, playsInline: true })
    : h('img', { alt: sticker.emoji });

  telegramFile(sticker.thumb_id || sticker.file_id)
    .then(async (blob) => (element.src = URL.createObjectURL(await withType(blob))))
    .catch(() => {});
  return element;
}
