// What the "edit in Studio" button under a sticker in the chat asks to open
import { api } from '../../core/api.js';
import { sheetSource } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { CANVAS_SIZE, imageLayer } from '../../render/scene.js';
import { openPackSticker } from './open-pack-sticker.js';
import { addLayer, editor, resetEditor } from './state.js';

async function openNote(fileId, replacing) {
  const source = await sheetSource(await api(`/note/${encodeURIComponent(fileId)}`, { raw: true }));
  resetEditor();
  // full size, exactly like the sticker already in the pack; the shape list is open
  addLayer(imageLayer(source, { box: CANVAS_SIZE, round: true, folds: { crop: true } }));
  editor.replacing = replacing;
  return t('Кружечок у редакторі', 'The video note is in the editor');
}

async function openSticker(packName, uid) {
  const pack = await api(`/packs/${encodeURIComponent(packName)}`);
  const sticker = pack.stickers.find((item) => item.uid === uid);
  if (!sticker) throw new Error(t('Цього стікера вже немає в паку', 'This sticker is no longer in the pack'));
  return (await openPackSticker(pack, sticker)) || t('Стікер у редакторі', 'The sticker is in the editor');
}

/** Null for an ordinary start, otherwise a promise of the message to show once loaded */
export function openFromLink() {
  const query = new URLSearchParams(window.location.search);
  const [note, packName, uid, type] = ['note', 'pack', 'uid', 'type'].map((key) => query.get(key));
  if (note) return openNote(note, packName && uid && type ? { packName, uid, type } : null);
  return packName && uid ? openSticker(packName, uid) : null;
}
