import type { PointerKind, RawInputPoint } from './types';

export interface ElementOrigin {
  left: number;
  top: number;
}

export interface PointerSampleLike {
  clientX: number;
  clientY: number;
  pressure?: number;
  timeStamp?: number;
  pointerType?: string;
  width?: number;
  height?: number;
  getCoalescedEvents?: () => PointerSampleLike[];
  getPredictedEvents?: () => PointerSampleLike[];
}

export function normalizePointerKind(pointerType?: string): PointerKind {
  if (pointerType === 'pen') return 'pen';
  if (pointerType === 'touch') return 'touch';
  return 'mouse';
}

/**
 * Tekanan asli hanya dipakai untuk pena dengan nilai > 0 (atau pena yang menyentuh).
 * Mouse dan sentuh memakai simulasi tekanan berbasis kecepatan di perfect-freehand.
 */
export function hasRealPressure(pointerType: PointerKind, pressure?: number): boolean {
  return pointerType === 'pen' && typeof pressure === 'number' && pressure > 0;
}

function toRawPoint(sample: PointerSampleLike, origin: ElementOrigin, fallbackTime: number): RawInputPoint {
  const pressure = typeof sample.pressure === 'number' && Number.isFinite(sample.pressure) ? sample.pressure : 0.5;
  const t = typeof sample.timeStamp === 'number' && Number.isFinite(sample.timeStamp) ? sample.timeStamp : fallbackTime;
  return {
    x: sample.clientX - origin.left,
    y: sample.clientY - origin.top,
    pressure: Math.max(0, Math.min(1, pressure)),
    t,
  };
}

/** Ekstrak titik gabungan (getCoalescedEvents) dengan jatuh balik aman ke event utama. */
export function extractCoalescedPoints(event: PointerSampleLike, origin: ElementOrigin): RawInputPoint[] {
  const fallbackTime = typeof event.timeStamp === 'number' ? event.timeStamp : 0;
  let coalesced: PointerSampleLike[] | undefined;
  try {
    coalesced = event.getCoalescedEvents?.();
  } catch {
    coalesced = undefined;
  }
  if (!coalesced || coalesced.length === 0) {
    return [toRawPoint(event, origin, fallbackTime)];
  }
  return coalesced.map((sample) => toRawPoint(sample, origin, fallbackTime));
}

/** Ekstrak titik prediksi (getPredictedEvents) bila tersedia di peramban/perangkat. */
export function extractPredictedPoints(event: PointerSampleLike, origin: ElementOrigin): RawInputPoint[] {
  const fallbackTime = typeof event.timeStamp === 'number' ? event.timeStamp : 0;
  let predicted: PointerSampleLike[] | undefined;
  try {
    predicted = event.getPredictedEvents?.();
  } catch {
    predicted = undefined;
  }
  if (!predicted || predicted.length === 0) {
    return [];
  }
  return predicted.map((sample) => toRawPoint(sample, origin, fallbackTime));
}
