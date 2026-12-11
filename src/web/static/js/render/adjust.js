// Light and colour of a picture. Done pixel by pixel: canvas filters do not work in every WebView.

/** 0 leaves the picture as it is; the limits of each are in views/adjust-controls.js */
export const ADJUST_KEYS = ['light', 'exposure', 'contrast', 'saturation', 'warmth'];

export const isAdjusted = (settings) => ADJUST_KEYS.some((key) => settings[key]);

const WARM_SHIFT = 0.12;

/** New value of one channel for each of its 256 old ones */
function table({ light = 0, exposure = 0, contrast = 0 }, shift) {
  // light bends the middle tones: dark places open up without burning the bright ones
  const gamma = 2 ** (-light / 60);
  const gain = 2 ** (exposure / 100);
  const stretch = 1 + (contrast / 100) * 0.8;
  const values = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i += 1) {
    const lit = (i / 255) ** gamma * gain;
    values[i] = ((lit - 0.5) * stretch + 0.5 + shift) * 255;
  }
  return values;
}

/** Changes the canvas in place; transparency stays */
export function adjust(canvas, settings) {
  if (!isAdjusted(settings) || !canvas.width || !canvas.height) return canvas;
  const warm = ((settings.warmth || 0) / 100) * WARM_SHIFT;
  const red = table(settings, warm);
  const green = table(settings, 0);
  const blue = table(settings, -warm);
  const saturation = 1 + (settings.saturation || 0) / 100;

  const ctx = canvas.getContext('2d');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = red[data[i]];
    const g = green[data[i + 1]];
    const b = blue[data[i + 2]];
    const grey = 0.299 * r + 0.587 * g + 0.114 * b;
    // the array clamps to 0..255 itself
    data[i] = grey + (r - grey) * saturation;
    data[i + 1] = grey + (g - grey) * saturation;
    data[i + 2] = grey + (b - grey) * saturation;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
