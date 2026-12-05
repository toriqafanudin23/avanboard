import type { PenColorId, StrokeData } from '../ink/types';

export interface GraphViewBox {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
}

export const DEFAULT_VIEW_BOX: GraphViewBox = {
  xmin: -8,
  xmax: 8,
  ymin: -6,
  ymax: 6,
};

export interface GraphEquation {
  id: string;
  source: string;
  hidden: boolean;
  color: PenColorId;
}

export interface GraphParam {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  initial: number;
}

export interface GraphDisplayOptions {
  showKeyPoints: boolean;
  showGrid: boolean;
  largeNumbers: boolean;
}

export interface TangentState {
  enabled: boolean;
  x: number;
}

export interface AreaState {
  enabled: boolean;
  a: number;
  b: number;
}

export type TransformKind = 'translate' | 'rotate' | 'reflect' | 'dilate';

export interface TransformState {
  enabled: boolean;
  kind: TransformKind;
  tx: number;
  ty: number;
  angleDeg: number;
  mirrorDeg: number;
  scaleK: number;
  progress: number;
  baseTriangle: readonly [readonly [number, number], readonly [number, number], readonly [number, number]];
}

export type ParsedCurve =
  | {
      kind: 'function';
      id: string;
      source: string;
      fn: (x: number, params?: Record<string, number>) => number;
      params: string[];
    }
  | {
      kind: 'vertical';
      id: string;
      source: string;
      xValue: (params?: Record<string, number>) => number;
      params: string[];
    }
  | {
      kind: 'implicit';
      id: string;
      source: string;
      fn: (x: number, y: number, params?: Record<string, number>) => number;
      params: string[];
    };

export interface GraphPreviewOptions {
  showXAxis: boolean;
  showYAxis: boolean;
  showKeyPoints: boolean;
}

export interface GraphAnnotationStroke extends StrokeData {
  /** Koordinat titik berada dalam ruang koordinat grafik (untuk K20). */
  graphSpace: true;
}
