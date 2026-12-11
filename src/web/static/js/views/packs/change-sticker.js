// One sticker of a pack, changed (shape, light) and put back in its place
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

export async function changeSticker(pack, sticker, change) {
  const scene = changedScene(await loadPackSticker(sticker), change);
  const asset = await uploadSticker(scene, pack.type);
  await patiently(() => api(`/packs/${pack.name}/stickers/${sticker.uid}`, { method: 'PATCH', json: { asset } }));
}
