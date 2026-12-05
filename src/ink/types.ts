import type { Rect } from '../canvas/grid';

export type PenColorId = 'hitam' | 'ungu' | 'biru' | 'merah' | 'hijau' | 'oranye';

export const PEN_COLORS: readonly PenColorId[] = ['hitam', 'ungu', 'biru', 'merah', 'hijau', 'oranye'];

export type PointerKind = 'pen' | 'mouse' | 'touch';

/** Titik masukan mentah di ruang layar (piksel CSS relatif terhadap kanvas). */
export interface RawInputPoint {
  x: number;
  y: number;
  pressure: number;
  /** Stempel waktu dalam milidetik (mis. event.timeStamp). */
  t: number;
}

/** Titik goresan yang tersimpan di koordinat dunia. */
export interface WorldStrokePoint {
  x: number;
  y: number;
  pressure: number;
  t: number;
}

/** Parameter penyaring dan pengurangan titik di ruang layar. */
export interface InkFilterParams {
  minCutoff: number;
  beta: number;
  derivCutoff: number;
  minStepPx: number;
  pressureMs: number;
}

/** Opsi bentuk kontur goresan untuk perfect-freehand. */
export interface InkContourOptions {
  thinning: number;
  smoothing: number;
  streamline: number;
  simulatePressure: boolean;
}

/** Konfigurasi lengkap sesi goresan aktif. */
export interface InkEngineParams extends InkFilterParams {
  size: number;
  thinningPen: number;
  thinningSimulated: number;
  smoothing: number;
  streamline: number;
}

export const DEFAULT_INK_FILTER: InkFilterParams = {
  minCutoff: 4,
  beta: 0.03,
  derivCutoff: 1,
  minStepPx: 0.5,
  pressureMs: 30,
};

export const PEN_WIDTH_VALUES: Record<PenWidthId, number> = {
  tipis: 2,
  sedang: 4,
  tebal: 8,
};

export const DEFAULT_INK_PARAMS: InkEngineParams = {
  ...DEFAULT_INK_FILTER,
  size: PEN_WIDTH_VALUES.sedang,
  thinningPen: 0.5,
  thinningSimulated: 0.25,
  smoothing: 0.6,
  streamline: 0.4,
};

/** Jangkar untuk menempelkan goresan pada objek grafik (disiapkan untuk Fase 6). */
export interface StrokeAnchor {
  targetId: string;
  x: number;
  y: number;
}

export type PenWidthId = 'tipis' | 'sedang' | 'tebal';

export type StrokeToolKind = 'pen' | 'highlighter';

export const HIGHLIGHTER_WIDTH_MULTIPLIER = 4;
export const HIGHLIGHTER_ALPHA = 0.45;

export interface StrokeData {
  kind?: 'stroke';
  tool?: StrokeToolKind;
  id: string;
  version: number;
  anchor: StrokeAnchor | null;
  /** Elemen dengan groupId sama dipilih, digeser, dan diputar bersama (Ctrl+G). */
  groupId?: string | null;
  color: PenColorId;
  size: number;
  points: WorldStrokePoint[];
  options: InkContourOptions;
  bounds: Rect;
}

export interface CameraSnapshot {
  x: number;
  y: number;
  zoom: number;
}

export interface RecordedPointerEvent {
  type: 'down' | 'move' | 'up' | 'cancel';
  pointerId: number;
  pointerType: PointerKind;
  samples: RawInputPoint[];
  predicted?: RawInputPoint[];
}

export interface StrokeRecording {
  version: 1;
  camera: CameraSnapshot;
  events: RecordedPointerEvent[];
}
