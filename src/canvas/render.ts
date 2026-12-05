import type { BoardElement, ShapeElement } from '../doc/types';
import { fillOutlineOnContext, svgPathFromOutline } from '../ink/contour';
import type { StrokeSession } from '../ink/session';
import { HIGHLIGHTER_ALPHA } from '../ink/types';
import type { LaserTrail } from '../tools/laser';
import { drawSelectionOverlay, type SelectionBox } from '../tools/selection';
import { drawShapeElement } from '../tools/shapes';
import type { Camera, Point } from './camera';
import type { Rect } from './grid';
import { drawBoardElement, type PenColorMap, type TileCache } from './tiles';

export interface SceneSize {
  width: number;
  height: number;
}

export interface OverlaySceneColors extends PenColorMap {
  accent: string;
  surface: string;
}

export interface OverlayRenderState {
  liveSession: StrokeSession | null;
  snappedShape?: ShapeElement | null;
  liveShape?: ShapeElement | null;
  previewElements?: readonly BoardElement[];
  selectionBox?: SelectionBox | null;
  marqueeRect?: Rect | null;
  lassoPoints?: readonly Point[] | null;
  laserTrail?: LaserTrail | null;
  nowMs?: number;
}

/** Warna pena & UI dibaca dari token CSS (`@theme static` menjamin variabel selalu tersedia). */
export function readPenColors(el: Element): OverlaySceneColors {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    hitam: read('--color-pen-hitam'),
    ungu: read('--color-pen-ungu'),
    biru: read('--color-pen-biru'),
    merah: read('--color-pen-merah'),
    hijau: read('--color-pen-hijau'),
    oranye: read('--color-pen-oranye'),
    accent: read('--color-accent'),
    surface: read('--color-surface'),
  };
}

/** Gambar lapisan elemen tersimpan memakai cache ubin bitmap dan culling viewport. */
export function drawCommittedLayer(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  size: SceneSize,
  dpr: number,
  elements: readonly BoardElement[],
  colors: PenColorMap,
  tileCache: TileCache,
  hiddenIds?: ReadonlySet<string>,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size.width * dpr, size.height * dpr);

  if (elements.length === 0) return;

  const scale = dpr * camera.zoom;
  ctx.setTransform(scale, 0, 0, scale, -camera.x * scale || 0, -camera.y * scale || 0);
  tileCache.render(ctx, camera, size.width, size.height, dpr, elements, colors, hiddenIds);
}

/**
 * Gambar lapisan overlay (goresan hidup, bentuk sementara, seleksi, laser).
 * Mengembalikan true jika jejak laser masih aktif dan butuh frame animasi berikutnya.
 */
export function drawOverlayLayer(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  size: SceneSize,
  dpr: number,
  state: StrokeSession | OverlayRenderState | null,
  colors: PenColorMap & Partial<Pick<OverlaySceneColors, 'accent' | 'surface'>>,
): boolean {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size.width * dpr, size.height * dpr);

  if (!state) return false;

  const overlayState: OverlayRenderState =
    'getPreviewOutline' in state ? { liveSession: state } : state;

  const hasContent =
    Boolean(overlayState.liveSession) ||
    Boolean(overlayState.snappedShape) ||
    Boolean(overlayState.liveShape) ||
    Boolean(overlayState.previewElements?.length) ||
    Boolean(overlayState.selectionBox) ||
    Boolean(overlayState.marqueeRect) ||
    Boolean(overlayState.lassoPoints?.length) ||
    Boolean(overlayState.laserTrail && overlayState.laserTrail.getPoints().length > 0);

  if (!hasContent) return false;

  const scale = dpr * camera.zoom;
  ctx.setTransform(scale, 0, 0, scale, -camera.x * scale || 0, -camera.y * scale || 0);

  if (overlayState.previewElements) {
    for (const el of overlayState.previewElements) {
      drawBoardElement(ctx, el, colors);
    }
  }

  if (overlayState.snappedShape) {
    drawShapeElement(ctx, overlayState.snappedShape, colors[overlayState.snappedShape.color]);
  } else if (overlayState.liveSession) {
    const outline = overlayState.liveSession.getPreviewOutline();
    if (outline.length > 0) {
      ctx.save();
      if (overlayState.liveSession.tool === 'highlighter') {
        ctx.globalAlpha = HIGHLIGHTER_ALPHA;
        ctx.globalCompositeOperation = 'multiply';
      }
      ctx.fillStyle = colors[overlayState.liveSession.color];
      if (typeof Path2D === 'function') {
        const path = svgPathFromOutline(outline, true);
        if (path) {
          ctx.fill(new Path2D(path));
        } else {
          fillOutlineOnContext(ctx, outline);
        }
      } else {
        fillOutlineOnContext(ctx, outline);
      }
      ctx.restore();
    }
  }

  if (overlayState.liveShape) {
    drawShapeElement(ctx, overlayState.liveShape, colors[overlayState.liveShape.color]);
  }

  if (overlayState.selectionBox || overlayState.marqueeRect || overlayState.lassoPoints?.length) {
    drawSelectionOverlay(
      ctx,
      overlayState.selectionBox ?? null,
      overlayState.marqueeRect ?? null,
      camera.zoom,
      colors.accent ?? colors.ungu,
      colors.surface ?? '',
      overlayState.lassoPoints ?? null,
    );
  }

  if (overlayState.laserTrail) {
    return overlayState.laserTrail.draw(
      ctx,
      camera.zoom,
      overlayState.nowMs ?? Date.now(),
      colors.merah,
    );
  }

  return false;
}
