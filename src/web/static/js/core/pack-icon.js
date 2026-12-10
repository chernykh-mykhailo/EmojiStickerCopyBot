// What marks a pack as emoji or stickers. The sticker is drawn here:
// no emoji reads as "sticker", and some look like noise on Windows
import { h } from './dom.js';

const STICKER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M14 3H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h10a4 4 0 0 0 4-4v-7z"/>
  <path d="M14 3v3a4 4 0 0 0 4 4h3"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0"/></svg>`;

export function packIcon(type) {
  return type === 'custom_emoji' ? '😀' : h('i', { class: 'sticker-icon', innerHTML: STICKER });
}
