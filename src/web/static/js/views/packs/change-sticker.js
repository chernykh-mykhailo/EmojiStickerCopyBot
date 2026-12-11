// Stickers of a pack, changed (shape, light): put back in their places or added next to them
import { api } from '../../core/api.js';
import { uploadSticker } from '../../render/export.js';
import { loadPackSticker } from '../editor/open-pack-sticker.js';

const MAX_WAIT_SECONDS = 60;

/** The scene for one picture; change: {layer, scene} from the batch settings */
export const changedScene = (source, { layer, scene }) => ({ ...scene, layers: [{ ...layer, source }] });

/** Telegram limits how often a set may be changed and says how long to wait */
async function patiently(action) {
  try {
    return await action();
  } catch (error) {
    const seconds = +/retry (?:in|after) (\d+)/i.exec(error.message)?.[1];
    if (!seconds || seconds > MAX_WAIT_SECONDS) throw error;
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    return action();
  }
}

const uploadChanged = async (pack, sticker, change) =>
  uploadSticker(changedScene(await loadPackSticker(sticker), change), pack.type);

export async function replaceSticker(pack, sticker, change) {
  const asset = await uploadChanged(pack, sticker, change);
  await patiently(() => api(`/packs/${pack.name}/stickers/${sticker.uid}`, { method: 'PATCH', json: { asset } }));
}

/** Uploads changed copies and asks the bot to add them to the same pack; the originals stay */
export async function addCopies(pack, stickers, change, onProgress) {
  const items = [];
  for (const sticker of stickers) {
    onProgress(items.length);
    items.push({ asset: await uploadChanged(pack, sticker, change), emojis: [sticker.emoji || '🙂'] });
  }
  await api('/publish', { method: 'POST', json: { type: pack.type, packName: pack.name, items } });
}
