import { describe, expect, it } from 'vitest';
import type { FormulaElement } from '../doc/types';
import type { StrokeData } from '../ink/types';
import {
  elementSamplePoints,
  expandWithGroups,
  hitTestElement,
  pointInPolygon,
  selectElementsInLasso,
} from './hitTest';
import { snapAngle } from './selection';
import { resolveBoardShortcut } from './shortcuts';
import { rotatedBoxBounds, rotateElement } from './transform';

function formula(id: string, x: number, y: number, groupId: string | null = null): FormulaElement {
  return {
    kind: 'formula',
    id,
    version: 1,
    anchor: null,
    groupId,
    latex: 'x^2',
    color: 'hitam',
    fontSize: 28,
    x,
    y,
    width: 100,
    height: 40,
    rotation: 0,
    bounds: { left: x, top: y, right: x + 100, bottom: y + 40 },
  };
}

function stroke(id: string, pts: [number, number][]): StrokeData {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return {
    id,
    kind: 'stroke',
    version: 1,
    anchor: null,
    size: 2,
    points: pts.map(([x, y]) => ({ x, y, pressure: 0.5, t: 0 })),
    bounds: { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) },
  } as unknown as StrokeData;
}

const square = (l: number, t: number, r: number, b: number) => [
  { x: l, y: t },
  { x: r, y: t },
  { x: r, y: b },
  { x: l, y: b },
];

describe('lasso', () => {
  it('pointInPolygon memisahkan titik dalam dan luar, termasuk bentuk cekung', () => {
    const poly = square(0, 0, 10, 10);
    expect(pointInPolygon({ x: 5, y: 5 }, poly)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, poly)).toBe(false);
    const u = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 6, y: 10 },
      { x: 6, y: 4 },
      { x: 4, y: 4 },
      { x: 4, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(pointInPolygon({ x: 5, y: 8 }, u)).toBe(false);
    expect(pointInPolygon({ x: 5, y: 2 }, u)).toBe(true);
  });

  it('memilih satu rumus di tengah tulisan padat tanpa membawa tetangganya', () => {
    const a = formula('a', 0, 0);
    const b = formula('b', 0, 50);
    const c = formula('c', 0, 100);
    const lasso = square(-5, 45, 105, 95);
    expect(selectElementsInLasso([a, b, c], lasso).map((e) => e.id)).toEqual(['b']);
  });

  it('goresan hanya terpilih bila sebagian besar titiknya terlingkar', () => {
    const inside = stroke('in', [[10, 10], [20, 20], [30, 30], [40, 40]]);
    const mostlyOut = stroke('out', [[10, 10], [200, 200], [210, 210], [220, 220]]);
    const picked = selectElementsInLasso([inside, mostlyOut], square(0, 0, 50, 50));
    expect(picked.map((e) => e.id)).toEqual(['in']);
  });

  it('lasso kurang dari tiga titik tidak memilih apa pun', () => {
    expect(selectElementsInLasso([formula('a', 0, 0)], [{ x: 0, y: 0 }, { x: 9, y: 9 }])).toEqual([]);
  });

  it('titik contoh bentuk garis dan kotak', () => {
    expect(elementSamplePoints(formula('a', 0, 0))).toHaveLength(5);
  });
});

describe('grup', () => {
  it('expandWithGroups membawa semua anggota grup dan menjaga urutan dokumen', () => {
    const els = [formula('a', 0, 0, 'g1'), formula('b', 0, 50), formula('c', 0, 100, 'g1')];
    expect(expandWithGroups(els, [els[2]]).map((e) => e.id)).toEqual(['a', 'c']);
    expect(expandWithGroups(els, [els[1]]).map((e) => e.id)).toEqual(['b']);
  });
});

describe('putar kotak (gambar, rumus, video)', () => {
  it('kotak batas mengikuti sudut putar', () => {
    const b = rotatedBoxBounds(0, 0, 100, 40, Math.PI / 2);
    expect(b.left).toBeCloseTo(30);
    expect(b.right).toBeCloseTo(70);
    expect(b.top).toBeCloseTo(-30);
    expect(b.bottom).toBeCloseTo(70);
  });

  it('rotateElement 90 derajat menukar lebar dan tinggi kotak batas', () => {
    const f = formula('a', 0, 0);
    const r = rotateElement(f, { x: 50, y: 20 }, Math.PI / 2) as FormulaElement;
    expect(r.rotation).toBeCloseTo(Math.PI / 2);
    expect(r.bounds.right - r.bounds.left).toBeCloseTo(40);
    expect(r.bounds.bottom - r.bounds.top).toBeCloseTo(100);
  });

  it('uji sentuh memakai kotak yang sudah diputar', () => {
    const f = formula('a', 0, 0);
    const r = rotateElement(f, { x: 50, y: 20 }, Math.PI / 2) as FormulaElement;
    // Setelah putar 90°, kotak berdiri: titik (50, 60) kena, (90, 20) tidak.
    expect(hitTestElement(r, { x: 50, y: 60 }, 0)).toBe(true);
    expect(hitTestElement(r, { x: 90, y: 20 }, 0)).toBe(false);
  });

  it('snapAngle membulatkan ke kelipatan 15 derajat', () => {
    expect(snapAngle((20 * Math.PI) / 180)).toBeCloseTo((15 * Math.PI) / 180);
    expect(snapAngle((40 * Math.PI) / 180)).toBeCloseTo((45 * Math.PI) / 180);
  });
});

describe('pintasan lasso, grup, putar', () => {
  it('Q memilih lasso, Ctrl+G mengelompokkan, Ctrl+Shift+G melepas, R memutar', () => {
    expect(resolveBoardShortcut({ key: 'q' }, 'windows')).toEqual({ type: 'tool', tool: 'lasso' });
    expect(resolveBoardShortcut({ key: 'g', ctrlKey: true }, 'windows')).toEqual({ type: 'group' });
    expect(resolveBoardShortcut({ key: 'g', ctrlKey: true, shiftKey: true }, 'windows')).toEqual({ type: 'ungroup' });
    expect(resolveBoardShortcut({ key: 'r' }, 'windows')).toEqual({ type: 'rotate', dir: 1 });
    expect(resolveBoardShortcut({ key: 'R', shiftKey: true }, 'windows')).toEqual({ type: 'rotate', dir: -1 });
    // G tanpa Ctrl tetap membuka Grafik
    expect(resolveBoardShortcut({ key: 'g' }, 'windows')).toEqual({ type: 'graph' });
  });
});
