import type { GraphViewBox, ParsedCurve } from './types';

export type KeyPointKind = 'root' | 'vertex' | 'yint' | 'intersect';

export interface GraphKeyPoint {
  kind: KeyPointKind;
  x: number;
  y: number;
  curveIndex: number;
}

const SAMPLES = 600;
const MAX_KEY_POINTS = 24;
const finite = (n: number): boolean => Number.isFinite(n);

export function formatGraphNumber(n: number): string {
  const clean = Math.abs(n) < 1e-9 ? 0 : Number(n.toFixed(2));
  if (clean < 0) return `−${Math.abs(clean)}`;
  return String(clean);
}

export function formatCoordLabel(x: number, y: number): string {
  return `(${formatGraphNumber(x)}, ${formatGraphNumber(y)})`;
}

function bisect(f: (x: number) => number, a: number, b: number): number {
  let fa = f(a);
  for (let i = 0; i < 60; i += 1) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (!finite(fm)) break;
    if (fm === 0) return m;
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else {
      b = m;
    }
  }
  return (a + b) / 2;
}

export function findRoots(f: (x: number) => number, a: number, b: number, tol: number, n = SAMPLES): number[] {
  const h = (b - a) / n;
  const roots: number[] = [];
  const add = (x: number) => {
    if (roots.length === 0 || Math.abs(x - roots[roots.length - 1]) > h * 0.5) roots.push(x);
  };
  let px = a;
  let py = f(a);
  let zeros = 0;
  for (let i = 1; i <= n; i += 1) {
    const x = a + i * h;
    const y = f(x);
    if (finite(py) && py === 0) {
      zeros += 1;
      add(px);
    } else if (finite(py) && finite(y) && py * y < 0) {
      const r = bisect(f, px, x);
      const fr = f(r);
      if (finite(fr) && Math.abs(fr) <= tol) add(r);
    }
    px = x;
    py = y;
  }
  if (py === 0) {
    zeros += 1;
    add(px);
  }
  return zeros > n / 2 ? [] : roots;
}

export function findExtrema(f: (x: number) => number, a: number, b: number, n = SAMPLES): { x: number; y: number }[] {
  const h = (b - a) / n;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i += 1) {
    const x = a + i * h;
    xs.push(x);
    ys.push(f(x));
  }
  const out: { x: number; y: number }[] = [];
  let last = 0;
  for (let i = 1; i <= n; i += 1) {
    const d = ys[i] - ys[i - 1];
    if (!finite(d)) {
      last = 0;
      continue;
    }
    const s = Math.abs(d) <= 1e-12 * Math.max(1, Math.abs(ys[i])) ? 0 : Math.sign(d);
    if (s === 0) continue;
    if (last !== 0 && s !== last) {
      const sign = last > 0 ? 1 : -1;
      const g = (x: number) => sign * f(x);
      let lo = xs[Math.max(i - 2, 0)];
      let hi = xs[i];
      const phi = (Math.sqrt(5) - 1) / 2;
      let c = hi - phi * (hi - lo);
      let e = lo + phi * (hi - lo);
      let gc = g(c);
      let ge = g(e);
      for (let k = 0; k < 50; k += 1) {
        if (gc > ge) {
          hi = e;
          e = c;
          ge = gc;
          c = hi - phi * (hi - lo);
          gc = g(c);
        } else {
          lo = c;
          c = e;
          gc = ge;
          e = lo + phi * (hi - lo);
          ge = g(e);
        }
      }
      const x = (lo + hi) / 2;
      const y = f(x);
      if (finite(y)) out.push({ x, y });
    }
    last = s;
  }
  return out;
}

/** Satu penanda per posisi: titik potong sumbu y dan puncak bisa jatuh di titik yang sama. */
export function uniqueByPosition<T extends { x: number; y: number }>(points: readonly T[]): T[] {
  const out: T[] = [];
  for (const pt of points) {
    if (!out.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 1e-4)) out.push(pt);
  }
  return out;
}

export const KEY_POINT_LABELS: Record<KeyPointKind, string> = {
  root: 'Titik potong x',
  yint: 'Titik potong y',
  vertex: 'Puncak',
  intersect: 'Titik potong kurva',
};

/** Hitung titik penting (akar, puncak, titik potong sumbu y, titik potong antar kurva) pada area terlihat. */
export function findKeyPoints(
  curves: readonly ParsedCurve[],
  box: GraphViewBox,
  params: Record<string, number>,
): GraphKeyPoint[] {
  const out: GraphKeyPoint[] = [];
  const tol = Math.max(1, box.ymax - box.ymin) * 0.1;

  const pushUnique = (pt: GraphKeyPoint) => {
    if (out.length >= MAX_KEY_POINTS) return;
    if (!finite(pt.x) || !finite(pt.y)) return;
    if (pt.x < box.xmin || pt.x > box.xmax || pt.y < box.ymin || pt.y > box.ymax) return;
    const duplicate = out.some((p) => p.kind === pt.kind && Math.hypot(p.x - pt.x, p.y - pt.y) < 1e-4);
    if (!duplicate) out.push(pt);
  };

  for (let i = 0; i < curves.length; i += 1) {
    const c = curves[i];
    if (c.kind === 'function') {
      const f = (x: number) => c.fn(x, params);
      for (const r of findRoots(f, box.xmin, box.xmax, tol)) {
        pushUnique({ kind: 'root', x: r, y: 0, curveIndex: i });
      }
      if (box.xmin <= 0 && box.xmax >= 0) {
        const y0 = f(0);
        if (finite(y0)) pushUnique({ kind: 'yint', x: 0, y: y0, curveIndex: i });
      }
      for (const ex of findExtrema(f, box.xmin, box.xmax)) {
        pushUnique({ kind: 'vertex', x: ex.x, y: ex.y, curveIndex: i });
      }
    } else if (c.kind === 'vertical') {
      const xv = c.xValue(params);
      if (finite(xv)) pushUnique({ kind: 'root', x: xv, y: 0, curveIndex: i });
    }
  }

  for (let i = 0; i < curves.length; i += 1) {
    for (let j = i + 1; j < curves.length; j += 1) {
      const a = curves[i];
      const b = curves[j];
      if (a.kind === 'function' && b.kind === 'function') {
        const diff = (x: number) => a.fn(x, params) - b.fn(x, params);
        for (const x of findRoots(diff, box.xmin, box.xmax, tol)) {
          const y = a.fn(x, params);
          pushUnique({ kind: 'intersect', x, y, curveIndex: i });
        }
      }
    }
  }

  return out;
}

export interface TangentResult {
  x0: number;
  y0: number;
  slope: number;
  equation: string;
}

const snap = (v: number) => (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : v);
const round3 = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};

export function tangentAt(fn: (x: number) => number, x0: number): TangentResult | null {
  if (!finite(x0)) return null;
  const y0 = fn(x0);
  if (!finite(y0)) return null;

  const h = 1e-3 * (1 + Math.abs(x0));
  const p1 = fn(x0 + h);
  const m1 = fn(x0 - h);
  const p2 = fn(x0 + 2 * h);
  const m2 = fn(x0 - 2 * h);
  if (![p1, m1, p2, m2].every(finite)) return null;

  const rawSlope = (-p2 + 8 * p1 - 8 * m1 + m2) / (12 * h);
  if (!finite(rawSlope)) return null;

  const s = 1e-5 * (1 + Math.abs(x0));
  const right = fn(x0 + s);
  const left = fn(x0 - s);
  if (!finite(right) || !finite(left)) return null;
  const room = 1 + Math.abs(rawSlope);
  if (Math.abs((right - y0) / s - (y0 - left) / s) > 0.05 * room) return null;

  const slope = snap(rawSlope);
  const m = round3(slope);
  const c = round3(y0 - slope * x0);
  const mText = m === 0 ? '' : m === 1 ? 'x' : m === -1 ? '−x' : `${formatGraphNumber(m)}x`;
  const equation =
    mText === ''
      ? `y = ${formatGraphNumber(c)}`
      : c === 0
        ? `y = ${mText}`
        : `y = ${mText} ${c < 0 ? '−' : '+'} ${formatGraphNumber(Math.abs(c))}`;

  return { x0, y0, slope, equation };
}

/** Integral tentu numerik (Simpson adaptif) untuk fitur Luas. */
export function integrate(fn: (x: number) => number, a: number, b: number): number | null {
  if (!finite(a) || !finite(b)) return null;
  if (a === b) return 0;
  const sign = a > b ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  for (let i = 0; i <= 40; i += 1) {
    const y = fn(lo + ((hi - lo) * i) / 40);
    if (!finite(y) || Math.abs(y) > 1e7) return null;
  }

  let evals = 0;
  const simpson = (x0: number, x1: number, f0: number, fm: number, f1: number) =>
    ((x1 - x0) / 6) * (f0 + 4 * fm + f1);

  const refine = (
    x0: number,
    x1: number,
    f0: number,
    fm: number,
    f1: number,
    whole: number,
    eps: number,
    depth: number,
  ): number => {
    evals += 2;
    if (evals > 15000) return whole;
    const mid = (x0 + x1) / 2;
    const fl = fn((x0 + mid) / 2);
    const fr = fn((mid + x1) / 2);
    if (!finite(fl) || !finite(fr)) return NaN;
    const left = simpson(x0, mid, f0, fl, fm);
    const right = simpson(mid, x1, fm, fr, f1);
    const diff = left + right - whole;
    if (depth <= 0 || Math.abs(diff) <= 15 * eps) return left + right + diff / 15;
    return (
      refine(x0, mid, f0, fl, fm, left, eps / 2, depth - 1) +
      refine(mid, x1, fm, fr, f1, right, eps / 2, depth - 1)
    );
  };

  const panels = 12;
  const step = (hi - lo) / panels;
  let sum = 0;
  for (let i = 0; i < panels; i += 1) {
    const x0 = lo + i * step;
    const x1 = x0 + step;
    const f0 = fn(x0);
    const fm = fn((x0 + x1) / 2);
    const f1 = fn(x1);
    if (!finite(f0) || !finite(fm) || !finite(f1)) return null;
    const whole = simpson(x0, x1, f0, fm, f1);
    const part = refine(x0, x1, f0, fm, f1, whole, 1e-8 / panels, 12);
    if (!finite(part)) return null;
    sum += part;
  }
  return round3(sign * sum);
}
