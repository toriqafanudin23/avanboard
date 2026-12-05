import { describe, expect, it } from 'vitest';
import { OneEuroFilter1D, OneEuroFilter2D } from './oneEuro';

describe('OneEuroFilter1D', () => {
  it('mengembalikan titik pertama apa adanya', () => {
    const f = new OneEuroFilter1D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    expect(f.filter(120, 10)).toBe(120);
  });

  it('meredam getaran kecil saat gerakan pelan', () => {
    const f = new OneEuroFilter1D({ minCutoff: 2, beta: 0.01, derivCutoff: 1 });
    f.filter(100, 0);
    const out1 = f.filter(102, 16);
    const out2 = f.filter(98, 32);
    expect(Math.abs(out1 - 100)).toBeLessThan(2);
    expect(Math.abs(out2 - 100)).toBeLessThan(2);
  });

  it('mengikuti lebih dekat saat gerakan cepat (beta > 0)', () => {
    const slowBeta = new OneEuroFilter1D({ minCutoff: 1, beta: 0, derivCutoff: 1 });
    const fastBeta = new OneEuroFilter1D({ minCutoff: 1, beta: 0.1, derivCutoff: 1 });
    slowBeta.filter(0, 0);
    fastBeta.filter(0, 0);

    const outSlow = slowBeta.filter(200, 16);
    const outFast = fastBeta.filter(200, 16);
    expect(outFast).toBeGreaterThan(outSlow);
  });

  it('stempel waktu sama dijepit ke MIN_DT_SEC dan stempel waktu mundur tidak menghasilkan NaN', () => {
    const f = new OneEuroFilter1D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    const first = f.filter(50, 100);
    const sameTs = f.filter(60, 100);
    expect(Number.isFinite(sameTs)).toBe(true);
    expect(sameTs).toBeGreaterThan(first);
    expect(f.filter(70, 90)).toBe(sameTs);
  });

  it('clone menghasilkan cabang filter independen dengan keluaran identik', () => {
    const f = new OneEuroFilter1D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    f.filter(10, 0);
    f.filter(20, 16);

    const copy = f.clone();
    expect(copy.filter(45, 32)).toBe(f.filter(45, 32));
    // Maju di clone saja tidak mengubah filter asli
    copy.filter(999, 48);
    expect(f.filter(30, 48)).toBeLessThan(100);
  });
});

describe('OneEuroFilter2D', () => {
  it('menyaring X dan Y secara deterministik dan mendukung clone', () => {
    const f = new OneEuroFilter2D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    expect(f.filter(10, 20, 0)).toEqual({ x: 10, y: 20 });
    const p1 = f.filter(30, 60, 16);
    const clone = f.clone();
    expect(clone.filter(50, 90, 32)).toEqual(f.filter(50, 90, 32));
    expect(p1.x).toBeGreaterThan(10);
    expect(p1.y).toBeGreaterThan(20);
  });

  it('garis miring 45 derajat disaring sama kuat di X dan Y (isotropik)', () => {
    const f = new OneEuroFilter2D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    f.filter(0, 0, 0);
    let out = { x: 0, y: 0 };
    for (let i = 1; i <= 20; i += 1) out = f.filter(i * 5, i * 5, i * 8);
    expect(out.x).toBeCloseTo(out.y, 6);
  });

  it('stempel waktu mundur mengembalikan titik halus terakhir', () => {
    const f = new OneEuroFilter2D({ minCutoff: 4, beta: 0.03, derivCutoff: 1 });
    f.filter(0, 0, 100);
    const p = f.filter(10, 10, 116);
    expect(f.filter(50, 50, 90)).toEqual(p);
  });
});
