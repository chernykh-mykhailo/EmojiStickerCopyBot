// Looping movements. phase goes 0..1, power 0..1; every effect ends where it starts.
import { t } from '../core/telegram.js';

const TURN = Math.PI * 2;
const WAVE_STRIP = 2;

function transformed(ctx, image, size, { x = 0, y = 0, angle = 0, sx = 1, sy = 1 }) {
  ctx.save();
  ctx.translate(size / 2 + x * size, size / 2 + y * size);
  ctx.rotate(angle);
  ctx.scale(sx, sy);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function wave(ctx, image, size, phase, power) {
  const scale = image.height / size;
  for (let y = 0; y < size; y += WAVE_STRIP) {
    // Two smooth crests travel through the glyph. Narrow bands keep the
    // silhouette fluid instead of making it look like a stack of slices.
    const shift = Math.sin(TURN * (phase - (y / size) * 1.5)) * size * 0.055 * power;
    ctx.drawImage(image, 0, y * scale, image.width, WAVE_STRIP * scale, shift, y, size, WAVE_STRIP);
  }
}

const MOTIONS = {
  float: (p, k) => ({ y: Math.sin(TURN * p) * 0.07 * k, angle: Math.sin(TURN * p) * 0.06 * k }),
  pulse: (p, k) => {
    const s = 1 + Math.sin(TURN * p * 2) * 0.13 * k;
    return { sx: s, sy: s };
  },
  jump: (p, k) => {
    const height = Math.abs(Math.sin(TURN * p));
    const squash = (1 - height) * 0.12 * k;
    return { y: -height * 0.12 * k + squash / 2, sx: 1 + squash, sy: 1 - squash };
  },
  swing: (p, k) => ({ angle: Math.sin(TURN * p) * 0.45 * k }),
  spin: (p) => ({ angle: TURN * p }),
  flip: (p) => ({ sx: Math.cos(TURN * p) || 0.01 }),
  shake: (p, k) => ({ x: Math.sin(TURN * p * 8) * 0.04 * k }),
};

export const MOTION_OPTIONS = [
  ['none', t('Нема', 'None')],
  ['float', t('Паріння', 'Float')],
  ['wave', t('Хвиля', 'Wave')],
  ['pulse', t('Пульс', 'Pulse')],
  ['jump', t('Стрибок', 'Jump')],
  ['swing', t('Гойдалка', 'Swing')],
  ['spin', t('Оберт', 'Spin')],
  ['flip', t('Фліп', 'Flip')],
  ['shake', t('Тряска', 'Shake')],
];

export function drawWithMotion(ctx, image, size, motion, phase, power) {
  if (motion === 'wave') wave(ctx, image, size, phase, power);
  else transformed(ctx, image, size, MOTIONS[motion]?.(phase, power) || {});
}
