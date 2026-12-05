import { describe, expect, it, vi } from 'vitest';
import { createScheduler } from './scheduler';

function fakeFrames() {
  const queue = new Map<number, () => void>();
  let id = 0;
  return {
    raf: vi.fn((cb: () => void) => {
      id += 1;
      queue.set(id, cb);
      return id;
    }),
    caf: vi.fn((handle: number) => {
      queue.delete(handle);
    }),
    flush() {
      const callbacks = [...queue.values()];
      queue.clear();
      callbacks.forEach((cb) => {
        cb();
      });
    },
  };
}

describe('createScheduler', () => {
  it('banyak permintaan sebelum frame jadi satu gambar', () => {
    const frames = fakeFrames();
    const draw = vi.fn();
    const scheduler = createScheduler(draw, frames.raf, frames.caf);
    scheduler.request();
    scheduler.request();
    scheduler.request();
    expect(frames.raf).toHaveBeenCalledTimes(1);
    expect(scheduler.pending).toBe(true);
    frames.flush();
    expect(draw).toHaveBeenCalledTimes(1);
    expect(scheduler.pending).toBe(false);
  });

  it('setelah frame, permintaan baru dijadwalkan lagi', () => {
    const frames = fakeFrames();
    const draw = vi.fn();
    const scheduler = createScheduler(draw, frames.raf, frames.caf);
    scheduler.request();
    frames.flush();
    scheduler.request();
    frames.flush();
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('cancel membatalkan frame yang menunggu', () => {
    const frames = fakeFrames();
    const draw = vi.fn();
    const scheduler = createScheduler(draw, frames.raf, frames.caf);
    scheduler.request();
    scheduler.cancel();
    frames.flush();
    expect(draw).not.toHaveBeenCalled();
    expect(scheduler.pending).toBe(false);
  });

  it('cancel tanpa permintaan tidak melakukan apa-apa', () => {
    const frames = fakeFrames();
    createScheduler(vi.fn(), frames.raf, frames.caf).cancel();
    expect(frames.caf).not.toHaveBeenCalled();
  });

  it('draw boleh minta frame berikutnya', () => {
    const frames = fakeFrames();
    let calls = 0;
    const scheduler = createScheduler(
      () => {
        calls += 1;
        if (calls === 1) scheduler.request();
      },
      frames.raf,
      frames.caf,
    );
    scheduler.request();
    frames.flush();
    expect(scheduler.pending).toBe(true);
    frames.flush();
    expect(calls).toBe(2);
  });
});
