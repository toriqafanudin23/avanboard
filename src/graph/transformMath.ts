import type { TransformKind, TransformState } from './types';

export type Pt = readonly [number, number];

export interface Affine2D {
  m: readonly [readonly [number, number], readonly [number, number]];
  t: readonly [number, number];
}

const snap = (n: number): number => {
  const r = Math.round(n * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
};

export function affineOf(state: TransformState): Affine2D {
  switch (state.kind) {
    case 'translate':
      return { m: [[1, 0], [0, 1]], t: [state.tx, state.ty] };
    case 'rotate': {
      const rad = (state.angleDeg * Math.PI) / 180;
      const c = snap(Math.cos(rad));
      const s = snap(Math.sin(rad));
      return { m: [[c, -s], [s, c]], t: [0, 0] };
    }
    case 'reflect': {
      const rad = (2 * state.mirrorDeg * Math.PI) / 180;
      const c = snap(Math.cos(rad));
      const s = snap(Math.sin(rad));
      return { m: [[c, s], [s, -c]], t: [0, 0] };
    }
    case 'dilate': {
      const k = state.scaleK;
      return { m: [[k, 0], [0, k]], t: [0, 0] };
    }
  }
}

export function applyAffine(f: Affine2D, p: Pt): Pt {
  return [
    snap(f.m[0][0] * p[0] + f.m[0][1] * p[1] + f.t[0]),
    snap(f.m[1][0] * p[0] + f.m[1][1] * p[1] + f.t[1]),
  ];
}

export function interpolatePoint(p: Pt, target: Pt, s: number): Pt {
  return [snap(p[0] + (target[0] - p[0]) * s), snap(p[1] + (target[1] - p[1]) * s)];
}

export interface TransformPointPair {
  label: string;
  from: Pt;
  to: Pt;
  current: Pt;
}

export function computeTransformPoints(state: TransformState): TransformPointPair[] {
  const affine = affineOf(state);
  const labels = ['A', 'B', 'C'] as const;
  return state.baseTriangle.map((from, i) => {
    const to = applyAffine(affine, from);
    return {
      label: labels[i],
      from,
      to,
      current: interpolatePoint(from, to, state.progress),
    };
  });
}

export const TRANSFORM_LABELS: Record<TransformKind, string> = {
  translate: 'Translasi',
  rotate: 'Rotasi',
  reflect: 'Refleksi',
  dilate: 'Dilatasi',
};

export const DEFAULT_TRANSFORM_STATE: TransformState = {
  enabled: false,
  kind: 'rotate',
  tx: 2,
  ty: 1,
  angleDeg: 90,
  mirrorDeg: 0,
  scaleK: 2,
  progress: 1,
  baseTriangle: [
    [1, 1],
    [4, 1],
    [1, 3],
  ],
};
