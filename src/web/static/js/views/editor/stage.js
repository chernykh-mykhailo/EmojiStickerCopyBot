import { addPin } from '../../core/pin.js';
// Live preview where layers are dragged with a finger
import { animate } from '../../core/animate.js';
import { h } from '../../core/dom.js';
import { hitLayer } from '../../render/layers.js';
import { inset, renderScene } from '../../render/render.js';
import { CANVAS_SIZE } from '../../render/scene.js';
import { editor } from './state.js';

export function createStage(onSelect) {
  const canvas = h('canvas', { class: 'square', width: CANVAS_SIZE, height: CANVAS_SIZE });
  const ctx = canvas.getContext('2d');
  let drag = null;

  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = CANVAS_SIZE / rect.width;
    const { scale, offset } = inset(editor.scene);
    return {
      x: ((event.clientX - rect.left) * ratio - offset) / scale,
      y: ((event.clientY - rect.top) * ratio - offset) / scale,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = point(event);
    const hit = [...editor.scene.layers].reverse().find((layer) => hitLayer(ctx, layer, x, y));
    if (!hit) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { layer: hit, dx: hit.x - x, dy: hit.y - y };
    if (editor.selected !== hit) {
      editor.selected = hit;
      onSelect();
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const { x, y } = point(event);
    drag.layer.x = Math.round(x + drag.dx);
    drag.layer.y = Math.round(y + drag.dy);
  });
  const stop = () => (drag = null);
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  animate(canvas, (time) => renderScene(ctx, editor.scene, time, CANVAS_SIZE));
  return addPin(h('div', { class: 'card stage' }, canvas), 'editor');
}
