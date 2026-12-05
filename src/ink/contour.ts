import { getStroke } from 'perfect-freehand';
import type { Rect } from '../canvas/grid';
import type { InkContourOptions, StrokeData, WorldStrokePoint } from './types';

export type OutlinePoint = [number, number];

const average = (a: number, b: number) => (a + b) / 2;

/**
 * Buang titik di ruang layar yang berjarak kurang dari `minStepPx` dari titik terakhir yang disimpan.
 * Titik pertama selalu dipertahankan.
 */
export function decimateMinStep<T extends { x: number; y: number }>(points: readonly T[], minStepPx: number): T[] {
  if (points.length === 0) return [];
  const minDistSq = minStepPx > 0 ? minStepPx * minStepPx : 0;
  const out: T[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i];
    const dx = p.x - last.x;
    const dy = p.y - last.y;
    if (dx * dx + dy * dy >= minDistSq) {
      out.push(p);
      last = p;
    }
  }
  return out;
}

/** Cek jarak minimum untuk penambahan satu titik baru pada daftar titik layar yang ada. */
export function isFarEnough(prev: { x: number; y: number } | undefined, next: { x: number; y: number }, minStepPx: number): boolean {
  if (!prev || !(minStepPx > 0)) return true;
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  return dx * dx + dy * dy >= minStepPx * minStepPx;
}

/** Hasilkan poligon kontur goresan lewat perfect-freehand dalam koordinat dunia. */
export function buildStrokeOutline(
  points: readonly Pick<WorldStrokePoint, 'x' | 'y' | 'pressure'>[],
  size: number,
  options: InkContourOptions,
  last = true,
): OutlinePoint[] {
  if (points.length === 0) return [];
  const raw = getStroke(
    points.map((p) => [p.x, p.y, p.pressure]),
    {
      size,
      thinning: options.thinning,
      smoothing: options.smoothing,
      streamline: options.streamline,
      simulatePressure: options.simulatePressure,
      last,
    },
  );
  return raw.map(([x, y]) => [x, y]);
}

/** Konversi poligon kontur ke path SVG dengan kurva Bezier kuadratik titik-tengah. */
export function svgPathFromOutline(outline: readonly OutlinePoint[], closed = true): string {
  const len = outline.length;
  if (len === 0) return '';
  if (len < 3) {
    const [x0, y0] = outline[0];
    return `M${x0.toFixed(2)},${y0.toFixed(2)}Z`;
  }

  const start = closed
    ? [average(outline[len - 1][0], outline[0][0]), average(outline[len - 1][1], outline[0][1])]
    : outline[0];
  let result = `M${start[0].toFixed(2)},${start[1].toFixed(2)}`;

  const limit = closed ? len : len - 1;
  for (let i = 0; i < limit; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % len];
    const midX = average(a[0], b[0]);
    const midY = average(a[1], b[1]);
    result += ` Q${a[0].toFixed(2)},${a[1].toFixed(2)} ${midX.toFixed(2)},${midY.toFixed(2)}`;
  }

  if (closed) {
    result += ' Z';
  } else {
    const last = outline[len - 1];
    result += ` L${last[0].toFixed(2)},${last[1].toFixed(2)}`;
  }
  return result;
}

/** Hitung kotak batas (bounding box) dunia dari poligon kontur (atau jatuh ke titik). */
export function computeOutlineBounds(
  outline: readonly OutlinePoint[],
  fallbackPoints: readonly Pick<WorldStrokePoint, 'x' | 'y'>[] = [],
  padding = 0,
): Rect {
  if (outline.length === 0 && fallbackPoints.length === 0) {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;

  if (outline.length > 0) {
    for (const [x, y] of outline) {
      if (x < left) left = x;
      if (y < top) top = y;
      if (x > right) right = x;
      if (y > bottom) bottom = y;
    }
  } else {
    for (const p of fallbackPoints) {
      if (p.x < left) left = p.x;
      if (p.y < top) top = p.y;
      if (p.x > right) right = p.x;
      if (p.y > bottom) bottom = p.y;
    }
  }

  return {
    left: left - padding,
    top: top - padding,
    right: right + padding,
    bottom: bottom + padding,
  };
}

export interface CachedStrokeGeometry {
  outline: OutlinePoint[];
  svgPath: string;
  path2d: Path2D | null;
}

const geometryCache = new WeakMap<StrokeData, CachedStrokeGeometry>();

/** Hitung atau ambil geometri kontur & Path2D dari cache per objek StrokeData. */
export function getStrokeGeometry(stroke: StrokeData): CachedStrokeGeometry {
  const cached = geometryCache.get(stroke);
  if (cached) return cached;

  const outline = buildStrokeOutline(stroke.points, stroke.size, stroke.options, true);
  const svgPath = svgPathFromOutline(outline, true);
  const path2d = svgPath && typeof Path2D === 'function' ? new Path2D(svgPath) : null;
  const geometry: CachedStrokeGeometry = { outline, svgPath, path2d };
  geometryCache.set(stroke, geometry);
  return geometry;
}

/** Gambar kontur langsung ke konteks 2D bila Path2D tidak tersedia (mis. di jsdom). */
export function fillOutlineOnContext(ctx: CanvasRenderingContext2D, outline: readonly OutlinePoint[]): void {
  const len = outline.length;
  if (len === 0) return;
  if (len < 3) {
    ctx.beginPath();
    ctx.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < len; i += 1) {
      ctx.lineTo(outline[i][0], outline[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(average(outline[len - 1][0], outline[0][0]), average(outline[len - 1][1], outline[0][1]));
  for (let i = 0; i < len; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % len];
    ctx.quadraticCurveTo(a[0], a[1], average(a[0], b[0]), average(a[1], b[1]));
  }
  ctx.closePath();
  ctx.fill();
}

/** Gambar StrokeData memakai Path2D yang di-cache, atau jatuh balik ke path manual. */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: StrokeData, colorCss: string): void {
  const geom = getStrokeGeometry(stroke);
  if (!geom.svgPath) return;
  ctx.fillStyle = colorCss;
  if (geom.path2d) {
    ctx.fill(geom.path2d);
  } else {
    fillOutlineOnContext(ctx, geom.outline);
  }
}
