import type { Point } from '../canvas/camera';

export interface TwoFingerTapOptions {
  maxDurationMs?: number;
  maxMovePx?: number;
}

interface TouchEntry {
  start: Point;
  last: Point;
  downMs: number;
}

/**
 * Mendeteksi ketuk dua jari cepat untuk Urungkan (undo) tanpa tertukar dengan cubit/geser dua jari.
 */
export class TwoFingerTapDetector {
  private readonly maxDurationMs: number;
  private readonly maxMovePx: number;
  private touches = new Map<number, TouchEntry>();
  private sawTwoTouches = false;
  private invalidated = false;
  private firstDownMs = 0;

  constructor(options: TwoFingerTapOptions = {}) {
    this.maxDurationMs = options.maxDurationMs ?? 320;
    this.maxMovePx = options.maxMovePx ?? 12;
  }

  onDown(id: number, p: Point, timeMs: number): void {
    if (this.touches.size === 0) {
      this.firstDownMs = timeMs;
      this.sawTwoTouches = false;
      this.invalidated = false;
    }
    this.touches.set(id, { start: p, last: p, downMs: timeMs });
    if (this.touches.size === 2) {
      this.sawTwoTouches = true;
    } else if (this.touches.size > 2) {
      this.invalidated = true;
    }
  }

  onMove(id: number, p: Point): void {
    const entry = this.touches.get(id);
    if (!entry) return;
    entry.last = p;
    if (Math.hypot(p.x - entry.start.x, p.y - entry.start.y) > this.maxMovePx) {
      this.invalidated = true;
    }
  }

  /** Mengembalikan true tepat saat jari terakhir terangkat jika gestur valid sebagai ketuk dua jari. */
  onUp(id: number, timeMs: number): boolean {
    if (!this.touches.has(id)) return false;
    this.touches.delete(id);
    if (this.touches.size > 0) return false;

    const valid =
      this.sawTwoTouches && !this.invalidated && timeMs - this.firstDownMs <= this.maxDurationMs;
    this.reset();
    return valid;
  }

  onCancel(): void {
    this.reset();
  }

  reset(): void {
    this.touches.clear();
    this.sawTwoTouches = false;
    this.invalidated = false;
    this.firstDownMs = 0;
  }
}
