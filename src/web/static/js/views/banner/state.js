// Banner settings; survive tab switches
export const SIZES = [
  ['channel', 1920, 530],
  ['wide', 1920, 600],
  ['post', 1280, 720],
  ['square', 1080, 1080],
];

export const GRADIENTS = [
  ['#141b34', '#3b5488'], ['#240b3d', '#7a3fb0'], ['#0d2a2c', '#2f7d74'],
  ['#3a0d14', '#b0454d'], ['#101010', '#3d3d3d'], ['#12301f', '#58b07a'],
];

export const banner = {
  size: 'channel',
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
  /** id of the saved banner being edited, so sending it again updates that entry */
  historyId: null,
};

export function bannerSize() {
  const [, width, height] = SIZES.find(([id]) => id === banner.size);
  return { width, height };
}
