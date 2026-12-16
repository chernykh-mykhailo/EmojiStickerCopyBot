// A scene describes one sticker. Coordinates live in a CANVAS_SIZE square.
export const CANVAS_SIZE = 512;
const MOTION_SECONDS = 2;

export const createScene = (layers = []) => ({
  layers,
  motion: 'none',
  intensity: 50,
  outline: false,
  outlineColor: '#ffffff',
  outlineWidth: 14,
  outlineStyle: 'solid',
  outlineColor2: '#6d45f0',
  shadow: false,
  shadowBlur: 18,
  shadowOffset: 14,
  shadowOpacity: 60,
  glow: false,
  glowColor: '#c6f24e',
  glowSize: 36,
  glowOpacity: 100,
  glowStyle: 'solid',
  glowColor2: '#38bdf8',
  bg: 'none', // 'picture' | 'color' | 'gradient'
  bgColor: '#6d45f0',
  bgColor2: '#e6dcff',
  bgShape: 'rounded',
  bgSize: 100,
  bgBlur: 75, // these three are for the 'picture' background
  bgZoom: 150,
  bgShade: 18,
});

const placed = (props) => ({ x: CANVAS_SIZE / 2, y: CANVAS_SIZE / 2, size: 100, angle: 0, ...props });

export const textLayer = (text, props = {}) => placed({
  kind: 'text', text, font: 'Montserrat', color: '#ffffff', stroke: '#111111', strokeWidth: 8, ...props,
});

/** box: the square the picture is fitted into at 100% size */
export const tileLayer = (shape, color, size = 100) => placed({ kind: 'tile', shape, color, size });

export const imageLayer = (source, props = {}) => placed({
  kind: 'image', source, box: 440, crop: null, cornerColor: '#6d45f0', shapeSize: 100, edgeSoftness: 0, zoom: 100, shiftX: 0, shiftY: 0, frame: false, frameStyle: 'solid', frameWidth: 18, frameColor: '#ffffff', frameColor2: '#6d45f0', ...props,
});

export const shapeLayer = (template, props = {}) => placed({
  kind: 'shape', template, fill: '#2e4058', line: '#cfe8ff', text: '', font: 'Montserrat', logo: null, photo: null, zoom: 100, shiftX: 0, shiftY: 0, ...props,
});

const sourceOf = (layer) => (layer.kind === 'image' ? layer.source : layer.photo || layer.logo);

/** Loop length in seconds; 0 means a still picture */
export function duration(scene) {
  const animated = scene.layers
    .map(sourceOf)
    .filter((source) => source && source.frames > 1)
    .map((source) => source.frames / source.fps);
  if (animated.length) return Math.max(...animated);
  const animatedGradient = scene.layers.some(
    (layer) => layer.gradientAnimation && layer.gradientAnimation !== 'none',
  );
  return scene.motion === 'none' && !animatedGradient ? 0 : MOTION_SECONDS;
}
