import { describe, expect, it, vi } from 'vitest';
import {
  buildStrokeOutline,
  computeOutlineBounds,
  decimateMinStep,
  drawStroke,
  getStrokeGeometry,
  isFarEnough,
  svgPathFromOutline,
} from './contour';
import type { StrokeData } from './types';

describe('decimateMinStep & isFarEnough', () => {
  it('mempertahankan titik pertama dan membuang titik di bawah minStepPx', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 0.2, y: 0.2 },
      { x: 0.4, y: 0.1 },
      { x: 1, y: 0 },
      { x: 1.1, y: 0.1 },
      { x: 3, y: 4 },
    ];
    expect(decimateMinStep(pts, 0.5)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 3, y: 4 },
    ]);
  });

  it('isFarEnough mengembalikan true bila prev kosong atau minStepPx <= 0', () => {
    expect(isFarEnough(undefined, { x: 0, y: 0 }, 2)).toBe(true);
    expect(isFarEnough({ x: 0, y: 0 }, { x: 0, y: 0 }, 0)).toBe(true);
    expect(isFarEnough({ x: 0, y: 0 }, { x: 0.3, y: 0.3 }, 0.5)).toBe(false);
    expect(isFarEnough({ x: 0, y: 0 }, { x: 0.5, y: 0 }, 0.5)).toBe(true);
  });
});

describe('buildStrokeOutline & svgPathFromOutline', () => {
  it('menghasilkan kontur dan path SVG tertutup yang deterministik', () => {
    const points = [
      { x: 0, y: 0, pressure: 0.5 },
      { x: 10, y: 5, pressure: 0.6 },
      { x: 25, y: 12, pressure: 0.7 },
      { x: 40, y: 15, pressure: 0.5 },
    ];
    const options = { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false };
    const outline1 = buildStrokeOutline(points, 6, options, true);
    const outline2 = buildStrokeOutline(points, 6, options, true);
    expect(outline1.length).toBeGreaterThan(4);
    expect(outline1).toEqual(outline2);

    const d = svgPathFromOutline(outline1);
    expect(d.startsWith('M')).toBe(true);
    expect(d).toContain(' Q');
    expect(d).not.toContain(' T');
    expect(d.endsWith('Z')).toBe(true);
  });

  it('titik kosong menghasilkan kontur kosong dan path kosong', () => {
    expect(buildStrokeOutline([], 6, { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false })).toEqual(
      [],
    );
    expect(svgPathFromOutline([])).toBe('');
  });
});

describe('computeOutlineBounds', () => {
  it('menghitung kotak batas dengan padding', () => {
    expect(
      computeOutlineBounds(
        [
          [10, 20],
          [30, 5],
          [15, 40],
        ],
        [],
        2,
      ),
    ).toEqual({ left: 8, top: 3, right: 32, bottom: 42 });
  });
});

describe('getStrokeGeometry & drawStroke', () => {
  const sampleStroke: StrokeData = {
    id: 's-1',
    version: 1,
    anchor: null,
    color: 'hitam',
    size: 6,
    points: [
      { x: 0, y: 0, pressure: 0.5, t: 0 },
      { x: 20, y: 10, pressure: 0.6, t: 16 },
      { x: 40, y: 20, pressure: 0.5, t: 32 },
    ],
    options: { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false },
    bounds: { left: -5, top: -5, right: 45, bottom: 25 },
  };

  it('meng-cache geometri untuk objek goresan yang sama', () => {
    const g1 = getStrokeGeometry(sampleStroke);
    const g2 = getStrokeGeometry(sampleStroke);
    expect(g1).toBe(g2);
  });

  it('memakai Path2D bila tersedia dan jatuh balik ke fill tanpa Path2D', () => {
    class FakePath2D {
      d: string;
      constructor(d: string) {
        this.d = d;
      }
    }
    vi.stubGlobal('Path2D', FakePath2D);
    const strokeWithPath: StrokeData = { ...sampleStroke, id: 's-path2d' };
    const ctx = {
      fillStyle: '',
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    drawStroke(ctx, strokeWithPath, '#1c1c28');
    expect(ctx.fill).toHaveBeenCalledTimes(1);
    expect((ctx.fill as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBeInstanceOf(FakePath2D);

    vi.stubGlobal('Path2D', undefined);
    const strokeFallback: StrokeData = { ...sampleStroke, id: 's-fallback' };
    drawStroke(ctx, strokeFallback, '#1c1c28');
    expect(ctx.beginPath).toHaveBeenCalledTimes(1);
    expect(ctx.quadraticCurveTo).toHaveBeenCalled();
    expect(ctx.fill).toHaveBeenCalledTimes(2);
  });
});
