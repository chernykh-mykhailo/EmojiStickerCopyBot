export const FONTS = [
  'Montserrat', 'Dela Gothic One', 'Oswald', 'Rubik Mono One',
  'Unbounded', 'Lobster', 'Caveat', 'Press Start 2P',
  'Rye', 'Alfa Slab One', 'Black Ops One', 'Bowlby One SC',
  'Bungee', 'Russo One', 'Audiowide', 'Teko', 'Bebas Neue',
];

/** Web fonts are loaded lazily; canvas needs them before drawing */
export const loadFont = (font, text) =>
  document.fonts.load(`900 40px "${font}"`, text || 'Аa').catch(() => {});
