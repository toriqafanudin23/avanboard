import type { Point } from '../canvas/camera';
import type { Rect } from '../canvas/grid';
import type { ShapeElement, ShapeKind } from '../doc/types';
import type { PenColorId } from '../ink/types';

function rotatePoint(p: Point, center: Point, angleRad: number): Point {
  if (angleRad === 0) return p;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function computeShapeBounds(
  shape: ShapeKind,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
  rotation = 0,
): Rect {
  const arrowPad = shape === 'arrow' ? Math.max(10, size * 2.8) : 0;
  const pad = size / 2 + arrowPad;

  if (shape === 'line' || shape === 'arrow' || rotation === 0) {
    return {
      left: Math.min(x1, x2) - pad,
      top: Math.min(y1, y2) - pad,
      right: Math.max(x1, x2) + pad,
      bottom: Math.max(y1, y2) + pad,
    };
  }

  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const hw = Math.abs(x2 - x1) / 2;
  const hh = Math.abs(y2 - y1) / 2;
  const corners: Point[] = [
    rotatePoint({ x: cx - hw, y: cy - hh }, { x: cx, y: cy }, rotation),
    rotatePoint({ x: cx + hw, y: cy - hh }, { x: cx, y: cy }, rotation),
    rotatePoint({ x: cx + hw, y: cy + hh }, { x: cx, y: cy }, rotation),
    rotatePoint({ x: cx - hw, y: cy + hh }, { x: cx, y: cy }, rotation),
  ];

  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const c of corners) {
    if (c.x < left) left = c.x;
    if (c.y < top) top = c.y;
    if (c.x > right) right = c.x;
    if (c.y > bottom) bottom = c.y;
  }
  return { left: left - pad, top: top - pad, right: right + pad, bottom: bottom + pad };
}

export interface CreateShapeInput {
  id: string;
  shape: ShapeKind;
  color: PenColorId;
  size: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  rotation?: number;
}

export function createShapeElement(input: CreateShapeInput): ShapeElement {
  const rotation = input.rotation ?? 0;
  return {
    kind: 'shape',
    id: input.id,
    version: 1,
    anchor: null,
    shape: input.shape,
    color: input.color,
    size: input.size,
    x1: input.x1,
    y1: input.y1,
    x2: input.x2,
    y2: input.y2,
    rotation,
    bounds: computeShapeBounds(input.shape, input.x1, input.y1, input.x2, input.y2, input.size, rotation),
  };
}

/** Tahan Shift untuk mengunci sudut 45° (garis/panah) atau rasio 1:1 (persegi/segitiga/lingkaran). */
export function constrainShapeEnd(shape: ShapeKind, start: Point, end: Point, shiftKey: boolean): Point {
  if (!shiftKey) return end;
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (shape === 'line' || shape === 'arrow') {
    const len = Math.hypot(dx, dy);
    if (len === 0) return end;
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    return {
      x: start.x + Math.cos(angle) * len,
      y: start.y + Math.sin(angle) * len,
    };
  }

  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x: start.x + (dx >= 0 ? side : -side),
    y: start.y + (dy >= 0 ? side : -side),
  };
}

export function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeElement, colorCss: string): void {
  ctx.save();
  ctx.strokeStyle = colorCss;
  ctx.lineWidth = el.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.shape === 'line' || el.shape === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.lineTo(el.x2, el.y2);
    if (el.shape === 'arrow') {
      const dx = el.x2 - el.x1;
      const dy = el.y2 - el.y1;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        const angle = Math.atan2(dy, dx);
        const head = Math.min(len * 0.45, Math.max(10, el.size * 2.8));
        const spread = Math.PI / 6;
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(el.x2 - head * Math.cos(angle - spread), el.y2 - head * Math.sin(angle - spread));
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(el.x2 - head * Math.cos(angle + spread), el.y2 - head * Math.sin(angle + spread));
      }
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const cx = (el.x1 + el.x2) / 2;
  const cy = (el.y1 + el.y2) / 2;
  const w = Math.abs(el.x2 - el.x1);
  const h = Math.abs(el.y2 - el.y1);
  ctx.translate(cx, cy);
  if (el.rotation !== 0) {
    ctx.rotate(el.rotation);
  }

  if (el.shape === 'rect') {
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  } else if (el.shape === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.closePath();
    ctx.stroke();
  } else if (el.shape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
