import type { Point } from '../canvas/camera';
import type { Rect } from '../canvas/grid';
import { rectsIntersect } from '../canvas/tiles';
import { isBoxElement, isShapeElement, type BoardElement, type ShapeElement } from '../doc/types';
import type { StrokeData } from '../ink/types';

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function unrotate(p: Point, center: Point, rotation: number): Point {
  if (rotation === 0) return p;
  const cos = Math.cos(-rotation);
  const sin = Math.sin(-rotation);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

function hitStroke(stroke: StrokeData, point: Point, radius: number): boolean {
  const threshold = radius + stroke.size / 2;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return Math.hypot(point.x - pts[0].x, point.y - pts[0].y) <= threshold;
  }
  for (let i = 1; i < pts.length; i += 1) {
    if (distToSegment(point, pts[i - 1], pts[i]) <= threshold) return true;
  }
  return false;
}

function hitShape(shape: ShapeElement, point: Point, radius: number): boolean {
  const threshold = radius + shape.size / 2;
  if (shape.shape === 'line' || shape.shape === 'arrow') {
    return distToSegment(point, { x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }) <= threshold;
  }

  const cx = (shape.x1 + shape.x2) / 2;
  const cy = (shape.y1 + shape.y2) / 2;
  const hw = Math.abs(shape.x2 - shape.x1) / 2;
  const hh = Math.abs(shape.y2 - shape.y1) / 2;
  const local = unrotate(point, { x: cx, y: cy }, shape.rotation);

  if (shape.shape === 'rect') {
    const minX = cx - hw;
    const maxX = cx + hw;
    const minY = cy - hh;
    const maxY = cy + hh;
    const edges: [Point, Point][] = [
      [{ x: minX, y: minY }, { x: maxX, y: minY }],
      [{ x: maxX, y: minY }, { x: maxX, y: maxY }],
      [{ x: maxX, y: maxY }, { x: minX, y: maxY }],
      [{ x: minX, y: maxY }, { x: minX, y: minY }],
    ];
    return edges.some(([a, b]) => distToSegment(local, a, b) <= threshold);
  }

  if (shape.shape === 'triangle') {
    const top: Point = { x: cx, y: cy - hh };
    const right: Point = { x: cx + hw, y: cy + hh };
    const left: Point = { x: cx - hw, y: cy + hh };
    return (
      distToSegment(local, top, right) <= threshold ||
      distToSegment(local, right, left) <= threshold ||
      distToSegment(local, left, top) <= threshold
    );
  }

  // circle / ellipse
  const rx = Math.max(1, hw);
  const ry = Math.max(1, hh);
  const norm = Math.hypot((local.x - cx) / rx, (local.y - cy) / ry);
  const radialPx = Math.abs(norm - 1) * Math.min(rx, ry);
  return radialPx <= threshold;
}

export function hitTestElement(el: BoardElement, point: Point, radiusWorld: number): boolean {
  const expanded: Rect = {
    left: el.bounds.left - radiusWorld,
    top: el.bounds.top - radiusWorld,
    right: el.bounds.right + radiusWorld,
    bottom: el.bounds.bottom + radiusWorld,
  };
  if (
    point.x < expanded.left ||
    point.x > expanded.right ||
    point.y < expanded.top ||
    point.y > expanded.bottom
  ) {
    return false;
  }
  if (isBoxElement(el)) {
    if (el.rotation === 0) return true;
    const local = unrotate(point, { x: el.x + el.width / 2, y: el.y + el.height / 2 }, el.rotation);
    return (
      local.x >= el.x - radiusWorld &&
      local.x <= el.x + el.width + radiusWorld &&
      local.y >= el.y - radiusWorld &&
      local.y <= el.y + el.height + radiusWorld
    );
  }
  return isShapeElement(el) ? hitShape(el, point, radiusWorld) : hitStroke(el, point, radiusWorld);
}

/** Cari elemen teratas (terakhir digambar) yang menyentuh titik `point`. */
export function pickTopElement(
  elements: readonly BoardElement[],
  point: Point,
  radiusWorld: number,
): BoardElement | null {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    if (hitTestElement(elements[i], point, radiusWorld)) return elements[i];
  }
  return null;
}

/** Kembalikan semua elemen yang disentuh oleh segmen penghapus `(from -> to)`. */
export function hitTestSegment(
  elements: readonly BoardElement[],
  from: Point,
  to: Point,
  radiusWorld: number,
): BoardElement[] {
  const segRect: Rect = {
    left: Math.min(from.x, to.x) - radiusWorld,
    top: Math.min(from.y, to.y) - radiusWorld,
    right: Math.max(from.x, to.x) + radiusWorld,
    bottom: Math.max(from.y, to.y) + radiusWorld,
  };

  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, radiusWorld * 0.6)));
  const hits: BoardElement[] = [];

  for (const el of elements) {
    if (!rectsIntersect(el.bounds, segRect)) continue;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const sample = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      if (hitTestElement(el, sample, radiusWorld)) {
        hits.push(el);
        break;
      }
    }
  }
  return hits;
}

/** Cari semua elemen yang kotak batasnya masuk/bersinggungan dengan kotak seleksi. */
export function selectElementsInRect(elements: readonly BoardElement[], rect: Rect): BoardElement[] {
  const normalized: Rect = {
    left: Math.min(rect.left, rect.right),
    top: Math.min(rect.top, rect.bottom),
    right: Math.max(rect.left, rect.right),
    bottom: Math.max(rect.top, rect.bottom),
  };
  return elements.filter((el) => rectsIntersect(el.bounds, normalized));
}

/** Titik di dalam poligon (aturan genap-ganjil). */
export function pointInPolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

const MAX_SAMPLES = 64;

/** Titik contoh untuk uji lasso: titik goresan, ujung dan tengah garis, sudut dan pusat kotak. */
export function elementSamplePoints(el: BoardElement): Point[] {
  if (isBoxElement(el) || isShapeElement(el)) {
    const b = el.bounds;
    const mx = (b.left + b.right) / 2;
    const my = (b.top + b.bottom) / 2;
    if (isShapeElement(el) && (el.shape === 'line' || el.shape === 'arrow')) {
      return [
        { x: el.x1, y: el.y1 },
        { x: (el.x1 + el.x2) / 2, y: (el.y1 + el.y2) / 2 },
        { x: el.x2, y: el.y2 },
      ];
    }
    return [
      { x: mx, y: my },
      { x: b.left, y: b.top },
      { x: b.right, y: b.top },
      { x: b.right, y: b.bottom },
      { x: b.left, y: b.bottom },
    ];
  }
  const pts = el.points;
  if (pts.length <= MAX_SAMPLES) return pts.map((p) => ({ x: p.x, y: p.y }));
  const step = (pts.length - 1) / (MAX_SAMPLES - 1);
  return Array.from({ length: MAX_SAMPLES }, (_, i) => {
    const p = pts[Math.round(i * step)];
    return { x: p.x, y: p.y };
  });
}

/** Bagian titik contoh elemen yang berada di dalam lasso (0..1). */
export function lassoCoverage(el: BoardElement, polygon: readonly Point[]): number {
  const samples = elementSamplePoints(el);
  if (samples.length === 0) return 0;
  let inside = 0;
  for (const s of samples) if (pointInPolygon(s, polygon)) inside += 1;
  return inside / samples.length;
}

/** Elemen yang sebagian besar (>= minCoverage) berada di dalam lasso. Tulisan lain di sekitarnya tidak ikut. */
export function selectElementsInLasso(
  elements: readonly BoardElement[],
  polygon: readonly Point[],
  minCoverage = 0.5,
): BoardElement[] {
  if (polygon.length < 3) return [];
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const p of polygon) {
    if (p.x < left) left = p.x;
    if (p.y < top) top = p.y;
    if (p.x > right) right = p.x;
    if (p.y > bottom) bottom = p.y;
  }
  const polyRect: Rect = { left, top, right, bottom };
  return elements.filter((el) => rectsIntersect(el.bounds, polyRect) && lassoCoverage(el, polygon) >= minCoverage);
}

/** Semua anggota grup `groupId` (atau elemen itu sendiri bila tanpa grup). */
export function expandWithGroups(elements: readonly BoardElement[], seeds: readonly BoardElement[]): BoardElement[] {
  const groupIds = new Set<string>();
  const ids = new Set<string>();
  for (const el of seeds) {
    ids.add(el.id);
    if (el.groupId) groupIds.add(el.groupId);
  }
  if (groupIds.size === 0) return elements.filter((el) => ids.has(el.id));
  return elements.filter((el) => ids.has(el.id) || (el.groupId != null && groupIds.has(el.groupId)));
}
