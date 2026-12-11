// A sticker from a pack, loaded into the editor to be changed and put back
import { telegramFile } from '../../core/api.js';
import { loadSource, withType } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { editSticker } from './state.js';

/** The picture of a sticker; a vector animation only has its still thumbnail */
export async function loadPackSticker(sticker) {
  const fileId = sticker.format === 'animated' ? sticker.thumb_id : sticker.file_id;
  return loadSource(await withType(await telegramFile(fileId)));
}

/** Resolves to a remark for the user, when there is something to say */
export async function openPackSticker(pack, sticker) {
  const isTgs = sticker.format === 'animated';
  editSticker(await loadPackSticker(sticker), { packName: pack.name, uid: sticker.uid, type: pack.type });
  return isTgs ? t('Векторна анімація відкрита як картинка', 'Vector animation opened as a still') : null;
}
