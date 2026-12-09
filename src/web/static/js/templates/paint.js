// Path helpers shared by the templates (512x512 space)
export const LINE = 14;

/** Fills and outlines the path built by `build` */
export function paint(ctx, { fill, line }, build, fillStyle = fill) {
  ctx.beginPath();
  build(ctx);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = LINE;
  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = line;
  ctx.fill();
  ctx.stroke();
}

export function stroke(ctx, { line }, build, width = LINE) {
  ctx.beginPath();
  build(ctx);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = line;
  ctx.stroke();
}

export function polygon(ctx, points) {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Points of a star or regular polygon around the centre */
export function radial(count, outer, inner = outer, cx = 256, cy = 256) {
  const steps = inner === outer ? count : count * 2;
  return Array.from({ length: steps }, (_, i) => {
    const radius = inner !== outer && i % 2 ? inner : outer;
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

export const box = (x, y, w, h) => ({ x, y, w, h });
