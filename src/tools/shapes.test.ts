import { describe, expect, it } from 'vitest';
import { createFakeContext } from '../test/fakeCanvas';
import { recognizeShape } from './shapeRecognizer';
import { constrainShapeEnd, createShapeElement, drawShapeElement } from './shapes';
import { cloneElement, rotateElement, scaleElement, translateElement, unionBounds } from './transform';

describe('shapes', () => {
  it('createShapeElement menghitung bounds untuk garis, panah, dan persegi terputar', () => {
    const line = createShapeElement({
      id: 'sh-1',
      shape: 'line',
      color: 'hitam',
      size: 6,
      x1: 10,
      y1: 20,
      x2: 110,
      y2: 70,
    });
    expect(line.bounds).toEqual({ left: 7, top: 17, right: 113, bottom: 73 });

    const rotatedRect = createShapeElement({
      id: 'sh-2',
      shape: 'rect',
      color: 'biru',
      size: 4,
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 40,
      rotation: Math.PI / 2,
    });
    expect(rotatedRect.bounds.right - rotatedRect.bounds.left).toBeCloseTo(44, 6);
    expect(rotatedRect.bounds.bottom - rotatedRect.bounds.top).toBeCloseTo(104, 6);
  });

  it('constrainShapeEnd mengunci rasio 1:1 dan sudut 45 derajat saat Shift ditekan', () => {
    const sq = constrainShapeEnd('rect', { x: 0, y: 0 }, { x: 40, y: 90 }, true);
    expect(sq).toEqual({ x: 90, y: 90 });

    const diag = constrainShapeEnd('line', { x: 0, y: 0 }, { x: 100, y: 5 }, true);
    expect(diag.x).toBeCloseTo(Math.hypot(100, 5), 5);
    expect(diag.y).toBeCloseTo(0, 5);
  });

  it('drawShapeElement menggambar panah, persegi, segitiga, dan lingkaran ke Canvas 2D', () => {
    const ctx = Object.assign(createFakeContext(), {
      save: () => undefined,
      restore: () => undefined,
      translate: () => undefined,
      rotate: () => undefined,
      ellipse: () => undefined,
    }) as unknown as CanvasRenderingContext2D;

    for (const shape of ['line', 'arrow', 'rect', 'triangle', 'circle'] as const) {
      drawShapeElement(
        ctx,
        createShapeElement({ id: shape, shape, color: 'merah', size: 6, x1: 0, y1: 0, x2: 80, y2: 50 }),
        'red',
      );
    }
    expect(ctx.stroke).toHaveBeenCalled();
  });
});

describe('recognizeShape (luruskan otomatis)', () => {
  it('mengenali garis lurus dari goresan agak bergetar', () => {
    const pts = Array.from({ length: 12 }, (_, i) => ({
      x: i * 15,
      y: i * 5 + (i % 2 === 0 ? 1.5 : -1.5),
    }));
    const rec = recognizeShape(pts);
    expect(rec?.shape).toBe('line');
  });

  it('mengenali lingkaran tertutup', () => {
    const pts = Array.from({ length: 37 }, (_, i) => {
      const a = (i / 36) * Math.PI * 2;
      return { x: 100 + Math.cos(a) * 50, y: 100 + Math.sin(a) * 50 };
    });
    const rec = recognizeShape(pts);
    expect(rec?.shape).toBe('circle');
  });

  it('mengenali segitiga tertutup', () => {
    const corners = [
      { x: 50, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 50, y: 0 },
    ];
    const pts: { x: number; y: number }[] = [];
    for (let s = 0; s < 3; s += 1) {
      for (let k = 0; k < 8; k += 1) {
        const t = k / 8;
        pts.push({
          x: corners[s].x + (corners[s + 1].x - corners[s].x) * t,
          y: corners[s].y + (corners[s + 1].y - corners[s].y) * t,
        });
      }
    }
    pts.push(corners[3]);
    expect(recognizeShape(pts)?.shape).toBe('triangle');
  });

  it('mengenali persegi tertutup', () => {
    const corners = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
      { x: 0, y: 80 },
      { x: 0, y: 0 },
    ];
    const pts: { x: number; y: number }[] = [];
    for (let s = 0; s < 4; s += 1) {
      for (let k = 0; k < 6; k += 1) {
        const t = k / 6;
        pts.push({
          x: corners[s].x + (corners[s + 1].x - corners[s].x) * t,
          y: corners[s].y + (corners[s + 1].y - corners[s].y) * t,
        });
      }
    }
    pts.push(corners[4]);
    expect(recognizeShape(pts)?.shape).toBe('rect');
  });
});

describe('transform', () => {
  it('geser, ubah ukuran, putar, dan salin bentuk serta hitung unionBounds', () => {
    const rect = createShapeElement({
      id: 'r1',
      shape: 'rect',
      color: 'hitam',
      size: 6,
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 50,
    });

    const moved = translateElement(rect, 20, 30);
    expect(moved.kind).toBe('shape');
    if (moved.kind === 'shape') {
      expect([moved.x1, moved.y1, moved.x2, moved.y2]).toEqual([20, 30, 120, 80]);
    }

    const scaled = scaleElement(rect, { x: 0, y: 0 }, 2, 2);
    if (scaled.kind === 'shape') {
      expect([scaled.x2, scaled.y2]).toEqual([200, 100]);
    }

    const rotated = rotateElement(rect, { x: 50, y: 25 }, Math.PI / 2);
    if (rotated.kind === 'shape') {
      expect(rotated.rotation).toBeCloseTo(Math.PI / 2, 6);
    }

    const cloned = cloneElement(rect, 'r2', 10, 15);
    expect(cloned.id).toBe('r2');
    expect(unionBounds([rect, cloned])).toEqual({
      left: -3,
      top: -3,
      right: 113,
      bottom: 68,
    });
  });
});
