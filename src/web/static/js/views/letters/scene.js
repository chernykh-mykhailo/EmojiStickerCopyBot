// What a pack of letters looks like: the alphabet, its style and one sticker per letter
import { CANVAS_SIZE, createScene, textLayer, tileLayer } from '../../render/scene.js';

export const ALPHABETS = {
  uk: [...'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ'],
  en: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
};

// Tile colors people know from Wordle and emoji keyboards
export const TILE_COLORS = ['#e63232', '#3a3a3c', '#b59f3b', '#538d4e', '#2f6bff', '#6d45f0'];

export const STYLE_PRESETS = {
  rainbow: {
    gradient: true,
    gradientColors: ['#ff3b30', '#ffcc00', '#34c759', '#32ade6', '#5856d6', '#ff2d55'],
    gradientAnimation: 'rainbow',
    motion: 'float',
    glow: true,
    glowColor: '#8b5cf6',
    glowStyle: 'rainbow',
  },
  pink_shimmer: {
    gradient: true,
    gradientColors: ['#ff3d9a', '#ff9bd5', '#fff0f8', '#ff4fa3'],
    gradientAnimation: 'shimmer',
    motion: 'none',
    glow: true,
    glowColor: '#ff5fa8',
  },
  holographic: {
    gradient: true,
    gradientColors: ['#ff9ff3', '#74b9ff', '#81ecec', '#ffeaa7', '#a29bfe'],
    gradientAnimation: 'shimmer',
    motion: 'float',
    glow: true,
    glowColor: '#74b9ff',
    glowStyle: 'gradient',
    glowColor2: '#ff9ff3',
  },
  fire: {
    gradient: true,
    gradientColors: ['#fff200', '#ff9500', '#ff3b30', '#8e1b00'],
    gradientAnimation: 'shimmer',
    motion: 'jump',
    glow: true,
    glowColor: '#ff6b00',
  },
  glitter: {
    gradient: true,
    gradientColors: ['#ffffff', '#f7d9ff', '#ffd166', '#ffffff'],
    gradientAnimation: 'shimmer',
    motion: 'pulse',
    glow: true,
    glowColor: '#ffffff',
    glowSize: 28,
  },
  neon: {
    gradient: true,
    gradientColors: ['#00f5ff', '#7c3aed', '#ff00a8'],
    gradientAnimation: 'rainbow',
    motion: 'pulse',
    glow: true,
    glowColor: '#00f5ff',
    glowStyle: 'gradient',
    glowColor2: '#ff00a8',
  },
  wave: {
    gradient: true,
    gradientColors: ['#22d3ee', '#2563eb', '#8b5cf6'],
    gradientAnimation: 'shimmer',
    motion: 'wave',
    glow: true,
    glowColor: '#22d3ee',
  },
  bounce: {
    gradient: true,
    gradientColors: ['#ff6b6b', '#feca57', '#48dbfb'],
    gradientAnimation: 'shimmer',
    motion: 'jump',
    glow: false,
  },
  glowing: {
    gradient: true,
    gradientColors: ['#00e5ff', '#ffffff', '#ff42d0', '#00e5ff'],
    gradientAnimation: 'shimmer',
    motion: 'pulse',
    glow: true,
    glowColor: '#00e5ff',
    glowStyle: 'gradient',
    glowColor2: '#ff42d0',
  },
  retro: {
    gradient: true,
    gradientColors: ['#ff3b30', '#ffd166', '#ff4fa3', '#5b5cf0'],
    gradientAnimation: 'shimmer',
    motion: 'none',
    glow: true,
    glowColor: '#ff4fa3',
    outline: 3,
    outlineColor: '#1b1630',
  },
  table_sweep: {
    gradient: false,
    gradientAnimation: 'table_sweep',
    font: 'Teko',
    color: '#f1f3e8',
    color2: '#f1f3e8',
    outline: 2,
    outlineColor: '#0b1118',
    outlineGradient: false,
    glow: false,
    shadow: true,
    tile: 'table',
    tileColor: '#27303a',
    motion: 'none',
  },
  split_flap: {
    gradient: false,
    gradientAnimation: 'table',
    font: 'Teko',
    color: '#f1f3e8',
    color2: '#f1f3e8',
    outline: 2,
    outlineColor: '#0b1118',
    outlineGradient: false,
    glow: false,
    shadow: true,
    tile: 'table',
    tileColor: '#27303a',
    motion: 'none',
  },
};

export const STYLE_PRESET_OPTIONS = [
  ['rainbow', '🌈 Rainbow'],
  ['pink_shimmer', '💗 Pink shimmer'],
  ['holographic', '💎 Holographic'],
  ['fire', '🔥 Fire'],
  ['glitter', '✨ Glitter'],
  ['neon', '💜 Neon'],
  ['wave', '🌊 Wave'],
  ['bounce', '🫧 Bounce'],
  ['glowing', '💡 Glowing font'],
  ['retro', '📼 Retro font'],
  ['table_sweep', '🚉 Table: light sweep'],
  ['split_flap', '🚉 Table: split-flap'],
];

const DEFAULT_STYLE = {
  preset: null,
  alphabet: 'uk',
  font: 'Montserrat',
  gradient: false,
  gradientColors: ['#ffffff', '#ffd45c'],
  gradientAnimation: 'none',
  color: '#ffffff',
  color2: '#ffd45c',
  outline: 0,
  outlineColor: '#111111',
  outlineColor2: '#ff5fa8',
  outlineGradient: false,
  pixel: 0, // cells across the sticker; 0 keeps smooth edges
  shadow: false,
  shadowOpacity: 60,
  shadowBlur: 18,
  glow: false,
  glowColor: '#c6f24e',
  glowSize: 36,
  glowOpacity: 100,
  motionIntensity: 100,
  motion: 'none',
  tile: 'none', // none | circle | square | table
  tileColor: '#e63232',
  tileSize: 100,
  themeSafe: false,
};

export const style = { ...DEFAULT_STYLE, gradientColors: [...DEFAULT_STYLE.gradientColors] };

/** A ready style is a complete starting point, so stale colors/effects never leak across presets. */
export function applyStylePreset(name) {
  const alphabet = style.alphabet;
  Object.keys(style).forEach((key) => {
    if (!(key in DEFAULT_STYLE)) delete style[key];
  });
  Object.assign(style, DEFAULT_STYLE, STYLE_PRESETS[name], {
    alphabet,
    preset: name,
    gradientColors: [...(STYLE_PRESETS[name].gradientColors || DEFAULT_STYLE.gradientColors)],
  });
  style.color = style.gradientColors[0] || style.color;
  style.color2 = style.gradientColors[1] || style.color2;
}

const LETTER_SIZE = 400; // percent of the base text size, fills most of the sticker
const OUTLINE_UNIT = 1.2; // one outline step in text units

export function letterScene(char) {
  const layers = [];
  if (style.tile !== 'none') layers.push(tileLayer(style.tile, style.tileColor, style.tileSize));
  layers.push(textLayer(char, {
    font: style.font,
    // Keep the layer scale large without multiplying the font size twice.
    fontSize: 100,
    fit: true,
    color: style.gradient ? (style.gradientColors || [style.color, style.color2]) : style.color,
    gradientAnimation: style.gradientAnimation,
    stroke: style.outlineGradient ? [style.outlineColor, style.outlineColor2] : style.outlineColor,
    strokeWidth: (style.outline || (style.themeSafe ? 4 : 0)) * OUTLINE_UNIT,
    themeSafeStroke: style.themeSafe,
    size: LETTER_SIZE,
  }));
  const { pixel, shadow, shadowOpacity, shadowBlur, glow, glowColor, glowSize, glowOpacity, motionIntensity, motion } = style;
  return { ...createScene(layers), pixel, shadow, shadowOpacity, shadowBlur, glow, glowColor, glowSize, glowOpacity, intensity: motionIntensity, motion };
}

export function wordScene(word, scale = 1, position = {}) {
  const layers = [];
  if (style.tile !== 'none') layers.push(tileLayer(style.tile, style.tileColor, style.tileSize));
  layers.push(textLayer(word, {
    x: CANVAS_SIZE / 2 + (position.x || 0),
    y: CANVAS_SIZE / 2 + (position.y || 0),
    font: style.font,
    fit: true,
    // Fit using a large source size, then apply the per-word layer scale.
    fontSize: 400,
    size: 100 * scale,
    tableBoard: style.gradientAnimation === 'table',
    color: style.gradient ? (style.gradientColors || [style.color, style.color2]) : style.color,
    gradientAnimation: style.gradientAnimation,
    stroke: style.outlineGradient ? [style.outlineColor, style.outlineColor2] : style.outlineColor,
    strokeWidth: (style.outline || (style.themeSafe ? 4 : 0)) * OUTLINE_UNIT,
    themeSafeStroke: style.themeSafe,
  }));
  const { pixel, shadow, shadowOpacity, shadowBlur, glow, glowColor, glowSize, glowOpacity, motionIntensity, motion } = style;
  return { ...createScene(layers), pixel, shadow, shadowOpacity, shadowBlur, glow, glowColor, glowSize, glowOpacity, intensity: motionIntensity, motion };
}

/** Render the vector-friendly subset used by TGS so the live preview matches its export. */
export function tgsPreviewScene(scene) {
  return {
    ...scene,
    glow: false,
    shadow: false,
    pixel: 0,
    motion: scene.motion === 'wave' ? 'float' : scene.motion,
    layers: scene.layers.map((layer) => ({
      ...layer,
      shape: layer.kind === 'tile' && layer.shape === 'table' ? 'square' : layer.shape,
      gradientAnimation: layer.kind === 'text' ? 'none' : layer.gradientAnimation,
      stroke: Array.isArray(layer.stroke) ? layer.stroke[0] : layer.stroke,
    })),
  };
}
