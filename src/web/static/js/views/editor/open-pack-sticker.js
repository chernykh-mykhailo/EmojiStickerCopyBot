// A sticker from a pack, loaded into the editor to be changed and put back
import { telegramFile } from '../../core/api.js';
import { loadSource, withType } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { editSticker } from './state.js';

export const becomesVideo = () =>
  t('Векторна анімація стане відеостікером', 'The vector animation will become a video sticker');

/** The picture or animation of a sticker */
export async function loadPackSticker(sticker) {
  return loadSource(await withType(await telegramFile(sticker.file_id)));
}

/** Resolves to a remark for the user, when there is something to say */
export async function openPackSticker(pack, sticker) {
  editSticker(await loadPackSticker(sticker), { packName: pack.name, uid: sticker.uid, type: pack.type });
  return sticker.format === 'animated' ? becomesVideo() : null;
}
