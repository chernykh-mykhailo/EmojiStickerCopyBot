// A round picture saved on a white square (a video note) put into another shape:
// the corners are cut off and the shape is filled up in one of these ways.
import { ambientImage } from './ambient.js';
import { CANVAS_SIZE } from './scene.js';

// a little inside the circle, so its soft light rim goes too
const RADIUS = 0.96;

/** 'keep' | 'zoom' | 'blur' | 'color'. A video note taken from the original is enlarged by default. */
export const cornerMode = (layer) => layer.corners || (layer.round ? 'zoom' : 'keep');

/** How much to enlarge the picture so that its circle reaches every corner of the shape */
export const cornerZoom = (layer, reach) =>
  (cornerMode(layer) === 'zoom' ? Math.max(1, reach / ((CANVAS_SIZE / 2) * RADIUS)) : 1);

/** Cuts the canvas to the circle of the photo drawn at `place` and paints what is behind it */
export function fillCorners(ctx, layer, place, time) {
  // nothing chosen: a video note is already round, there is nothing to cut
  if (!layer.corners || layer.corners === 'keep') return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  ctx.arc(place.x + place.w / 2, place.y + place.h / 2, (Math.min(place.w, place.h) / 2) * RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-over';
  if (layer.corners === 'color') {
    ctx.fillStyle = layer.cornerColor;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  }
  if (layer.corners === 'blur') {
    // the picture itself, enlarged and blurred, lit like the sharp one
    ctx.drawImage(ambientImage({ layers: [{ ...layer, kind: 'image', source: layer.photo }], bgZoom: 150 }, time), 0, 0);
  }
  ctx.restore();
}
