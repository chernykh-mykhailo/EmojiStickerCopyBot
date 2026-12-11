// Stickers of a pack, changed (shape, light): put back in their places or added next to them
import { api } from '../../core/api.js';
import { ADJUST_KEYS } from '../../render/adjust.js';
import { uploadSticker } from '../../render/export.js';
import { CANVAS_SIZE, createScene, imageLayer } from '../../render/scene.js';
import { loadPackSticker } from '../editor/open-pack-sticker.js';

const MAX_WAIT_SECONDS = 60;

/** change: {crop, shapeSize} and the light settings; crop may be null */
export const changedScene = (source, change) => createScene([imageLayer(source, {
  box: CANVAS_SIZE,
  crop: change.crop,
  shapeSize: change.shapeSize,
  ...Object.fromEntries(ADJUST_KEYS.map((key) => [key, change[key] || 0])),
})]);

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
