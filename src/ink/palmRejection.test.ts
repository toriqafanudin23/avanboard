import { describe, expect, it } from 'vitest';
import { createPalmRejection } from './palmRejection';

describe('createPalmRejection', () => {
  it('menolak sentuhan berarea lebar (telapak)', () => {
    const pr = createPalmRejection();
    expect(
      pr.onPointerDown({ pointerId: 1, pointerType: 'touch', timeMs: 100, width: 45, height: 42 }),
    ).toEqual({ action: 'ignore' });
    expect(
      pr.onPointerDown({ pointerId: 2, pointerType: 'touch', timeMs: 100, width: 12, height: 12 }),
    ).toEqual({ action: 'draw', cancelTouchIds: [] });
  });

  it('menolak sentuhan saat pena aktif dan selama cooldown setelah pena diangkat', () => {
    const pr = createPalmRejection({ cooldownMs: 400 });
    expect(pr.onPointerDown({ pointerId: 1, pointerType: 'pen', timeMs: 100 })).toEqual({
      action: 'draw',
      cancelTouchIds: [],
    });
    expect(pr.onPointerDown({ pointerId: 2, pointerType: 'touch', timeMs: 150, width: 10, height: 10 })).toEqual({
      action: 'ignore',
    });

    pr.onPointerUpOrCancel(1, 'pen', 200);
    // Masih dalam cooldown (< 600ms)
    expect(pr.onPointerDown({ pointerId: 3, pointerType: 'touch', timeMs: 500, width: 10, height: 10 })).toEqual({
      action: 'ignore',
    });
    // Lewat cooldown (>= 600ms)
    expect(pr.onPointerDown({ pointerId: 4, pointerType: 'touch', timeMs: 650, width: 10, height: 10 })).toEqual({
      action: 'draw',
      cancelTouchIds: [],
    });
  });

  it('membatalkan sentuhan sesaat sebelum pena menyentuh layar', () => {
    const pr = createPalmRejection({ preemptWindowMs: 150 });
    expect(pr.onPointerDown({ pointerId: 10, pointerType: 'touch', timeMs: 1000, width: 15, height: 15 })).toEqual({
      action: 'draw',
      cancelTouchIds: [],
    });
    expect(pr.onPointerDown({ pointerId: 11, pointerType: 'pen', timeMs: 1060 })).toEqual({
      action: 'draw',
      cancelTouchIds: [10],
    });
  });

  it('mode Pena saja mengarahkan sentuhan ke gestur dan pena ke gambar', () => {
    const pr = createPalmRejection({ penOnly: true });
    expect(pr.getPenOnly()).toBe(true);
    expect(pr.onPointerDown({ pointerId: 1, pointerType: 'touch', timeMs: 100, width: 10, height: 10 })).toEqual({
      action: 'gesture',
    });
    pr.onPointerUpOrCancel(1, 'touch', 110);
    expect(pr.onPointerDown({ pointerId: 2, pointerType: 'pen', timeMs: 120 })).toEqual({
      action: 'draw',
      cancelTouchIds: [],
    });
  });

  it('dapat menonaktifkan mouse saat penOnly bila allowMouseInPenOnly false', () => {
    const pr = createPalmRejection({ penOnly: true, allowMouseInPenOnly: false });
    expect(pr.onPointerDown({ pointerId: 1, pointerType: 'mouse', timeMs: 100 })).toEqual({ action: 'ignore' });
  });
});
