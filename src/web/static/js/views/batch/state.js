// Several stickers edited at once. The editor works on one of them; its picture
// layer is the part that differs, everything else is repeated on all.
import { CANVAS_SIZE, imageLayer } from '../../render/scene.js';
import { loadPackSticker } from '../editor/open-pack-sticker.js';
import { addLayer, editor, resetEditor } from '../editor/state.js';

export async function startBatch(pack, stickers) {
  const source = await loadPackSticker(stickers[0]);
  const layer = imageLayer(source, { box: CANVAS_SIZE, folds: { crop: true } });
  resetEditor();
  addLayer(layer);
  editor.batch = { pack, stickers, layer, current: stickers[0].uid, expanded: false, zoomed: false };
}

/** Shows another sticker of the batch in the editor */
export async function showSticker(sticker) {
  const { batch } = editor;
  batch.current = sticker.uid;
  const source = await loadPackSticker(sticker);
  // another one may have been tapped while this was loading
  if (batch.current === sticker.uid) Object.assign(batch.layer, { source, base: source });
}

/** The scene with `source` as the batch picture */
export function sceneWith(scene, layer, source) {
  return { ...scene, layers: scene.layers.map((item) => (item === layer ? { ...item, source, base: source } : item)) };
}

/** A copy of the work as it is now: touching a slider later does not change it */
export function frozenScene() {
  const { scene, batch } = editor;
  const layers = scene.layers.map((item) => ({ ...item }));
  const layer = layers[scene.layers.indexOf(batch.layer)];
  const frozen = { ...scene, layers };
  return (source) => sceneWith(frozen, layer, source);
}
