// What the editor is working on; survives tab switches
import { CANVAS_SIZE, createScene, imageLayer } from '../../render/scene.js';

export const editor = {
  scene: createScene(),
  selected: null,
  /** {packName, uid, title} when an existing sticker is being edited */
  replacing: null,
  /** the saved entry this work belongs to, so saving again updates it */
  historyId: null,
  /** {fileId, total, isRound, start, length, layer} while a part of a long video can be picked */
  clip: null,
};

export function addLayer(layer) {
  editor.scene.layers.push(layer);
  editor.selected = layer;
}

export function removeLayer(layer) {
  editor.scene.layers = editor.scene.layers.filter((item) => item !== layer);
  editor.selected = editor.scene.layers.at(-1) || null;
}

export function raiseLayer(layer) {
  removeLayer(layer);
  addLayer(layer);
}

export function editSticker(source, replacing) {
  editor.scene = createScene();
  addLayer(imageLayer(source, { box: CANVAS_SIZE }));
  editor.replacing = replacing;
  editor.clip = null;
}

export function resetEditor() {
  Object.assign(editor, { scene: createScene(), selected: null, replacing: null, historyId: null, clip: null });
}
