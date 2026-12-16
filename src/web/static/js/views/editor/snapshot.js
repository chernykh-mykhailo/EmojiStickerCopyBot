// Turning the editor scene into something IndexedDB can keep (pictures become PNG sprite sheets), and back
import { createCanvas, loadImage, toBlob } from '../../core/media.js';
import { ADJUST_KEYS } from '../../render/adjust.js';
import { createScene, imageLayer, shapeLayer } from '../../render/scene.js';

const SCENE_KEYS = [
  'motion', 'intensity', 'outline', 'outlineColor', 'outlineWidth', 'outlineStyle', 'outlineColor2',
  'shadow', 'shadowBlur', 'shadowOffset', 'shadowOpacity', 'glow', 'glowColor', 'glowSize', 'glowStyle', 'glowColor2', 'bg', 'bgColor', 'bgColor2', 'bgShape', 'bgSize', 'bgBlur', 'bgZoom', 'bgShade',
];
// Plain numbers, strings and flags of a layer: kept as they are
const LAYER_KEYS = [
  'kind', 'x', 'y', 'size', 'angle', 'box', 'crop', 'shapeSize', 'edgeSoftness', 'round', 'corners', 'cornerColor', 'zoom', 'shiftX', 'shiftY', 'frame', 'frameStyle', 'frameWidth', 'frameColor', 'frameColor2',
  'text', 'font', 'color', 'stroke', 'strokeWidth', 'template', 'fill', 'line',
  'keyOn', 'keyColor', 'keyTolerance', 'keyInner', 'smartOn', 'smartModel',
  ...ADJUST_KEYS,
];

/** A picture or animation as {sheet: PNG, frames, fps, w, h} */
export async function packSource(source) {
  const sheet = createCanvas(source.w, source.h * source.frames);
  sheet.getContext('2d').drawImage(source.img, 0, 0);
  return { sheet: await toBlob(sheet), frames: source.frames, fps: source.fps, w: source.w, h: source.h };
}

export async function unpackSource({ sheet, frames, fps, w, h }) {
  return { img: await loadImage(sheet), frames, fps, w, h };
}

const pick = (layer) => Object.fromEntries(LAYER_KEYS.filter((key) => key in layer).map((key) => [key, layer[key]]));

/** Changes whenever anything that can be set in the editor does */
export const settingsKey = (scene) => JSON.stringify([SCENE_KEYS.map((key) => scene[key]), scene.layers.map(pick)]);

async function packLayer(layer) {
  const packed = { ...pick(layer) };
  if (layer.kind === 'image') {
    packed.source = await packSource(layer.base || layer.source);
    // a finished AI cut-out is expensive, so it is kept too
    const cut = layer.smartOn && layer.cuts?.[layer.smartModel];
    if (cut) packed.cut = await packSource(cut);
  }
  if (layer.kind === 'shape') {
    if (layer.logo) packed.logo = await packSource(layer.logo);
    if (layer.photo) packed.photo = await packSource(layer.photo);
  }
  return packed;
}

export async function packScene(scene) {
  return {
    settings: Object.fromEntries(SCENE_KEYS.map((key) => [key, scene[key]])),
    layers: await Promise.all(scene.layers.map(packLayer)),
  };
}

async function unpackLayer(packed) {
  const { source, cut, logo, photo, kind, ...props } = packed;
  if (kind === 'image') {
    const layer = imageLayer(await unpackSource(source), props);
    layer.base = layer.source;
    if (cut) layer.cuts = { [props.smartModel]: await unpackSource(cut) };
    return layer;
  }
  if (kind === 'shape') {
    return shapeLayer(props.template, {
      ...props,
      logo: logo ? await unpackSource(logo) : null,
      photo: photo ? await unpackSource(photo) : null,
    });
  }
  return { ...props, kind };
}

export async function unpackScene({ settings, layers }) {
  return { ...createScene(await Promise.all(layers.map(unpackLayer))), ...settings };
}
