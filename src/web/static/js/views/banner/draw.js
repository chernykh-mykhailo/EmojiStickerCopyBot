// Drawing of one banner frame in full-size coordinates
import { createCanvas, drawSource } from '../../core/media.js';
import { drawWithMotion } from '../../render/motion.js';
import { drawText, measureText } from '../../render/text.js';
import { banner, bannerSize } from './state.js';

const LOOP_SECONDS = { slow: 6, normal: 4, fast: 2.5 };

export function loopSeconds() {
  if (banner.scroll !== 'none') return LOOP_SECONDS[banner.speed];
  const animated = banner.items.filter((item) => item.frames > 1);
  if (animated.length) return Math.max(...animated.map((item) => item.frames / item.fps));
  return banner.motion === 'none' ? 0 : 2;
}

function drawBackground(ctx, width, height) {
  const { kind, colors, image } = banner.background;
  if (kind === 'none') return;
  if (kind === 'image' && image) {
    const scale = Math.max(width / image.w, height / image.h);
    const w = image.w * scale;
    const h = image.h * scale;
    drawSource(ctx, image, 0, (width - w) / 2, (height - h) / 2, w, h);
    return;
  }
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function itemSprite(source, time, side) {
  const canvas = createCanvas(side, side);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.min(side / source.w, side / source.h) * 0.85;
  const w = source.w * scale;
  const h = source.h * scale;
  drawSource(ctx, source, time, (side - w) / 2, (side - h) / 2, w, h);
  return canvas;
}

function drawItems(ctx, width, height, time, phase) {
  const count = banner.items.length;
  if (!count) return;
  const side = Math.round((height * banner.itemSize) / 100);
  const cell = side * (1 + banner.gap / 100);
  const rows = Math.max(1, Math.round(height / cell));
  const rowHeight = height / rows;
  // One period holds every item once, so shifting by it loops seamlessly
  const period = cell * count;
  const direction = { left: -1, right: 1, none: 0 }[banner.scroll];
  const shift = direction * phase * period;

  for (let row = 0; row < rows; row += 1) {
    const offset = shift + (row % 2) * (cell / 2);
    const first = Math.floor(-offset / cell) - 1;
    for (let i = first; i * cell + offset < width + cell; i += 1) {
      const index = (((i + row * 2) % count) + count) % count;
      ctx.save();
      ctx.translate(i * cell + offset, row * rowHeight + (rowHeight - side) / 2);
      const sprite = itemSprite(banner.items[index], time, side);
      drawWithMotion(ctx, sprite, side, banner.motion, (phase + index / count) % 1, 0.6);
      ctx.restore();
    }
  }
}

function drawTitle(ctx, width, height) {
  if (!banner.title) return;
  const wanted = (height * banner.titleSize) / 100;
  const size = Math.min(wanted, (wanted * width * 0.9) / measureText(ctx, banner.title, banner.font, wanted));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = size * 0.35;
  const style = { font: banner.font, size, color: banner.titleColor, strokeWidth: 0 };
  drawText(ctx, banner.title, style, width / 2, height / 2);
  ctx.restore();
}

export function drawBanner(ctx, time) {
  const { width, height } = bannerSize();
  const length = loopSeconds();
  const phase = length ? (time % length) / length : 0;
  ctx.clearRect(0, 0, width, height);
  drawBackground(ctx, width, height);
  drawItems(ctx, width, height, time, phase);
  drawTitle(ctx, width, height);
}
