// Banner settings; survive tab switches
export const SIZES = [
  ['channel', 1920, 530],
  ['wide', 1920, 600],
  ['post', 1280, 720],
  ['square', 1080, 1080],
];

// What the server accepts for a size typed by hand
export const LIMITS = { width: [200, 1920], height: [200, 1080] };

/** A whole even number within the limits: video encoders refuse odd sides */
export function clampSide(value, side, fallback) {
  const [min, max] = LIMITS[side];
  const number = Math.round(Number(value) / 2) * 2;
  return number ? Math.min(max, Math.max(min, number)) : fallback;
}

export const GRADIENTS = [
  ['#141b34', '#3b5488'], ['#240b3d', '#7a3fb0'], ['#0d2a2c', '#2f7d74'],
  ['#3a0d14', '#b0454d'], ['#101010', '#3d3d3d'], ['#12301f', '#58b07a'],
];

export const banner = {
  size: 'channel',
  customWidth: 1280,
  customHeight: 640,
  /** sources ({img, frames, fps, w, h}) that fill the banner */
  items: [],
  itemSize: 40,
  gap: 30,
  scroll: 'left',
  speed: 'normal',
  motion: 'float',
  background: { kind: 'gradient', colors: GRADIENTS[0], image: null },
  title: '',
  font: 'Montserrat',
  titleColor: '#ffffff',
  titleSize: 30,
  format: 'mp4',
  gifQuality: 'compact',
  /** id of the saved banner being edited, so sending it again updates that entry */
  historyId: null,
};

export function bannerSize() {
  if (banner.size === 'custom') return { width: banner.customWidth, height: banner.customHeight };
  const [, width, height] = SIZES.find(([id]) => id === banner.size);
  return { width, height };
}
