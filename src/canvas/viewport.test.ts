import { describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../test/matchMedia';
import { computeBackingSize, fitCanvas, sanitizeDpr, watchDpr, watchSize } from './viewport';

describe('computeBackingSize', () => {
  it.each([
    [300, 200, 1, 300, 200],
    [300, 200, 2, 600, 400],
    [301, 201, 1.5, 452, 302],
  ])('%i x %i pada DPR %f menjadi %i x %i', (w, h, dpr, bw, bh) => {
    expect(computeBackingSize(w, h, dpr)).toMatchObject({ width: bw, height: bh, dpr });
  });

  it('DPR tidak valid jatuh ke 1', () => {
    expect(sanitizeDpr(0)).toBe(1);
    expect(sanitizeDpr(Number.NaN)).toBe(1);
    expect(computeBackingSize(100, 50, -2)).toMatchObject({ width: 100, height: 50, dpr: 1 });
  });
});

describe('fitCanvas', () => {
  it('mengubah ukuran bitmap lalu tidak menyentuhnya bila sama', () => {
    const canvas = document.createElement('canvas');
    expect(fitCanvas(canvas, 300, 200, 2)).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([600, 400]);
    expect(fitCanvas(canvas, 300, 200, 2)).toBe(false);
    expect(fitCanvas(canvas, 300, 200, 3)).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([900, 600]);
  });
});

describe('watchSize', () => {
  it('memakai ResizeObserver dan melepasnya saat dibuang', () => {
    const holder: { cb: ResizeObserverCallback | null } = { cb: null };
    const observe = vi.fn();
    const disconnect = vi.fn();
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        holder.cb = cb;
      }
      observe = observe;
      disconnect = disconnect;
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);

    const el = document.createElement('div');
    const onSize = vi.fn();
    const stop = watchSize(el, onSize);
    expect(observe).toHaveBeenCalledWith(el);
    holder.cb?.([{ contentRect: { width: 320, height: 240 } } as ResizeObserverEntry], {} as ResizeObserver);
    expect(onSize).toHaveBeenCalledWith(320, 240);
    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it('tanpa ResizeObserver: ukur sekali lalu ikuti resize jendela', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const el = document.createElement('div');
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ width: 300, height: 200 } as DOMRect);
    const onSize = vi.fn();
    const stop = watchSize(el, onSize);
    expect(onSize).toHaveBeenLastCalledWith(300, 200);
    window.dispatchEvent(new Event('resize'));
    expect(onSize).toHaveBeenCalledTimes(2);
    stop();
    window.dispatchEvent(new Event('resize'));
    expect(onSize).toHaveBeenCalledTimes(2);
  });
});

describe('watchDpr', () => {
  it('tanpa matchMedia tidak melempar', () => {
    const stop = watchDpr(vi.fn());
    expect(() => {
      stop();
    }).not.toThrow();
  });

  it('memanggil onChange saat berubah dan memasang pengamat baru', () => {
    const { fire } = installMatchMedia(() => false);
    const onChange = vi.fn();
    const stop = watchDpr(onChange);
    expect(window.matchMedia).toHaveBeenCalledTimes(1);
    fire();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(window.matchMedia).toHaveBeenCalledTimes(2);
    fire();
    expect(onChange).toHaveBeenCalledTimes(2);
    stop();
    fire();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
