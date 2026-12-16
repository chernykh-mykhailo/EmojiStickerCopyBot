// Objects that carry the text
import { box, paint, polygon, radial, stroke } from './paint.js';

export const OBJECTS = [
  {
    id: 'rounded-light',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(24, 24, 464, 464, 42));
      return box(76, 182, 360, 148);
    },
  },
  {
    id: 'rounded-strong',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(24, 24, 464, 464, 132));
      return box(88, 184, 336, 144);
    },
  },
  {
    id: 'flower',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, radial(10, 238, 190)));
      return box(112, 184, 288, 144);
    },
  },
  {
    id: 'heart',
    draw(ctx, c) {
      paint(ctx, c, () => {
        ctx.moveTo(256, 462);
        ctx.bezierCurveTo(20, 310, -4, 170, 64, 94);
        ctx.bezierCurveTo(124, 28, 224, 46, 256, 126);
        ctx.bezierCurveTo(288, 46, 388, 28, 448, 94);
        ctx.bezierCurveTo(516, 170, 492, 310, 256, 462);
      });
      return box(100, 170, 312, 120);
    },
  },
  {
    id: 'bubble',
    draw(ctx, c) {
      paint(ctx, c, () => {
        ctx.roundRect(34, 62, 444, 318, 90);
      });
      paint(ctx, c, () => polygon(ctx, [[130, 372], [110, 470], [226, 376]]));
      ctx.fillStyle = c.fill;
      ctx.fillRect(134, 356, 90, 18);
      return box(84, 156, 344, 132);
    },
  },
  {
    id: 'cloud',
    draw(ctx, c) {
      paint(ctx, c, () => {
        ctx.moveTo(128, 396);
        ctx.bezierCurveTo(8, 396, 0, 232, 112, 224);
        ctx.bezierCurveTo(100, 94, 292, 62, 332, 180);
        ctx.bezierCurveTo(420, 134, 512, 212, 460, 288);
        ctx.bezierCurveTo(524, 324, 482, 396, 408, 396);
        ctx.closePath();
      });
      return box(110, 228, 292, 124);
    },
  },
  {
    id: 'crown',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, [[60, 240], [40, 70], [160, 160], [256, 36], [352, 160], [472, 70], [452, 240]]));
      paint(ctx, c, () => ctx.roundRect(50, 240, 412, 212, 44));
      return box(90, 286, 332, 122);
    },
  },
  {
    id: 'trophy',
    draw(ctx, c) {
      stroke(ctx, c, () => {
        ctx.arc(104, 132, 64, Math.PI * 0.4, Math.PI * 1.5);
        ctx.moveTo(408, 68);
        ctx.arc(408, 132, 64, -Math.PI / 2, Math.PI * 0.6);
      }, 28);
      paint(ctx, c, () => polygon(ctx, [[220, 300], [292, 300], [312, 420], [200, 420]]));
      paint(ctx, c, () => ctx.roundRect(140, 412, 232, 68, 18));
      paint(ctx, c, () => {
        ctx.moveTo(100, 42);
        ctx.lineTo(412, 42);
        ctx.bezierCurveTo(412, 260, 340, 330, 256, 330);
        ctx.bezierCurveTo(172, 330, 100, 260, 100, 42);
      });
      return box(130, 104, 252, 112);
    },
  },
  {
    id: 'medal',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, [[110, 24], [210, 24], [286, 190], [200, 220]]));
      paint(ctx, c, () => polygon(ctx, [[402, 24], [302, 24], [226, 190], [312, 220]]));
      paint(ctx, c, () => ctx.arc(256, 322, 164, 0, 7));
      stroke(ctx, c, () => ctx.arc(256, 322, 132, 0, 7), 5);
      return box(148, 268, 216, 108);
    },
  },
  {
    id: 'gift',
    draw(ctx, c) {
      stroke(ctx, c, () => {
        ctx.ellipse(196, 108, 62, 38, 0.5, 0, 7);
        ctx.moveTo(378, 108);
        ctx.ellipse(316, 108, 62, 38, -0.5, 0, 7);
      }, 18);
      paint(ctx, c, () => ctx.roundRect(66, 220, 380, 250, 30));
      paint(ctx, c, () => ctx.roundRect(38, 146, 436, 90, 24));
      return box(104, 286, 304, 124);
    },
  },
  {
    id: 'cup',
    draw(ctx, c) {
      stroke(ctx, c, () => {
        ctx.moveTo(196, 30);
        ctx.quadraticCurveTo(166, 70, 196, 108);
        ctx.moveTo(286, 30);
        ctx.quadraticCurveTo(256, 70, 286, 108);
      }, 16);
      stroke(ctx, c, () => ctx.arc(408, 262, 62, -Math.PI / 2, Math.PI / 2), 32);
      paint(ctx, c, () => {
        ctx.moveTo(62, 148);
        ctx.lineTo(414, 148);
        ctx.bezierCurveTo(414, 520, 62, 520, 62, 148);
      });
      return box(102, 196, 272, 120);
    },
  },
  {
    id: 'flag',
    draw(ctx, c) {
      stroke(ctx, c, () => {
        ctx.moveTo(60, 40);
        ctx.lineTo(60, 480);
      }, 28);
      paint(ctx, c, () => {
        ctx.moveTo(60, 70);
        ctx.bezierCurveTo(190, 20, 300, 130, 480, 70);
        ctx.lineTo(480, 304);
        ctx.bezierCurveTo(300, 364, 190, 254, 60, 304);
        ctx.closePath();
      });
      return box(100, 130, 336, 118);
    },
  },
  {
    id: 'balloon',
    draw(ctx, c) {
      stroke(ctx, c, () => {
        ctx.moveTo(256, 396);
        ctx.bezierCurveTo(216, 430, 296, 450, 256, 492);
      }, 9);
      paint(ctx, c, () => polygon(ctx, [[256, 366], [228, 408], [284, 408]]));
      paint(ctx, c, () => ctx.ellipse(256, 200, 190, 182, 0, 0, 7));
      return box(104, 140, 304, 120);
    },
  },
  {
    id: 'bolt',
    draw(ctx, c) {
      paint(ctx, c, () => polygon(ctx, radial(4, 250, 150)));
      paint(ctx, c, () => polygon(ctx, [[280, 66], [196, 190], [250, 190], [226, 264], [322, 140], [264, 140]]), c.line);
      return box(160, 280, 192, 88);
    },
  },
  {
    id: 'folder',
    draw(ctx, c) {
      paint(ctx, c, () => ctx.roundRect(40, 76, 220, 120, 30));
      paint(ctx, c, () => ctx.roundRect(40, 128, 432, 308, 40));
      return box(86, 216, 340, 136);
    },
  },
];
