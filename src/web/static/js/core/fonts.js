export const FONTS = [
  'Montserrat', 'Dela Gothic One', 'Russo One', 'Rubik Mono One',
  'Unbounded', 'Lobster', 'Caveat', 'Press Start 2P',
];

/** Web fonts are loaded lazily; canvas needs them before drawing */
export const loadFont = (font, text) =>
  document.fonts.load(`900 40px "${font}"`, text || 'Аa').catch(() => {});
