import { vi } from 'vitest';

export function createFakeContext() {
  return {
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    lineCap: 'round',
    lineJoin: 'round',
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    ellipse: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    drawImage: vi.fn(),
  };
}

/**
 * jsdom tidak punya canvas 2D, ResizeObserver, atau rAF yang bisa dikendalikan.
 * Pasang versi palsu; semuanya dibersihkan otomatis oleh setup.ts.
 */
export function installFakeCanvas() {
  const ctx = createFakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);

  const observer: { callback: ResizeObserverCallback | null } = { callback: null };
  class FakeResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      observer.callback = callback;
    }
    observe = vi.fn();
    disconnect = vi.fn();
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);

  const frames = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextId;
    nextId += 1;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });

  return {
    ctx,
    /** Pura-pura ukuran elemen berubah (piksel CSS). */
    resize(width: number, height: number) {
      observer.callback?.([{ contentRect: { width, height } } as ResizeObserverEntry], {} as ResizeObserver);
    },
    flushFrames() {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => {
        callback(0);
      });
    },
    pendingFrames: () => frames.size,
  };
}
