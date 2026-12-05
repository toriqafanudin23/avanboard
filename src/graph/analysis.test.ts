import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW_BOX } from './types';
import { findKeyPoints, integrate, tangentAt, uniqueByPosition } from './analysis';
import { parseEquation } from './parser';
import { DEFAULT_TRANSFORM_STATE, computeTransformPoints } from './transformMath';

describe('analysis (titik penting, garis singgung, luas)', () => {
  it('findKeyPoints menemukan akar, titik potong y, dan puncak y = x^2 - 4', () => {
    const parsed = parseEquation('q1', 'y = x^2 - 4');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const pts = findKeyPoints([parsed.curve], DEFAULT_VIEW_BOX, {});
    const roots = pts.filter((p) => p.kind === 'root').map((p) => Number(p.x.toFixed(2)));
    const vertex = pts.find((p) => p.kind === 'vertex');
    const yint = pts.find((p) => p.kind === 'yint');

    expect(roots).toEqual([-2, 2]);
    expect(vertex?.x).toBeCloseTo(0, 3);
    expect(vertex?.y).toBeCloseTo(-4, 3);
    expect(yint).toMatchObject({ x: 0, y: -4 });
  });

  it('findKeyPoints menemukan titik potong antar dua kurva', () => {
    const p1 = parseEquation('a', 'y = x^2');
    const p2 = parseEquation('b', 'y = 4');
    if (!p1.ok || !p2.ok) throw new Error('parse fail');
    const pts = findKeyPoints([p1.curve, p2.curve], DEFAULT_VIEW_BOX, {});
    const inters = pts.filter((p) => p.kind === 'intersect').map((p) => Number(p.x.toFixed(2)));
    expect(inters).toEqual([-2, 2]);
  });

  it('tangentAt menghitung kemiringan dan persamaan garis singgung y = x^2 - 2x - 3 di x = 2', () => {
    const t = tangentAt((x) => x * x - 2 * x - 3, 2);
    expect(t).not.toBeNull();
    expect(t?.slope).toBe(2);
    expect(t?.equation).toBe('y = 2x − 7');
  });

  it('integrate menghitung luas tentu integral y = x^2 dari 0 sampai 3 = 9', () => {
    expect(integrate((x) => x * x, 0, 3)).toBe(9);
    expect(integrate((x) => x * x, 3, 0)).toBe(-9);
  });
});

describe('transformMath', () => {
  it('rotasi 90 derajat terhadap O(0,0) memetakan (1,1) -> (-1,1) dan (4,1) -> (-1,4)', () => {
    const pts = computeTransformPoints({ ...DEFAULT_TRANSFORM_STATE, kind: 'rotate', angleDeg: 90, progress: 1 });
    expect(pts[0].to).toEqual([-1, 1]);
    expect(pts[1].to).toEqual([-1, 4]);
    expect(pts[2].to).toEqual([-3, 1]);
  });

  it('translasi, refleksi, dan dilatasi menghitung bayangan dengan benar', () => {
    expect(computeTransformPoints({ ...DEFAULT_TRANSFORM_STATE, kind: 'translate', tx: 2, ty: -1 })[0].to).toEqual([
      3, 0,
    ]);
    expect(computeTransformPoints({ ...DEFAULT_TRANSFORM_STATE, kind: 'reflect', mirrorDeg: 0 })[0].to).toEqual([
      1, -1,
    ]);
    expect(computeTransformPoints({ ...DEFAULT_TRANSFORM_STATE, kind: 'dilate', scaleK: 2 })[0].to).toEqual([2, 2]);
  });
});

describe('uniqueByPosition', () => {
  it('menggabungkan titik potong y dan puncak yang jatuh di titik sama', () => {
    const parsed = parseEquation('q1', 'y = x^2 - 4');
    if (!parsed.ok) throw new Error('parse fail');
    const pts = findKeyPoints([parsed.curve], DEFAULT_VIEW_BOX, {});
    expect(pts).toHaveLength(4);
    const unique = uniqueByPosition(pts);
    expect(unique).toHaveLength(3);
  });
});
