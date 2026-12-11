// Which sticker a saved work became, so opening it again can replace that sticker
import { api } from '../../core/api.js';
import { editorStore } from '../../core/store.js';

/** target: {packName, uid, type}, or {asset} while the bot is still adding it */
export async function rememberTarget(workId, target) {
  const entry = (await editorStore.all()).find((item) => item.id === workId);
  if (entry) await editorStore.put({ ...entry, target });
}

/** The sticker that can still be replaced, or null */
export async function findSticker(target) {
  if (!target) return null;
  try {
    const found = target.uid ? target : await api(`/published/${encodeURIComponent(target.asset)}`);
    const pack = await api(`/packs/${encodeURIComponent(found.packName)}`);
    if (!pack.stickers.some((sticker) => sticker.uid === found.uid)) return null;
    return { packName: found.packName, uid: found.uid, type: pack.type };
  } catch {
    return null; // deleted, or no connection: the work still opens
  }
}
