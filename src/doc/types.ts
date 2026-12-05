import type { Rect } from '../canvas/grid';
import type { PenColorId, StrokeAnchor, StrokeData } from '../ink/types';

export type ShapeKind = 'line' | 'arrow' | 'rect' | 'triangle' | 'circle';

export const SHAPE_KINDS: readonly ShapeKind[] = ['line', 'arrow', 'rect', 'triangle', 'circle'];

export interface ShapeElement {
  kind: 'shape';
  id: string;
  version: number;
  anchor: StrokeAnchor | null;
  /** Elemen dengan groupId sama dipilih, digeser, dan diputar bersama (Ctrl+G). */
  groupId?: string | null;
  shape: ShapeKind;
  color: PenColorId;
  size: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  rotation: number;
  bounds: Rect;
}

export interface ImageElement {
  kind: 'image';
  id: string;
  version: number;
  anchor: StrokeAnchor | null;
  /** Elemen dengan groupId sama dipilih, digeser, dan diputar bersama (Ctrl+G). */
  groupId?: string | null;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  bounds: Rect;
}

export interface FormulaElement {
  kind: 'formula';
  id: string;
  version: number;
  anchor: StrokeAnchor | null;
  /** Elemen dengan groupId sama dipilih, digeser, dan diputar bersama (Ctrl+G). */
  groupId?: string | null;
  latex: string;
  color: PenColorId;
  fontSize: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  bounds: Rect;
}

export interface VideoElement {
  kind: 'video';
  id: string;
  version: number;
  anchor: StrokeAnchor | null;
  /** Elemen dengan groupId sama dipilih, digeser, dan diputar bersama (Ctrl+G). */
  groupId?: string | null;
  src: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  bounds: Rect;
}

export type BoxElement = ImageElement | FormulaElement | VideoElement;

export type BoardElement = StrokeData | ShapeElement | BoxElement;

export function isShapeElement(el: BoardElement): el is ShapeElement {
  return el.kind === 'shape';
}

export function isImageElement(el: BoardElement): el is ImageElement {
  return el.kind === 'image';
}

export function isFormulaElement(el: BoardElement): el is FormulaElement {
  return el.kind === 'formula';
}

export function isVideoElement(el: BoardElement): el is VideoElement {
  return el.kind === 'video';
}

export function isBoxElement(el: BoardElement): el is BoxElement {
  return el.kind === 'image' || el.kind === 'formula' || el.kind === 'video';
}
