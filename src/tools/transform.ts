import type { Point } from '../canvas/camera';
import type { Rect } from '../canvas/grid';
import { isBoxElement, isShapeElement, type BoardElement, type BoxElement, type ShapeElement } from '../doc/types';
import { buildStrokeOutline, computeOutlineBounds } from '../ink/contour';
import type { StrokeData } from '../ink/types';
import { computeShapeBounds } from './shapes';

export function unionBounds(elements: readonly BoardElement[]): Rect | null {
  if (elements.length === 0) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const el of elements) {
    if (el.bounds.left < left) left = el.bounds.left;
    if (el.bounds.top < top) top = el.bounds.top;
    if (el.bounds.right > right) right = el.bounds.right;
    if (el.bounds.bottom > bottom) bottom = el.bounds.bottom;
  }
  return { left, top, right, bottom };
}

function rotatePoint(p: Point, center: Point, angleRad: number): Point {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/** Kotak batas sejajar sumbu dari persegi panjang yang diputar mengelilingi pusatnya. */
export function rotatedBoxBounds(x: number, y: number, w: number, h: number, rotation: number): Rect {
  if (rotation === 0) return { left: x, top: y, right: x + w, bottom: y + h };
  const c = { x: x + w / 2, y: y + h / 2 };
  const corners = [
    rotatePoint({ x, y }, c, rotation),
    rotatePoint({ x: x + w, y }, c, rotation),
    rotatePoint({ x: x + w, y: y + h }, c, rotation),
    rotatePoint({ x, y: y + h }, c, rotation),
  ];
  return {
    left: Math.min(...corners.map((p) => p.x)),
    top: Math.min(...corners.map((p) => p.y)),
    right: Math.max(...corners.map((p) => p.x)),
    bottom: Math.max(...corners.map((p) => p.y)),
  };
}

function rebuildStroke(base: StrokeData, points: StrokeData['points'], size: number, versionBump = 1): StrokeData {
  const outline = buildStrokeOutline(points, size, base.options, true);
  return {
    ...base,
    version: base.version + versionBump,
    size,
    points,
    bounds: computeOutlineBounds(outline, points, size / 2),
  };
}

function rebuildShape(
  base: ShapeElement,
  coords: { x1: number; y1: number; x2: number; y2: number; rotation?: number },
  versionBump = 1,
): ShapeElement {
  const rotation = coords.rotation ?? base.rotation;
  return {
    ...base,
    version: base.version + versionBump,
    x1: coords.x1,
    y1: coords.y1,
    x2: coords.x2,
    y2: coords.y2,
    rotation,
    bounds: computeShapeBounds(base.shape, coords.x1, coords.y1, coords.x2, coords.y2, base.size, rotation),
  };
}

function rebuildBox(base: BoxElement, next: { x: number; y: number; width: number; height: number; rotation?: number }): BoxElement {
  const rotation = next.rotation ?? base.rotation;
  const w = Math.max(10, next.width);
  const h = Math.max(10, next.height);
  return {
    ...base,
    version: base.version + 1,
    x: next.x,
    y: next.y,
    width: w,
    height: h,
    rotation,
    bounds: rotatedBoxBounds(next.x, next.y, w, h, rotation),
  };
}

export function translateElement(el: BoardElement, dx: number, dy: number): BoardElement {
  if (isBoxElement(el)) {
    return rebuildBox(el, { x: el.x + dx, y: el.y + dy, width: el.width, height: el.height });
  }
  if (isShapeElement(el)) {
    return rebuildShape(el, { x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy });
  }
  const points = el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
  return rebuildStroke(el, points, el.size);
}

export function scaleElement(el: BoardElement, origin: Point, sx: number, sy: number): BoardElement {
  const scaleX = (x: number) => origin.x + (x - origin.x) * sx;
  const scaleY = (y: number) => origin.y + (y - origin.y) * sy;

  if (isBoxElement(el)) {
    const x1 = scaleX(el.x);
    const y1 = scaleY(el.y);
    const x2 = scaleX(el.x + el.width);
    const y2 = scaleY(el.y + el.height);
    return rebuildBox(el, {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    });
  }
  if (isShapeElement(el)) {
    return rebuildShape(el, {
      x1: scaleX(el.x1),
      y1: scaleY(el.y1),
      x2: scaleX(el.x2),
      y2: scaleY(el.y2),
    });
  }
  const avgScale = Math.max(0.2, (Math.abs(sx) + Math.abs(sy)) / 2);
  const nextSize = Math.max(1, el.size * avgScale);
  const points = el.points.map((p) => ({ ...p, x: scaleX(p.x), y: scaleY(p.y) }));
  return rebuildStroke(el, points, nextSize);
}

export function rotateElement(el: BoardElement, center: Point, angleRad: number): BoardElement {
  if (isBoxElement(el)) {
    const boxCenter = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    const nextCenter = rotatePoint(boxCenter, center, angleRad);
    return rebuildBox(el, {
      x: nextCenter.x - el.width / 2,
      y: nextCenter.y - el.height / 2,
      width: el.width,
      height: el.height,
      rotation: el.rotation + angleRad,
    });
  }
  if (isShapeElement(el)) {
    if (el.shape === 'line' || el.shape === 'arrow') {
      const p1 = rotatePoint({ x: el.x1, y: el.y1 }, center, angleRad);
      const p2 = rotatePoint({ x: el.x2, y: el.y2 }, center, angleRad);
      return rebuildShape(el, { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, rotation: 0 });
    }
    const shapeCenter = { x: (el.x1 + el.x2) / 2, y: (el.y1 + el.y2) / 2 };
    const nextCenter = rotatePoint(shapeCenter, center, angleRad);
    const hw = (el.x2 - el.x1) / 2;
    const hh = (el.y2 - el.y1) / 2;
    return rebuildShape(el, {
      x1: nextCenter.x - hw,
      y1: nextCenter.y - hh,
      x2: nextCenter.x + hw,
      y2: nextCenter.y + hh,
      rotation: el.rotation + angleRad,
    });
  }

  const points = el.points.map((p) => {
    const rotated = rotatePoint(p, center, angleRad);
    return { ...p, x: rotated.x, y: rotated.y };
  });
  return rebuildStroke(el, points, el.size);
}

export function cloneElement(el: BoardElement, newId: string, dx = 24, dy = 24): BoardElement {
  const moved = translateElement(el, dx, dy);
  return {
    ...moved,
    id: newId,
    version: 1,
    anchor: null,
  };
}
