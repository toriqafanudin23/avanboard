import type { Camera } from './camera';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Jarak garis grid (satuan dunia): kelipatan dua dari `base`, sehingga di layar selalu [minPx, 2*minPx). */
export function gridStep(zoom: number, base = 50, minPx = 24): number {
  if (!(zoom > 0)) return base;
  let step = base;
  while (step * zoom < minPx) step *= 2;
  while (step * zoom >= minPx * 2) step /= 2;
  return step;
}

/** Bagian dunia yang terlihat (untuk culling). */
export function visibleWorldRect(camera: Camera, width: number, height: number): Rect {
  return {
    left: camera.x,
    top: camera.y,
    right: camera.x + width / camera.zoom,
    bottom: camera.y + height / camera.zoom,
  };
}

/** Semua kelipatan `step` dalam [from, to]. */
export function gridPositions(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  const first = Math.ceil(from / step);
  const last = Math.floor(to / step);
  for (let i = first; i <= last; i += 1) {
    const value = i * step;
    out.push(value === 0 ? 0 : value); // hindari -0
  }
  return out;
}
