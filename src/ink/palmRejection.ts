import type { PointerKind } from './types';

export interface PalmRejectionOptions {
  /** Tolak sentuhan agar tidak menulis (hanya pena yang menulis). */
  penOnly?: boolean;
  /** Izinkan mouse tetap menulis saat mode Pena saja aktif (bawaan true untuk desktop). */
  allowMouseInPenOnly?: boolean;
  /** Jeda setelah pena diangkat sebelum sentuhan diterima lagi (ms). */
  cooldownMs?: number;
  /** Ukuran kontak sentuh (px) di atas nilai ini dianggap telapak. */
  maxTouchSizePx?: number;
  /** Jika sentuhan baru mulai lalu pena menyentuh dalam jendela ini (ms), batalkan sentuhan itu. */
  preemptWindowMs?: number;
}

export interface PointerDownInfo {
  pointerId: number;
  pointerType: PointerKind;
  timeMs: number;
  width?: number;
  height?: number;
}

export type DownDecision =
  | { action: 'draw'; cancelTouchIds: number[] }
  | { action: 'gesture' }
  | { action: 'ignore' };

export interface PalmRejectionController {
  getPenOnly(): boolean;
  setPenOnly(value: boolean): void;
  onPointerDown(info: PointerDownInfo): DownDecision;
  onPointerUpOrCancel(pointerId: number, pointerType: PointerKind, timeMs: number): void;
  isPenActiveOrCooling(timeMs: number): boolean;
  reset(): void;
}

const DEFAULT_COOLDOWN_MS = 450;
const DEFAULT_MAX_TOUCH_SIZE_PX = 38;
const DEFAULT_PREEMPT_WINDOW_MS = 150;

/**
 * Pengendali tolak telapak dan mode Pena saja:
 * - Sentuh berarea lebar (>= 38 px) dianggap telapak -> diabaikan.
 * - Saat pena aktif atau dalam masa jeda (450 ms setelah pena diangkat), sentuhan diabaikan.
 * - Jika pena turun sesaat setelah sentuhan mulai (< 150 ms), sentuhan tersebut dibatalkan.
 * - Pada mode `penOnly`, sentuhan hanya diarahkan ke gestur (tidak menulis).
 */
export function createPalmRejection(options: PalmRejectionOptions = {}): PalmRejectionController {
  let penOnly = options.penOnly ?? false;
  const allowMouseInPenOnly = options.allowMouseInPenOnly ?? true;
  const cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  const maxTouchSizePx = options.maxTouchSizePx ?? DEFAULT_MAX_TOUCH_SIZE_PX;
  const preemptWindowMs = options.preemptWindowMs ?? DEFAULT_PREEMPT_WINDOW_MS;

  const activePenIds = new Set<number>();
  const activeTouches = new Map<number, number>(); // pointerId -> downTimeMs
  let lastPenUpMs = -Infinity;

  const isPalmContact = (width?: number, height?: number): boolean =>
    (typeof width === 'number' && width >= maxTouchSizePx) ||
    (typeof height === 'number' && height >= maxTouchSizePx);

  const isPenActiveOrCooling = (timeMs: number): boolean =>
    activePenIds.size > 0 || timeMs - lastPenUpMs < cooldownMs;

  return {
    getPenOnly: () => penOnly,
    setPenOnly(value) {
      penOnly = value;
    },
    isPenActiveOrCooling,
    onPointerDown(info) {
      if (info.pointerType === 'pen') {
        activePenIds.add(info.pointerId);
        const cancelTouchIds: number[] = [];
        for (const [touchId, downTime] of activeTouches) {
          if (info.timeMs - downTime <= preemptWindowMs || activeTouches.size === 1) {
            cancelTouchIds.push(touchId);
          }
        }
        for (const id of cancelTouchIds) activeTouches.delete(id);
        return { action: 'draw', cancelTouchIds };
      }

      if (info.pointerType === 'mouse') {
        if (penOnly && !allowMouseInPenOnly) return { action: 'ignore' };
        return { action: 'draw', cancelTouchIds: [] };
      }

      // pointerType === 'touch'
      if (isPalmContact(info.width, info.height)) {
        return { action: 'ignore' };
      }
      if (isPenActiveOrCooling(info.timeMs)) {
        return { action: 'ignore' };
      }

      activeTouches.set(info.pointerId, info.timeMs);
      if (penOnly) {
        return { action: 'gesture' };
      }
      return { action: 'draw', cancelTouchIds: [] };
    },
    onPointerUpOrCancel(pointerId, pointerType, timeMs) {
      if (pointerType === 'pen') {
        if (activePenIds.delete(pointerId)) {
          lastPenUpMs = timeMs;
        }
      } else if (pointerType === 'touch') {
        activeTouches.delete(pointerId);
      }
    },
    reset() {
      activePenIds.clear();
      activeTouches.clear();
      lastPenUpMs = -Infinity;
    },
  };
}
