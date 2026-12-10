// A sticker from a pack, loaded into the editor to be changed and put back
import { telegramFile } from '../../core/api.js';
import { loadSource, withType } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { editSticker } from './state.js';

/** Resolves to a remark for the user, when there is something to say */
export async function openPackSticker(pack, sticker) {
  const isTgs = sticker.format === 'animated';
  const blob = await telegramFile(isTgs ? sticker.thumb_id : sticker.file_id);
  editSticker(await loadSource(await withType(blob)), { packName: pack.name, uid: sticker.uid, type: pack.type });
  return isTgs ? t('Векторна анімація відкрита як картинка', 'Vector animation opened as a still') : null;
}
