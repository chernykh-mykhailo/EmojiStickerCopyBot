// Stickers of a pack redone with one scene: put back in their places or added next to them
import { api } from '../../core/api.js';
import { uploadSticker } from '../../render/export.js';
import { loadPackSticker } from '../editor/open-pack-sticker.js';

const MAX_WAIT_SECONDS = 60;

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

/** sceneOf(source): the scene with that picture in it */
const uploadChanged = async (pack, sticker, sceneOf) =>
  uploadSticker(sceneOf(await loadPackSticker(sticker)), pack.type);

export async function replaceSticker(pack, sticker, sceneOf) {
  const asset = await uploadChanged(pack, sticker, sceneOf);
  await patiently(() => api(`/packs/${pack.name}/stickers/${sticker.uid}`, { method: 'PATCH', json: { asset } }));
}

/** Uploads changed copies and asks the bot to add them to the same pack; the originals stay */
export async function addCopies(pack, stickers, sceneOf, onProgress) {
  const items = [];
  for (const sticker of stickers) {
    onProgress(items.length);
    items.push({ asset: await uploadChanged(pack, sticker, sceneOf), emojis: [sticker.emoji || '🙂'] });
  }
  await api('/publish', { method: 'POST', json: { type: pack.type, packName: pack.name, items } });
}
