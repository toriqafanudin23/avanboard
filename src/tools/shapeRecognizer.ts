import type { Point } from '../canvas/camera';
import type { ShapeKind } from '../doc/types';

export const AUTO_STRAIGHTEN_HOLD_MS = 500;
export const AUTO_STRAIGHTEN_RADIUS_PX = 6;

export interface RecognizedShape {
  shape: ShapeKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpSimplify(points: readonly Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points.slice();
  const first = points[0];
  const last = points[points.length - 1];
  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = pointToSegmentDist(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Mengenali bentuk geometris dari goresan saat guru menahan ujung pena 500 ms (luruskan otomatis).
 * Mengembalikan garis lurus, lingkaran/elips, segitiga, atau persegi panjang.
 */
export function recognizeShape(points: readonly Point[]): RecognizedShape | null {
  if (points.length < 2) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let totalLength = 0;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      totalLength += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }

  if (totalLength < 12) return null;

  const start = points[0];
  const end = points[points.length - 1];
  const directDist = Math.hypot(end.x - start.x, end.y - start.y);
  const diag = Math.hypot(maxX - minX, maxY - minY);

  // 1. Garis lurus
  let maxDeviation = 0;
  for (const p of points) {
    const d = pointToSegmentDist(p, start, end);
    if (d > maxDeviation) maxDeviation = d;
  }
  if (directDist > 12 && (directDist / totalLength >= 0.88 || maxDeviation <= Math.max(8, directDist * 0.08))) {
    return { shape: 'line', x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  }

  // 2. Bentuk tertutup (lingkaran, segitiga, persegi)
  const endGap = directDist;
  if (diag < 16 || endGap > Math.max(28, diag * 0.45)) {
    return null;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, (maxX - minX) / 2);
  const ry = Math.max(1, (maxY - minY) / 2);

  // Hitung simpangan radius ternormalisasi terhadap elips bounding box
  let radialErrSum = 0;
  for (const p of points) {
    const normR = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
    radialErrSum += Math.abs(normR - 1);
  }
  const meanRadialErr = radialErrSum / points.length;

  const simplified = rdpSimplify(points, Math.max(6, diag * 0.08));
  // Untuk poligon tertutup, titik awal & akhir berdekatan -> kurangi 1 simpul penutup
  const cornerCount =
    simplified.length >= 2 && Math.hypot(simplified[0].x - simplified[simplified.length - 1].x, simplified[0].y - simplified[simplified.length - 1].y) <= Math.max(28, diag * 0.45)
      ? simplified.length - 1
      : simplified.length;

  if (meanRadialErr <= 0.16 && cornerCount !== 3 && cornerCount !== 4) {
    return { shape: 'circle', x1: minX, y1: minY, x2: maxX, y2: maxY };
  }
  if (cornerCount === 3) {
    return { shape: 'triangle', x1: minX, y1: minY, x2: maxX, y2: maxY };
  }
  if (cornerCount === 4) {
    return { shape: 'rect', x1: minX, y1: minY, x2: maxX, y2: maxY };
  }
  if (meanRadialErr <= 0.22) {
    return { shape: 'circle', x1: minX, y1: minY, x2: maxX, y2: maxY };
  }

  return { shape: 'rect', x1: minX, y1: minY, x2: maxX, y2: maxY };
}
