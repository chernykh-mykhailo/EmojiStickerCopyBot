// What a pack of letters looks like: the alphabet, its style and one sticker per letter
import { createScene, textLayer, tileLayer } from '../../render/scene.js';

export const ALPHABETS = {
  uk: [...'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ'],
  en: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
};

// Tile colors people know from Wordle and emoji keyboards
export const TILE_COLORS = ['#e63232', '#3a3a3c', '#b59f3b', '#538d4e', '#2f6bff', '#6d45f0'];

export const style = {
  alphabet: 'uk',
  font: 'Montserrat',
  gradient: false,
  color: '#ffffff',
  color2: '#ffd45c',
  outline: 0,
  outlineColor: '#111111',
  outlineColor2: '#ff5fa8',
  outlineGradient: false,
  pixel: 0, // cells across the sticker; 0 keeps smooth edges
  shadow: false,
  glow: false,
  glowColor: '#c6f24e',
  motion: 'none',
  tile: 'circle', // none | circle | square
  tileColor: '#e63232',
};

const LETTER_SIZE = 400; // percent of the base text size, fills most of the sticker
const OUTLINE_UNIT = 1.2; // one outline step in text units

export function letterScene(char) {
  const layers = [];
  if (style.tile !== 'none') layers.push(tileLayer(style.tile, style.tileColor));
  layers.push(textLayer(char, {
    font: style.font,
    color: style.gradient ? [style.color, style.color2] : style.color,
    stroke: style.outlineGradient ? [style.outlineColor, style.outlineColor2] : style.outlineColor,
    strokeWidth: style.outline * OUTLINE_UNIT,
    size: LETTER_SIZE,
  }));
  const { pixel, shadow, glow, glowColor, motion } = style;
  return { ...createScene(layers), pixel, shadow, glow, glowColor, motion };
}
