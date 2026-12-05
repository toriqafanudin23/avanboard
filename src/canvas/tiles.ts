import { isFormulaElement, isImageElement, isShapeElement, isVideoElement, type BoardElement } from '../doc/types';
import { drawStroke } from '../ink/contour';
import { HIGHLIGHTER_ALPHA, type PenColorId } from '../ink/types';
import { drawShapeElement } from '../tools/shapes';
import type { Camera } from './camera';
import { visibleWorldRect, type Rect } from './grid';

export const TILE_SIZE = 512;
export const DEFAULT_MAX_TILES = 96;
export const MAX_TILE_SCALE = 4;

export type PenColorMap = Record<PenColorId, string>;

export interface TileSurface {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | null;
}

export interface TileCacheOptions {
  tileSize?: number;
  maxTiles?: number;
  createSurface?: (width: number, height: number) => TileSurface;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

/** Kembalikan hanya elemen yang kotak batasnya bersinggungan dengan `rect` (culling). */
export function cullElements<T extends { bounds: Rect }>(
  elements: readonly T[],
  rect: Rect,
  hiddenIds?: ReadonlySet<string>,
): T[] {
  const out: T[] = [];
  for (const el of elements) {
    if (hiddenIds && 'id' in el && typeof (el as { id: unknown }).id === 'string' && hiddenIds.has((el as { id: string }).id)) {
      continue;
    }
    if (rectsIntersect(el.bounds, rect)) {
      out.push(el);
    }
  }
  return out;
}

/** Alias kompatibilitas untuk goresan. */
export const cullStrokes = cullElements;

const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string): HTMLImageElement | null {
  if (typeof Image !== 'function') return null;
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface DrawElementOptions {
  drawDomFallbacks?: boolean;
}

function drawRotatedBox(
  ctx: CanvasRenderingContext2D,
  el: { x: number; y: number; width: number; height: number; rotation: number },
  draw: () => void,
): void {
  ctx.save();
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }
  draw();
  ctx.restore();
}

export function drawBoardElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  colors: PenColorMap,
  options?: DrawElementOptions,
): void {
  if (isFormulaElement(el)) {
    if (!options?.drawDomFallbacks) return;
    drawRotatedBox(ctx, el, () => {
      ctx.fillStyle = colors[el.color];
      ctx.font = `${Math.max(12, Math.round(el.fontSize))}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.latex, el.x + el.width / 2, el.y + el.height / 2, el.width);
    });
    return;
  }
  if (isVideoElement(el)) {
    if (!options?.drawDomFallbacks) return;
    drawRotatedBox(ctx, el, () => {
      ctx.strokeStyle = colors.ungu;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(el.x, el.y, el.width, el.height);
      ctx.fillStyle = colors.hitam;
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.title || 'Video', el.x + el.width / 2, el.y + el.height / 2, Math.max(20, el.width - 16));
    });
    return;
  }
  if (isImageElement(el)) {
    const img = getCachedImage(el.src);
    drawRotatedBox(ctx, el, () => {
      if (img) {
        ctx.drawImage(img, el.x, el.y, el.width, el.height);
      } else {
        ctx.strokeStyle = colors.ungu;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(el.x, el.y, el.width, el.height);
      }
    });
    return;
  }
  const colorCss = colors[el.color];
  if (isShapeElement(el)) {
    drawShapeElement(ctx, el, colorCss);
    return;
  }
  if (el.tool === 'highlighter') {
    ctx.save();
    ctx.globalAlpha = HIGHLIGHTER_ALPHA;
    ctx.globalCompositeOperation = 'multiply';
    drawStroke(ctx, el, colorCss);
    ctx.restore();
    return;
  }
  drawStroke(ctx, el, colorCss);
}

/** Kuantisasi skala efektif (zoom * dpr) ke tingkat resolusi ubin [0.25, 0.5, 1, 2, 4]. */
export function quantizeTileScale(effectiveScale: number): number {
  if (!(effectiveScale > 0)) return 1;
  const pow = Math.pow(2, Math.ceil(Math.log2(effectiveScale)));
  return Math.min(MAX_TILE_SCALE, Math.max(0.25, pow));
}

export function tileBounds(tx: number, ty: number, tileSize = TILE_SIZE): Rect {
  const left = tx * tileSize;
  const top = ty * tileSize;
  return { left, top, right: left + tileSize, bottom: top + tileSize };
}

export function tileRangeForRect(
  rect: Rect,
  tileSize = TILE_SIZE,
): { minTx: number; maxTx: number; minTy: number; maxTy: number } {
  return {
    minTx: Math.floor(rect.left / tileSize),
    maxTx: Math.floor(rect.right / tileSize),
    minTy: Math.floor(rect.top / tileSize),
    maxTy: Math.floor(rect.bottom / tileSize),
  };
}

interface CachedTile {
  key: string;
  tx: number;
  ty: number;
  scale: number;
  surface: TileSurface;
}

/**
 * Cache bitmap per ubin dunia (LRU) untuk lapisan elemen tersimpan.
 * Ubin kosong tidak dialokasikan; ubin hanya diinvalidasi saat data di daerahnya berubah atau skala ubin berubah.
 */
export class TileCache {
  private readonly tileSize: number;
  private readonly maxTiles: number;
  private readonly createSurface: (width: number, height: number) => TileSurface;
  private readonly cache = new Map<string, CachedTile>();
  private currentScale = 1;

  constructor(options: TileCacheOptions = {}) {
    this.tileSize = options.tileSize ?? TILE_SIZE;
    this.maxTiles = options.maxTiles ?? DEFAULT_MAX_TILES;
    this.createSurface =
      options.createSurface ??
      ((width, height) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
      });
  }

  get size(): number {
    return this.cache.size;
  }

  clear(): void {
    this.cache.clear();
  }

  /** Invalidasi hanya ubin yang bersinggungan dengan kotak dunia `rect`. */
  invalidateRect(rect: Rect): void {
    const { minTx, maxTx, minTy, maxTy } = tileRangeForRect(rect, this.tileSize);
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      for (let ty = minTy; ty <= maxTy; ty += 1) {
        this.cache.delete(this.keyFor(tx, ty));
      }
    }
  }

  private keyFor(tx: number, ty: number): string {
    return `${tx},${ty}`;
  }

  private getOrRenderTile(
    tx: number,
    ty: number,
    scale: number,
    tileElements: readonly BoardElement[],
    colors: PenColorMap,
  ): TileSurface | null {
    if (tileElements.length === 0) {
      this.cache.delete(this.keyFor(tx, ty));
      return null;
    }

    const bounds = tileBounds(tx, ty, this.tileSize);
    const key = this.keyFor(tx, ty);
    const existing = this.cache.get(key);
    if (existing && existing.scale === scale) {
      this.cache.delete(key);
      this.cache.set(key, existing);
      return existing.surface;
    }

    const pxSize = Math.max(1, Math.round(this.tileSize * scale));
    const surface = this.createSurface(pxSize, pxSize);
    const tileCtx = surface.getContext('2d');
    if (!tileCtx) return null;

    tileCtx.setTransform(1, 0, 0, 1, 0, 0);
    tileCtx.clearRect(0, 0, pxSize, pxSize);
    tileCtx.setTransform(scale, 0, 0, scale, -bounds.left * scale || 0, -bounds.top * scale || 0);
    for (const el of tileElements) {
      drawBoardElement(tileCtx, el, colors);
    }

    if (this.cache.size >= this.maxTiles) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
    this.cache.set(key, { key, tx, ty, scale, surface });
    return surface;
  }

  /**
   * Gambar semua elemen yang terlihat ke konteks kanvas tersimpan dengan culling dan cache ubin.
   * Pada zoom sangat tinggi (> MAX_TILE_SCALE), menggambar langsung vektor elemen agar tetap tajam.
   */
  render(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    viewportWidth: number,
    viewportHeight: number,
    dpr: number,
    elements: readonly BoardElement[],
    colors: PenColorMap,
    hiddenIds?: ReadonlySet<string>,
  ): void {
    const effectiveScale = camera.zoom * dpr;
    const visibleRect = visibleWorldRect(camera, viewportWidth, viewportHeight);

    if (effectiveScale > MAX_TILE_SCALE) {
      const visibleElements = cullElements(elements, visibleRect, hiddenIds);
      for (const el of visibleElements) {
        drawBoardElement(ctx, el, colors);
      }
      return;
    }

    const scale = quantizeTileScale(effectiveScale);
    if (scale !== this.currentScale) {
      this.cache.clear();
      this.currentScale = scale;
    }

    const { minTx, maxTx, minTy, maxTy } = tileRangeForRect(visibleRect, this.tileSize);
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      for (let ty = minTy; ty <= maxTy; ty += 1) {
        const bounds = tileBounds(tx, ty, this.tileSize);
        const tileElements = cullElements(elements, bounds, hiddenIds);
        if (tileElements.length === 0) continue;

        const surface = this.getOrRenderTile(tx, ty, scale, tileElements, colors);
        if (surface) {
          ctx.drawImage(
            surface as unknown as CanvasImageSource,
            bounds.left,
            bounds.top,
            this.tileSize,
            this.tileSize,
          );
        } else {
          for (const el of tileElements) {
            drawBoardElement(ctx, el, colors);
          }
        }
      }
    }
  }
}
