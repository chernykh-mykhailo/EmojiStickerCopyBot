// Drawing of single layers and their bounds (used for dragging)
import { createCanvas, drawSource } from '../core/media.js';
import { findTemplate } from '../templates/index.js';
import { adjust, isAdjusted } from './adjust.js';
import { cornerZoom, fillCorners } from './corners.js';
import { frameImage } from './frame.js';
import { CANVAS_SIZE, shapeLayer } from './scene.js';
import { shapeFit, shapeMask, softShapeMask } from './shape-mask.js';
import { drawFittedText, drawText, measureText, measureTextBlock } from './text.js';

const TEXT_SIZE = 90;

function textSize(ctx, layer) {
  const wanted = layer.fontSize || layer.size || TEXT_SIZE;
  if (!layer.fit) return wanted;
  const { width, height } = measureTextBlock(ctx, layer.text, layer.font, wanted);
  const fittedWidth = width * (layer.tableBoard ? 1.38 : 1);
  const scale = Math.min(
    1,
    (CANVAS_SIZE * 0.86) / Math.max(fittedWidth, 1),
    (CANVAS_SIZE * 0.86) / Math.max(height, 1),
  );
  return wanted * scale;
}

/** How far the picture is moved, in canvas pixels (layer.shiftX/Y are percents) */
const shiftOf = (layer) => ({
  dx: (layer.shiftX * CANVAS_SIZE) / 100,
  dy: (layer.shiftY * CANVAS_SIZE) / 100,
});

function fit(source, box) {
  const ratio = Math.min(box.w / source.w, box.h / source.h);
  const w = source.w * ratio;
  const h = source.h * ratio;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** The photo, covering the whole canvas and cut to the template's silhouette */
function photoInShape(template, layer, time) {
  const result = createCanvas(CANVAS_SIZE, CANVAS_SIZE);
  const ctx = result.getContext('2d', { willReadFrequently: isAdjusted(layer) });
  const { photo } = layer;
  const ratio = (Math.max(CANVAS_SIZE / photo.w, CANVAS_SIZE / photo.h) * layer.zoom) / 100;
  const w = photo.w * ratio;
  const h = photo.h * ratio;
  const { dx, dy } = shiftOf(layer);
  const place = { x: (CANVAS_SIZE - w) / 2 + dx, y: (CANVAS_SIZE - h) / 2 + dy, w, h };
  drawSource(ctx, photo, time, place.x, place.y, w, h);
  adjust(result, layer); // before the corners and the frame, which keep their colours
  fillCorners(ctx, layer, place, time);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(softShapeMask(template, layer, layer.shapeSize, layer.fillSticker, layer.edgeSoftness), 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return result;
}

/** The picture with its light and colour changed, drawn centered */
function drawAdjusted(ctx, layer, time, w, h) {
  const art = createCanvas(Math.round(w), Math.round(h));
  drawSource(art.getContext('2d', { willReadFrequently: true }), layer.source, time, 0, 0, art.width, art.height);
  ctx.drawImage(adjust(art, layer), -w / 2, -h / 2, w, h);
}

/** An image cut to a template silhouette (and optionally framed), drawn centered in a side x side square */
function drawCropped(ctx, layer, time, side) {
  const template = findTemplate(layer.crop);
  // a round picture may be enlarged just enough to reach the corners of the shape
  const cover = cornerZoom(layer, shapeFit(template).reach);
  const base = { ...layer, ...shapeLayer(layer.crop), photo: layer.source, fillSticker: true, shapeSize: layer.shapeSize, zoom: layer.zoom * cover, shiftX: layer.shiftX, shiftY: layer.shiftY };
  const art = photoInShape(template, base, time);
  if (layer.frame) art.getContext('2d').drawImage(frameImage(layer), 0, 0);
  ctx.drawImage(art, -side / 2, -side / 2, side, side);
}

const KINDS = {
  text: {
    size: (ctx, layer) => ({
      w: measureText(ctx, layer.text, layer.font, textSize(ctx, layer)),
      h: measureTextBlock(ctx, layer.text, layer.font, textSize(ctx, layer)).height,
    }),
    draw: (ctx, layer, time) => drawText(ctx, layer.text, { ...layer, size: textSize(ctx, layer) }, 0, 0, time),
  },
  /** A plain backdrop, e.g. for letters: circle or rounded square */
  tile: {
    size: () => ({ w: CANVAS_SIZE, h: CANVAS_SIZE }),
    draw: (ctx, layer, time) => {
      const half = CANVAS_SIZE / 2;
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      if (layer.shape === 'circle') ctx.arc(0, 0, half - 20, 0, Math.PI * 2);
      else ctx.roundRect(-half + 20, -half + 20, CANVAS_SIZE - 40, CANVAS_SIZE - 40, 90);
      ctx.fill();
      if (layer.shape === 'table') {
        const edge = half - 20;
        const width = CANVAS_SIZE - 40;
        ctx.fillStyle = 'rgba(255,255,255,.16)';
        ctx.fillRect(-edge, -edge + 5, width, 3);
        ctx.fillStyle = 'rgba(0,0,0,.42)';
        ctx.fillRect(-edge, -2, width, 5);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        const phase = ((time % 2) + 2) % 2 / 2;
        ctx.fillRect(-edge, -edge + phase * width, width, 3);
      }
    },
  },
  image: {
    size: (ctx, layer) => (layer.crop
      ? { w: layer.box, h: layer.box }
      : fit(layer.source, { x: 0, y: 0, w: layer.box, h: layer.box })),
    draw: (ctx, layer, time) => {
      const { w, h } = KINDS.image.size(ctx, layer);
      if (layer.crop) return drawCropped(ctx, layer, time, w);
      if (isAdjusted(layer)) return drawAdjusted(ctx, layer, time, w, h);
      return drawSource(ctx, layer.source, time, -w / 2, -h / 2, w, h);
    },
  },
  shape: {
    size: () => ({ w: CANVAS_SIZE, h: CANVAS_SIZE }),
    draw: (ctx, layer, time) => {
      ctx.translate(-CANVAS_SIZE / 2, -CANVAS_SIZE / 2);
      const template = findTemplate(layer.template);
      // with a photo, only the outline is painted over it
      if (layer.photo) ctx.drawImage(photoInShape(template, layer, time), 0, 0);
      const box = template.draw(ctx, layer.photo ? { ...layer, fill: 'rgba(0,0,0,0)' } : layer);
      if (layer.logo) {
        const { x, y, w, h } = fit(layer.logo, box);
        const zoom = layer.zoom / 100;
        const { dx, dy } = shiftOf(layer);
        drawSource(ctx, layer.logo, time, x + (w - w * zoom) / 2 + dx, y + (h - h * zoom) / 2 + dy, w * zoom, h * zoom);
      } else if (layer.text) {
        drawFittedText(ctx, layer.text, layer.font, layer.line, box);
      }
    },
  },
};

export function drawLayer(ctx, layer, time) {
  if (layer.kind === 'image' && !layer.source) return; // a picture that failed to load
  ctx.save();
  ctx.translate(layer.x, layer.y);
  ctx.rotate((layer.angle * Math.PI) / 180);
  ctx.scale(layer.size / 100, layer.size / 100);
  KINDS[layer.kind].draw(ctx, layer, time);
  ctx.restore();
}

/** Is the point inside the layer? Takes rotation into account. */
export function hitLayer(ctx, layer, x, y) {
  if (layer.kind === 'image' && !layer.source) return false;
  const angle = (-layer.angle * Math.PI) / 180;
  const dx = x - layer.x;
  const dy = y - layer.y;
  const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
  const localY = dx * Math.sin(angle) + dy * Math.cos(angle);
  const { w, h } = KINDS[layer.kind].size(ctx, layer);
  const scale = layer.size / 100;
  return Math.abs(localX) <= (w * scale) / 2 && Math.abs(localY) <= (h * scale) / 2;
}
