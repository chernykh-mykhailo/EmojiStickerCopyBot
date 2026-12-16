// Convert a text scene into compact vector paths inside Telegram's Lottie format.
import { createCanvas } from '../core/media.js';
import { drawLayer } from './layers.js';
import { CANVAS_SIZE } from './scene.js';

const SIDE = CANVAS_SIZE;
const FRAMES = 180;

const key = (x, y) => `${x},${y}`;

/** Trace the opaque pixel edges, then collapse straight runs into vector segments. */
function contours(image) {
  const { data, width, height } = image;
  const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height
    && data[(y * width + x) * 4 + 3] >= 128;
  const edges = [];
  const starts = new Map();
  const add = (x1, y1, x2, y2) => {
    const edge = { x1, y1, x2, y2, used: false };
    const index = edges.push(edge) - 1;
    const id = key(x1, y1);
    if (!starts.has(id)) starts.set(id, []);
    starts.get(id).push(index);
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!solid(x, y)) continue;
      if (!solid(x, y - 1)) add(x, y, x + 1, y);
      if (!solid(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!solid(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!solid(x - 1, y)) add(x, y + 1, x, y);
    }
  }

  const paths = [];
  const directions = (edge) => Math.abs(edge.x2 - edge.x1) > 0 ? (edge.x2 > edge.x1 ? 0 : 2) : (edge.y2 > edge.y1 ? 1 : 3);
  for (const edge of edges) {
    if (edge.used) continue;
    const points = [[edge.x1, edge.y1]];
    let current = edge;
    const origin = key(edge.x1, edge.y1);
    let guard = 0;
    while (current && !current.used && guard <= edges.length) {
      current.used = true;
      points.push([current.x2, current.y2]);
      const end = key(current.x2, current.y2);
      if (end === origin) break;
      const direction = directions(current);
      const candidates = (starts.get(end) || []).map((index) => edges[index]).filter((candidate) => !candidate.used);
      const priority = [1, 0, 3, 2]; // keep diagonal neighbors as separate loops
      current = candidates.sort((a, b) => {
        const turnA = (directions(a) - direction + 4) % 4;
        const turnB = (directions(b) - direction + 4) % 4;
        return priority.indexOf(turnA) - priority.indexOf(turnB);
      })[0];
      guard += 1;
    }
    if (points.length < 4 || key(...points.at(-1)) !== origin) continue;
    points.pop();
    const simple = points.filter((point, index) => {
      const before = points[(index + points.length - 1) % points.length];
      const after = points[(index + 1) % points.length];
      return (point[0] - before[0]) * (after[1] - point[1])
        !== (point[1] - before[1]) * (after[0] - point[0]);
    });
    if (simple.length >= 3) paths.push(simple);
  }
  return paths;
}

const parseHex = (value) => {
  if (Array.isArray(value)) value = value[0];
  const hex = /^#[\da-f]{6}$/i.test(value || '') ? value.slice(1) : 'ffffff';
  return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
};

function fillShape(colors, name) {
  const stops = Array.isArray(colors) && colors.length ? colors : ['#ffffff'];
  if (stops.length < 2) {
    return { ty: 'fl', c: { a: 0, k: [...parseHex(stops[0]), 1] }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: name, mn: 'ADBE Vector Graphic - Fill', hd: false, ix: 1 };
  }
  const colorData = [];
  const alphaData = [];
  stops.forEach((color, index) => {
    const position = index / (stops.length - 1);
    colorData.push(position, ...parseHex(color));
    alphaData.push(position, 1);
  });
  return {
    ty: 'gf', o: { a: 0, k: 100 }, r: 1,
    g: { p: stops.length, k: { a: 0, k: [...colorData, ...alphaData] } },
    s: { a: 0, k: [0, SIDE / 2] }, e: { a: 0, k: [SIDE, SIDE / 2] },
    t: 1, bm: 0, nm: name, mn: 'ADBE Vector Graphic - G-Fill', hd: false, ix: 1,
  };
}

function pathShape(points, index) {
  const zeros = points.map(() => [0, 0]);
  return {
    ty: 'sh', ks: { a: 0, k: { i: zeros, o: zeros, v: points, c: true } },
    nm: `Contour ${index}`, mn: 'ADBE Vector Shape - Group', hd: false, ix: index + 1,
  };
}

function group(paths, colors, layer, name) {
  const items = paths.map(pathShape);
  items.push(fillShape(colors, `${name} fill`));
  if (layer?.themeSafeStroke && layer.strokeWidth > 0) {
    items.push({
      ty: 'st', c: { a: 0, k: [...parseHex('#171923'), 1] }, o: { a: 0, k: 100 },
      w: { a: 0, k: layer.strokeWidth * (layer.size / 100) * 2.2 }, lc: 2, lj: 2, ml: 4, bm: 0,
      nm: `${name} dark contrast outline`, mn: 'ADBE Vector Graphic - Stroke', hd: false,
    });
    items.push({
      ty: 'st', c: { a: 0, k: [...parseHex('#ffffff'), 1] }, o: { a: 0, k: 100 },
      w: { a: 0, k: layer.strokeWidth * (layer.size / 100) * 1.25 }, lc: 2, lj: 2, ml: 4, bm: 0,
      nm: `${name} light contrast outline`, mn: 'ADBE Vector Graphic - Stroke', hd: false,
    });
  } else if (layer?.stroke && layer.strokeWidth > 0) {
    items.push({
      ty: 'st', c: { a: 0, k: [...parseHex(layer.stroke), 1] }, o: { a: 0, k: 100 },
      w: { a: 0, k: layer.strokeWidth * (layer.size / 100) }, lc: 2, lj: 2, ml: 4, bm: 0,
      nm: `${name} outline`, mn: 'ADBE Vector Graphic - Stroke', hd: false,
    });
  }
  items.push({ ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 }, nm: 'Transform' });
  items.forEach((item, index) => { item.ix = index + 1; });
  return { ty: 'gr', it: items, nm: name, np: items.length, cix: 2, bm: 0, ix: 1, mn: 'ADBE Vector Group', hd: false };
}

function animated(valueList) {
  const keyframes = valueList.map(([t, value], index) => {
    const next = valueList[index + 1];
    return {
      t, s: value, ...(next ? { e: next[1], o: { x: [0.33], y: [0] }, i: { x: [0.67], y: [1] } } : {}),
      h: 0,
    };
  });
  return { a: 1, k: keyframes };
}

function motionTransform(scene) {
  const strength = Math.max(0, Math.min(1, (scene.intensity ?? 50) / 100));
  // The regular renderer adds a 40 px safety inset to moving scenes. Bake
  // that same inset into TGS so vector exports keep the same apparent size.
  const baseScale = scene.motion === 'none' ? 100 : ((SIDE - 80) / SIDE) * 100;
  const start = [0, [baseScale, baseScale, 100]];
  const end = [90, [baseScale, baseScale, 100]];
  const scaleFrames = [start, [45, [baseScale, baseScale, 100]], end, [135, [baseScale, baseScale, 100]], [180, [baseScale, baseScale, 100]]];
  // Vector paths use canvas coordinates (0..512), so keep their layer position
  // at the canvas center to cancel out the centered anchor below.
  const center = SIDE / 2;
  const positionFrames = [[0, [center, center, 0]], [45, [center, center, 0]], [90, [center, center, 0]], [135, [center, center, 0]], [180, [center, center, 0]]];
  const rotationFrames = [[0, [0]], [45, [0]], [90, [0]], [135, [0]], [180, [0]]];
  if (scene.motion === 'pulse') {
    scaleFrames[1][1] = scaleFrames[3][1] = [baseScale * (1 + 0.13 * strength), baseScale * (1 + 0.13 * strength), 100];
  } else if (scene.motion === 'float' || scene.motion === 'wave') {
    positionFrames[1][1][1] = center + SIDE * 0.07 * strength;
    positionFrames[3][1][1] = center - SIDE * 0.07 * strength;
    rotationFrames[1][1][0] = (0.06 * 180 / Math.PI) * strength;
    rotationFrames[3][1][0] = -(0.06 * 180 / Math.PI) * strength;
  } else if (scene.motion === 'jump') {
    positionFrames[1][1][1] = center - 44 * strength;
    positionFrames[3][1][1] = center - 44 * strength;
    scaleFrames[1][1] = [baseScale * (1 + 0.06 * strength), baseScale * (1 - 0.08 * strength), 100];
    scaleFrames[3][1] = [baseScale * (1 - 0.05 * strength), baseScale * (1 + 0.05 * strength), 100];
  } else if (scene.motion === 'swing') {
    rotationFrames[1][1][0] = -10 * strength;
    rotationFrames[3][1][0] = 10 * strength;
  } else if (scene.motion === 'shake') {
    positionFrames[1][1][0] = center - 12 * strength;
    positionFrames[2][1][0] = center + 12 * strength;
    positionFrames[3][1][0] = center - 12 * strength;
  } else if (scene.motion === 'spin') {
    rotationFrames[4][1][0] = 360;
  } else if (scene.motion === 'flip') {
    scaleFrames[2][1][0] = -100;
  }
  return {
    o: { a: 0, k: 100 },
    r: animated(rotationFrames),
    p: animated(positionFrames),
    a: { a: 0, k: [SIDE / 2, SIDE / 2, 0] },
    s: animated(scaleFrames),
  };
}

function shapeLayer(shapes, name, scene, animate = false, index = 1) {
  return {
    ddd: 0, ind: index, ty: 4, nm: name, sr: 1,
    ks: animate ? motionTransform(scene) : {
      o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [0, 0, 0] },
      a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0, ip: 0, op: FRAMES, st: 0, bm: 0, hasMask: false, masksProperties: [],
    shapes, up: 1, lnm: name, mn: 'ADBE Vector Layer', hd: false,
  };
}

function backgroundLayer(layer, scene) {
  if (!layer) return null;
  const size = SIDE * ((layer.size || 100) / 100) - 40 * ((layer.size || 100) / 100);
  const half = size / 2;
  let points;
  if (layer.shape === 'circle') {
    const k = 0.5522848;
    points = [
      [[SIDE / 2, SIDE / 2 - half], [half * k, 0], [half * k, 0]],
      [[SIDE / 2 + half, SIDE / 2], [0, -half * k], [0, half * k]],
      [[SIDE / 2, SIDE / 2 + half], [half * k, 0], [-half * k, 0]],
      [[SIDE / 2 - half, SIDE / 2], [0, half * k], [0, -half * k]],
    ];
  } else {
    points = [[SIDE / 2 - half, SIDE / 2 - half], [SIDE / 2 + half, SIDE / 2 - half], [SIDE / 2 + half, SIDE / 2 + half], [SIDE / 2 - half, SIDE / 2 + half]]
      .map((point) => [point, [0, 0], [0, 0]]);
  }
  const vertices = points.map(([point]) => point);
  const tangentsIn = points.map(([, incoming]) => incoming);
  const tangentsOut = points.map(([, , outgoing]) => outgoing);
  const path = { ty: 'sh', ks: { a: 0, k: { i: tangentsIn, o: tangentsOut, v: vertices, c: true } }, nm: 'Background', mn: 'ADBE Vector Shape - Group', hd: false };
  const fill = { ty: 'fl', c: { a: 0, k: [...parseHex(layer.color), 1] }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Background fill', mn: 'ADBE Vector Graphic - Fill', hd: false };
  const transform = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 }, nm: 'Transform' };
  [path, fill, transform].forEach((item, index) => { item.ix = index + 1; });
  return shapeLayer([{ ty: 'gr', it: [path, fill, transform], nm: 'Background', np: 3, cix: 2, bm: 0, ix: 1, mn: 'ADBE Vector Group', hd: false }], 'Background', scene, true, 1);
}

export function createTgsAnimation(scene) {
  const canvas = createCanvas(SIDE, SIDE);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const textLayers = scene.layers.filter((layer) => layer.kind === 'text');
  const outlines = [];
  const colors = [];
  const strokeLayer = textLayers[0];
  for (const layer of textLayers) {
    const maskLayer = { ...layer, color: '#ffffff', gradientAnimation: 'none', stroke: '#ffffff', strokeWidth: 0 };
    drawLayer(ctx, maskLayer, 0.55);
    outlines.push(...contours(ctx.getImageData(0, 0, SIDE, SIDE)));
    colors.push(layer.color);
    ctx.clearRect(0, 0, SIDE, SIDE);
  }
  if (!outlines.length) throw new Error('No vector text to export');
  const layers = [];
  const back = backgroundLayer(scene.layers.find((layer) => layer.kind === 'tile'), scene);
  if (back) layers.push(back);
  layers.push(shapeLayer([group(outlines, colors[0], strokeLayer, 'Text')], 'Vector text', scene, true, 2));
  return {
    v: '5.7.4', fr: 60, ip: 0, op: FRAMES, w: SIDE, h: SIDE,
    nm: 'Word sticker', ddd: 0, assets: [], layers, markers: [],
  };
}
