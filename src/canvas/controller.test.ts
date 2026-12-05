import { describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { INITIAL_CAMERA } from './camera';
import { createCanvasController } from './controller';

function setup(dpr = 2) {
  const fake = installFakeCanvas();
  const canvas = document.createElement('canvas');
  const controller = createCanvasController(canvas, { getDpr: () => dpr });
  return { ...fake, canvas, controller };
}

describe('createCanvasController', () => {
  it('belum menggambar sebelum ukuran diketahui', () => {
    const { ctx, controller } = setup();
    expect(ctx.setTransform).not.toHaveBeenCalled();
    expect(controller.getCamera()).toEqual(INITIAL_CAMERA);
  });

  it('ukuran bitmap = ukuran CSS x DPR, lalu langsung menggambar dengan skala DPR', () => {
    const { canvas, ctx, resize } = setup(2);
    resize(300, 200);
    expect([canvas.width, canvas.height]).toEqual([600, 400]);
    expect(ctx.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 80, 80);
    expect(ctx.clearRect).toHaveBeenCalled();
  });

  it('ukuran berubah: bitmap dan gambar ikut berubah', () => {
    const { canvas, resize } = setup(1);
    resize(300, 200);
    resize(500, 400);
    expect([canvas.width, canvas.height]).toEqual([500, 400]);
  });

  it('zoomBy: kamera berubah di sekitar titik tengah, pelanggan diberi tahu, gambar ulang di frame berikut', () => {
    const { ctx, resize, controller, flushFrames, pendingFrames } = setup(2);
    resize(300, 200);
    const listener = vi.fn();
    controller.subscribe(listener);
    ctx.setTransform.mockClear();

    controller.zoomBy(2);
    expect(controller.getCamera()).toEqual({ x: 35, y: 10, zoom: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(pendingFrames()).toBe(1);
    expect(ctx.setTransform).not.toHaveBeenCalled();

    flushFrames();
    expect(ctx.setTransform).toHaveBeenLastCalledWith(4, 0, 0, 4, -140, -40);
  });

  it('banyak perubahan kamera dalam satu frame = satu gambar', () => {
    const { ctx, resize, controller, flushFrames } = setup(1);
    resize(300, 200);
    ctx.clearRect.mockClear();
    controller.zoomBy(1.25);
    controller.zoomBy(1.25);
    controller.zoomBy(1.25);
    flushFrames();
    expect(ctx.clearRect).toHaveBeenCalledTimes(1);
  });

  it('resetCamera mengembalikan kamera awal', () => {
    const { resize, controller } = setup();
    resize(300, 200);
    controller.zoomBy(3);
    controller.resetCamera();
    expect(controller.getCamera()).toEqual(INITIAL_CAMERA);
  });

  it('gestur pada kanvas mengubah kamera', () => {
    const { canvas, resize, controller } = setup();
    resize(300, 200);
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 40, cancelable: true }));
    expect(controller.getCamera()).toEqual({ x: -40, y: 0, zoom: 1 });
  });

  it('unsubscribe menghentikan pemberitahuan', () => {
    const { resize, controller } = setup();
    resize(300, 200);
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    unsubscribe();
    controller.zoomBy(2);
    expect(listener).not.toHaveBeenCalled();
  });

  it('dispose membatalkan frame, melepas gestur, dan menghentikan pemberitahuan', () => {
    const { canvas, ctx, resize, controller, pendingFrames } = setup();
    resize(300, 200);
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.zoomBy(2);
    expect(pendingFrames()).toBe(1);

    controller.dispose();
    expect(pendingFrames()).toBe(0);
    const camera = controller.getCamera();
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true }));
    expect(controller.getCamera()).toBe(camera);
    expect(listener).toHaveBeenCalledTimes(1);
    ctx.setTransform.mockClear();
    resize(10, 10);
    expect(controller.getCamera()).toBe(camera);
  });

  it('tanpa konteks 2D tidak melempar', () => {
    const fake = installFakeCanvas();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const canvas = document.createElement('canvas');
    const controller = createCanvasController(canvas, { getDpr: () => 1 });
    expect(() => {
      fake.resize(300, 200);
      controller.zoomBy(2);
      fake.flushFrames();
    }).not.toThrow();
  });
});
