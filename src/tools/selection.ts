import type { Point } from '../canvas/camera';
import type { Rect } from '../canvas/grid';
import type { BoardElement } from '../doc/types';
import { unionBounds } from './transform';

export type SelectionHandle = 'nw' | 'ne' | 'se' | 'sw' | 'rotate';

export interface SelectionBox {
  rect: Rect;
  center: Point;
  handles: Record<SelectionHandle, Point>;
}

const ROTATE_OFFSET_PX = 28;
const HANDLE_HIT_PX = 14;
const HANDLE_DRAW_PX = 8;

export function getSelectionBox(elements: readonly BoardElement[], zoom: number): SelectionBox | null {
  const rect = unionBounds(elements);
  if (!rect) return null;
  const safeZoom = zoom > 0 ? zoom : 1;
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;

  return {
    rect,
    center: { x: cx, y: cy },
    handles: {
      nw: { x: rect.left, y: rect.top },
      ne: { x: rect.right, y: rect.top },
      se: { x: rect.right, y: rect.bottom },
      sw: { x: rect.left, y: rect.bottom },
      rotate: { x: cx, y: rect.top - ROTATE_OFFSET_PX / safeZoom },
    },
  };
}

export function hitTestSelectionHandle(
  box: SelectionBox,
  worldPoint: Point,
  zoom: number,
): SelectionHandle | null {
  const hitRadius = HANDLE_HIT_PX / (zoom > 0 ? zoom : 1);
  const order: SelectionHandle[] = ['rotate', 'nw', 'ne', 'se', 'sw'];
  for (const key of order) {
    const p = box.handles[key];
    if (Math.hypot(worldPoint.x - p.x, worldPoint.y - p.y) <= hitRadius) {
      return key;
    }
  }
  return null;
}

export function isPointInRect(point: Point, rect: Rect, padWorld = 0): boolean {
  return (
    point.x >= rect.left - padWorld &&
    point.x <= rect.right + padWorld &&
    point.y >= rect.top - padWorld &&
    point.y <= rect.bottom + padWorld
  );
}

export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  box: SelectionBox | null,
  marqueeRect: Rect | null,
  zoom: number,
  accentCss: string,
  surfaceCss: string,
  lassoPoints: readonly Point[] | null = null,
): void {
  const safeZoom = zoom > 0 ? zoom : 1;
  const lineWidth = 1.5 / safeZoom;

  if (marqueeRect) {
    const left = Math.min(marqueeRect.left, marqueeRect.right);
    const top = Math.min(marqueeRect.top, marqueeRect.bottom);
    const width = Math.abs(marqueeRect.right - marqueeRect.left);
    const height = Math.abs(marqueeRect.bottom - marqueeRect.top);
    ctx.save();
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([6 / safeZoom, 4 / safeZoom]);
    ctx.strokeRect(left, top, width, height);
    ctx.restore();
  }

  if (lassoPoints && lassoPoints.length > 1) {
    ctx.save();
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.setLineDash([6 / safeZoom, 4 / safeZoom]);
    ctx.beginPath();
    ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
    for (let i = 1; i < lassoPoints.length; i += 1) ctx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  if (!box) return;
  const { rect, handles } = box;
  const w = rect.right - rect.left;
  const h = rect.bottom - rect.top;

  ctx.save();
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(rect.left, rect.top, w, h);

  // Garis penghubung gagang putar
  const topMidX = (rect.left + rect.right) / 2;
  ctx.beginPath();
  ctx.moveTo(topMidX, rect.top);
  ctx.lineTo(handles.rotate.x, handles.rotate.y);
  ctx.stroke();

  const hs = HANDLE_DRAW_PX / safeZoom;
  ctx.fillStyle = surfaceCss;
  for (const key of ['nw', 'ne', 'se', 'sw'] as const) {
    const p = handles[key];
    ctx.fillRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
    ctx.strokeRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
  }

  ctx.beginPath();
  ctx.arc(handles.rotate.x, handles.rotate.y, hs * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const ROTATE_SNAP_RAD = Math.PI / 12;

/** Bulatkan sudut ke kelipatan 15 derajat (Shift saat memutar). */
export function snapAngle(angleRad: number, stepRad = ROTATE_SNAP_RAD): number {
  return Math.round(angleRad / stepRad) * stepRad;
}
