import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, MIN_ZOOM } from './camera';
import { gridPositions, gridStep, visibleWorldRect } from './grid';

describe('gridStep', () => {
  it.each([MIN_ZOOM, 0.25, 0.5, 1, 1.7, 3, 5, MAX_ZOOM])('zoom %f: jarak di layar antara 24 dan 48 piksel', (zoom) => {
    const px = gridStep(zoom) * zoom;
    expect(px).toBeGreaterThanOrEqual(24);
    expect(px).toBeLessThan(48);
  });

  it('zoom tidak valid tidak membuat putaran tak hingga', () => {
    expect(gridStep(0)).toBe(50);
    expect(gridStep(-1)).toBe(50);
    expect(gridStep(Number.NaN)).toBe(50);
  });
});

describe('visibleWorldRect', () => {
  it('zoom 2 melihat setengah lebar dunia', () => {
    expect(visibleWorldRect({ x: 10, y: 20, zoom: 2 }, 400, 200)).toEqual({
      left: 10,
      top: 20,
      right: 210,
      bottom: 120,
    });
  });
});

describe('gridPositions', () => {
  it('semua kelipatan dalam rentang, batas inklusif', () => {
    expect(gridPositions(-20, 100, 50)).toEqual([0, 50, 100]);
  });

  it('rentang tanpa kelipatan memberi larik kosong', () => {
    expect(gridPositions(1, 49, 50)).toEqual([]);
  });

  it('mendukung rentang negatif', () => {
    expect(gridPositions(-120, -40, 50)).toEqual([-100, -50]);
  });
});
