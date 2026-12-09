// Simple badges. Each template draws itself and returns the box for text or logo.
import { box, paint, polygon, radial, stroke } from './paint.js';

export const BADGES = [
  {
    id: 'circle',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.arc(256, 256, 226, 0, 7));
      stroke(ctx, c, () => ctx.arc(256, 256, 194, 0, 7), 5);
      return box(106, 186, 300, 140);
    },
  },
  {
    id: 'keycap',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(36, 36, 440, 440, 90));
      paint(ctx, c, () => ctx.roundRect(88, 62, 336, 340, 56));
      return box(112, 160, 288, 140);
    },
  },
  {
    id: 'shield',
    draw(ctx, c) {
      paint(ctx, c, () => {
        ctx.moveTo(256, 32);
        ctx.quadraticCurveTo(360, 80, 456, 80);
        ctx.quadraticCurveTo(470, 370, 256, 482);
        ctx.quadraticCurveTo(42, 370, 56, 80);
        ctx.quadraticCurveTo(152, 80, 256, 32);
      });
      return box(102, 170, 308, 140);
    },
  },
  {
    id: 'hexagon',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, radial(6, 236)));
      stroke(ctx, c, () => polygon(ctx, radial(6, 200)), 5);
      return box(106, 190, 300, 132);
    },
  },
  {
    id: 'burst',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, radial(16, 240, 198)));
      return box(110, 192, 292, 128);
    },
  },
  {
    id: 'star',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, radial(5, 250, 132, 256, 272)));
      return box(176, 238, 160, 84);
    },
  },
  {
    id: 'diamond',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, [[128, 70], [384, 70], [478, 200], [256, 458], [34, 200]]));
      stroke(ctx, c, () => {
        ctx.moveTo(34, 200);
        ctx.lineTo(478, 200);
      }, 7);
      return box(142, 214, 228, 104);
    },
  },
  {
    id: 'pill',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(20, 150, 472, 212, 106));
      return box(76, 196, 360, 120);
    },
  },
  {
    id: 'ticket',
    draw(ctx, c) {
      paint(ctx, c, () => {
        ctx.moveTo(30, 118);
        ctx.lineTo(482, 118);
        ctx.lineTo(482, 212);
        ctx.arc(482, 256, 44, -Math.PI / 2, Math.PI / 2, true);
        ctx.lineTo(482, 394);
        ctx.lineTo(30, 394);
        ctx.lineTo(30, 300);
        ctx.arc(30, 256, 44, Math.PI / 2, -Math.PI / 2, true);
        ctx.closePath();
      });
      return box(100, 188, 312, 136);
    },
  },
  {
    id: 'ribbon',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, [[10, 196], [130, 196], [130, 372], [10, 372], [54, 284]]));
      paint(ctx, c, () => polygon(ctx, [[502, 196], [382, 196], [382, 372], [502, 372], [458, 284]]));
      paint(ctx, c, () => ctx.roundRect(72, 140, 368, 188, 18));
      return box(104, 176, 304, 116);
    },
  },
  {
    id: 'tag',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, [[28, 256], [144, 118], [478, 118], [478, 394], [144, 394]]));
      paint(ctx, c, () => ctx.arc(128, 256, 28, 0, 7), c.line);
      return box(184, 188, 266, 136);
    },
  },
  {
    id: 'neon',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(44, 116, 424, 280, 60));
      ctx.save();
      ctx.shadowColor = c.line;
      ctx.shadowBlur = 40;
      stroke(ctx, c, () => ctx.roundRect(72, 144, 368, 224, 40), 8);
      ctx.restore();
      return box(106, 196, 300, 120);
    },
  },
];
