import { describe, expect, it, vi } from 'vitest';
import type { StrokeData } from '../ink/types';
import {
  TILE_SIZE,
  TileCache,
  cullStrokes,
  quantizeTileScale,
  rectsIntersect,
  tileRangeForRect,
  type PenColorMap,
  type TileSurface,
} from './tiles';

const COLORS: PenColorMap = {
  hitam: 'black',
  ungu: 'purple',
  biru: 'blue',
  merah: 'red',
  hijau: 'green',
  oranye: 'orange',
};

function makeStroke(id: string, x: number, y: number): StrokeData {
  return {
    id,
    version: 1,
    anchor: null,
    color: 'hitam',
    size: 6,
    points: [
      { x, y, pressure: 0.5, t: 0 },
      { x: x + 20, y: y + 10, pressure: 0.5, t: 16 },
    ],
    options: { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false },
    bounds: { left: x - 4, top: y - 4, right: x + 24, bottom: y + 14 },
  };
}

function makeFakeSurfaceFactory() {
  const created: { width: number; height: number; ctx: Record<string, unknown> }[] = [];
  const createSurface = (width: number, height: number): TileSurface => {
    const ctx = {
      fillStyle: '',
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
    };
    created.push({ width, height, ctx });
    return {
      width,
      height,
      getContext: () => ctx as unknown as CanvasRenderingContext2D,
    };
  };
  return { created, createSurface };
}

describe('cullStrokes & rectsIntersect', () => {
  it('menyaring goresan di luar viewport', () => {
    const inside = makeStroke('in', 50, 50);
    const outside = makeStroke('out', 2000, 2000);
    expect(cullStrokes([inside, outside], { left: 0, top: 0, right: 300, bottom: 300 })).toEqual([inside]);
    expect(rectsIntersect({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 20, top: 0, right: 30, bottom: 10 })).toBe(
      false,
    );
  });
});

describe('quantizeTileScale & tileRangeForRect', () => {
  it('mengkuantisasi skala ubin ke kelipatan dua yang aman', () => {
    expect(quantizeTileScale(0.1)).toBe(0.25);
    expect(quantizeTileScale(1)).toBe(1);
    expect(quantizeTileScale(1.3)).toBe(2);
    expect(quantizeTileScale(3)).toBe(4);
    expect(quantizeTileScale(8)).toBe(4);
  });

  it('menghitung rentang indeks ubin untuk kotak dunia', () => {
    expect(tileRangeForRect({ left: -10, top: 0, right: TILE_SIZE + 5, bottom: 100 })).toEqual({
      minTx: -1,
      maxTx: 1,
      minTy: 0,
      maxTy: 0,
    });
  });
});

describe('TileCache', () => {
  it('hanya mengalokasikan ubin yang berisi goresan dan memakai ulang cache saat pan', () => {
    const { created, createSurface } = makeFakeSurfaceFactory();
    const cache = new TileCache({ createSurface });
    const mainCtx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const strokes = [makeStroke('s1', 50, 50)];

    cache.render(mainCtx, { x: 0, y: 0, zoom: 1 }, 800, 600, 1, strokes, COLORS);
    expect(cache.size).toBe(1);
    expect(created).toHaveLength(1);
    expect(mainCtx.drawImage).toHaveBeenCalledTimes(1);

    // Geser sedikit pada zoom sama: tidak merender ubin baru
    cache.render(mainCtx, { x: 20, y: 10, zoom: 1 }, 800, 600, 1, strokes, COLORS);
    expect(created).toHaveLength(1);
    expect(mainCtx.drawImage).toHaveBeenCalledTimes(2);
  });

  it('invalidateRect hanya membuang ubin yang bersinggungan dengan goresan baru', () => {
    const { created, createSurface } = makeFakeSurfaceFactory();
    const cache = new TileCache({ createSurface });
    const mainCtx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const s1 = makeStroke('s1', 50, 50); // ubin (0, 0)
    const s2 = makeStroke('s2', 600, 50); // ubin (1, 0)

    cache.render(mainCtx, { x: 0, y: 0, zoom: 1 }, 1000, 400, 1, [s1, s2], COLORS);
    expect(cache.size).toBe(2);
    expect(created).toHaveLength(2);

    const s3 = makeStroke('s3', 70, 80); // hanya di ubin (0, 0)
    cache.invalidateRect(s3.bounds);
    expect(cache.size).toBe(1);

    cache.render(mainCtx, { x: 0, y: 0, zoom: 1 }, 1000, 400, 1, [s1, s2, s3], COLORS);
    // Hanya ubin (0, 0) yang dirender ulang (total 3 ubin dibuat, bukan 4)
    expect(created).toHaveLength(3);
  });

  it('membuang ubin terlama saat melebihi maxTiles (LRU)', () => {
    const { createSurface } = makeFakeSurfaceFactory();
    const cache = new TileCache({ maxTiles: 2, createSurface });
    const mainCtx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const strokes = [makeStroke('a', 10, 10), makeStroke('b', 600, 10), makeStroke('c', 1200, 10)];

    cache.render(mainCtx, { x: 0, y: 0, zoom: 1 }, 1600, 200, 1, strokes, COLORS);
    expect(cache.size).toBe(2);
  });
});
