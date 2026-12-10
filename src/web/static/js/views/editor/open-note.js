// A video note opened from the button under it in the chat
import { api } from '../../core/api.js';
import { sheetSource } from '../../core/media.js';
import { CANVAS_SIZE, imageLayer } from '../../render/scene.js';
import { addLayer, editor, resetEditor } from './state.js';

/** {fileId, replacing} from the page address, or null */
export function noteFromLink() {
  const query = new URLSearchParams(window.location.search);
  const fileId = query.get('note');
  if (!fileId) return null;
  const [packName, uid, type] = ['pack', 'uid', 'type'].map((key) => query.get(key));
  return { fileId, replacing: packName && uid && type ? { packName, uid, type } : null };
}

export async function openNote({ fileId, replacing }) {
  const source = await sheetSource(await api(`/note/${encodeURIComponent(fileId)}`, { raw: true }));
  resetEditor();
  // full size, exactly like the sticker already in the pack; the shape list is open
  // zoom matters only inside a shape: the circle must reach into its corners
  addLayer(imageLayer(source, { box: CANVAS_SIZE, zoom: 120, folds: { crop: true } }));
  editor.replacing = replacing;
}
