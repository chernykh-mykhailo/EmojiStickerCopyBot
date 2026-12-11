// What the "edit in Studio" button under a sticker in the chat asks to open
import { api } from '../../core/api.js';
import { sheetSource } from '../../core/media.js';
import { t } from '../../core/telegram.js';
import { CANVAS_SIZE, imageLayer } from '../../render/scene.js';
import { clipSource, STICKER_SECONDS } from './clip-source.js';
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

/** A video longer than a sticker: starts with its beginning, any part can be picked */
async function openClip({ fileId, total, isRound }, replacing) {
  const clip = { fileId, total, isRound, start: 0, length: Math.min(STICKER_SECONDS, total) };
  const source = await clipSource(clip);
  resetEditor();
  clip.layer = imageLayer(source, { box: CANVAS_SIZE, round: isRound });
  addLayer(clip.layer);
  Object.assign(editor, { replacing, clip });
  return t('Вибери шматок під картинкою', 'Pick the part below the picture');
}

async function openSticker(packName, uid) {
  const pack = await api(`/packs/${encodeURIComponent(packName)}`);
  const sticker = pack.stickers.find((item) => item.uid === uid);
  if (!sticker) throw new Error(t('Цього стікера вже немає в паку', 'This sticker is no longer in the pack'));
  return (await openPackSticker(pack, sticker)) || t('Стікер у редакторі', 'The sticker is in the editor');
}

/** The pack to show, when the link asks for a whole pack and not one sticker of it */
export function packFromLink() {
  const query = new URLSearchParams(window.location.search);
  return ['uid', 'note', 'clip'].some((key) => query.has(key)) ? null : query.get('pack');
}

/** Null for an ordinary start, otherwise a promise of the message to show once loaded */
export function openFromLink() {
  const query = new URLSearchParams(window.location.search);
  const [note, packName, uid, type] = ['note', 'pack', 'uid', 'type'].map((key) => query.get(key));
  const replacing = packName && uid && type ? { packName, uid, type } : null;
  const fileId = query.get('clip');
  const total = Number(query.get('seconds'));
  if (fileId && total > 0) return openClip({ fileId, total, isRound: query.get('round') === '1' }, replacing);
  if (note) return openNote(note, replacing);
  return packName && uid ? openSticker(packName, uid) : null;
}
