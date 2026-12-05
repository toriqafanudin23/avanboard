import { describe, expect, it } from 'vitest';
import { screenToWorld, worldToScreen, type Camera, type Point } from './camera';
import { GestureTracker, attachGestures, wheelPixels, wheelZoomFactor } from './gestures';

const start: Camera = { x: 0, y: 0, zoom: 1 };

function expectPoint(actual: Point, expected: Point) {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
}

describe('GestureTracker', () => {
  it('satu pointer menggeser sejauh gerakannya', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 100, y: 100 });
    const next = tracker.move(1, { x: 130, y: 90 }, start, true);
    expect(next).toEqual({ x: -30, y: 10, zoom: 1 });
  });

  it('panWithOnePointer false: satu pointer tidak mengubah kamera', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 100, y: 100 });
    expect(tracker.move(1, { x: 130, y: 90 }, start, false)).toBe(start);
  });

  it('pointer tak dikenal tidak mengubah kamera', () => {
    const tracker = new GestureTracker();
    expect(tracker.move(9, { x: 1, y: 1 }, start, true)).toBe(start);
  });

  it('dua pointer: titik dunia di bawah jari tetap di bawah jari', () => {
    const tracker = new GestureTracker();
    const a0 = { x: 100, y: 100 };
    const b0 = { x: 200, y: 100 };
    tracker.down(1, a0);
    tracker.down(2, b0);
    const worldA = screenToWorld(start, a0);
    const worldB = screenToWorld(start, b0);

    const a1 = { x: 60, y: 80 };
    const b1 = { x: 260, y: 120 };
    // jari A bergerak, lalu jari B (dua kejadian terpisah, seperti di peramban)
    let camera = tracker.move(1, a1, start, true);
    camera = tracker.move(2, b1, camera, true);

    expect(camera.zoom).toBeGreaterThan(1.5);
    // jari tengah: titik dunia di tengah jari lama berada di tengah jari baru
    const worldMid = { x: (worldA.x + worldB.x) / 2, y: (worldA.y + worldB.y) / 2 };
    expectPoint(worldToScreen(camera, worldMid), { x: 160, y: 100 });
  });

  it('cubit tidak bergantung pada panWithOnePointer', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 100, y: 100 });
    tracker.down(2, { x: 200, y: 100 });
    const next = tracker.move(2, { x: 300, y: 100 }, start, false);
    expect(next.zoom).toBeGreaterThan(1);
  });

  it('angkat satu jari: jari sisa lanjut menggeser tanpa lompatan', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 100, y: 100 });
    tracker.down(2, { x: 200, y: 100 });
    tracker.move(2, { x: 220, y: 100 }, start, true);
    tracker.up(1);
    expect(tracker.count).toBe(1);
    const next = tracker.move(2, { x: 230, y: 105 }, start, true);
    expect(next).toEqual({ x: -10, y: -5, zoom: 1 });
  });

  it('pointer ketiga diabaikan', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 100, y: 100 });
    tracker.down(2, { x: 200, y: 100 });
    tracker.down(3, { x: 50, y: 50 });
    expect(tracker.move(3, { x: 400, y: 400 }, start, true)).toBe(start);
  });

  it('down dengan id yang sama menggantikan, bukan menambah', () => {
    const tracker = new GestureTracker();
    tracker.down(1, { x: 0, y: 0 });
    tracker.down(1, { x: 5, y: 5 });
    expect(tracker.count).toBe(1);
  });
});

describe('roda', () => {
  it('wheelPixels mengubah baris dan halaman ke piksel', () => {
    expect(wheelPixels(0, 10)).toBe(10);
    expect(wheelPixels(1, 3)).toBe(48);
    expect(wheelPixels(2, 1)).toBe(400);
  });

  it('wheelZoomFactor: ke atas memperbesar, ke bawah memperkecil, dijepit', () => {
    expect(wheelZoomFactor(-10)).toBeGreaterThan(1);
    expect(wheelZoomFactor(10)).toBeLessThan(1);
    expect(wheelZoomFactor(0)).toBe(1);
    expect(wheelZoomFactor(5000)).toBe(wheelZoomFactor(30));
    expect(wheelZoomFactor(-5000)).toBe(wheelZoomFactor(-30));
  });
});

describe('attachGestures', () => {
  function setup(panWithOnePointer = true) {
    const el = document.createElement('div');
    const state: { camera: Camera } = { camera: { x: 0, y: 0, zoom: 1 } };
    const detach = attachGestures(el, {
      getCamera: () => state.camera,
      setCamera: (camera) => {
        state.camera = camera;
      },
      panWithOnePointer,
    });
    return { el, state, detach };
  }
  const pointer = (type: string, id: number, x: number, y: number) =>
    Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), { pointerId: id });

  it('seret satu pointer menggeser kamera, lepas menghentikannya', () => {
    const { el, state } = setup();
    el.dispatchEvent(pointer('pointerdown', 1, 100, 100));
    el.dispatchEvent(pointer('pointermove', 1, 130, 120));
    expect(state.camera).toEqual({ x: -30, y: -20, zoom: 1 });
    el.dispatchEvent(pointer('pointerup', 1, 130, 120));
    el.dispatchEvent(pointer('pointermove', 1, 500, 500));
    expect(state.camera).toEqual({ x: -30, y: -20, zoom: 1 });
  });

  it('dua pointer mencubit', () => {
    const { el, state } = setup();
    el.dispatchEvent(pointer('pointerdown', 1, 100, 100));
    el.dispatchEvent(pointer('pointerdown', 2, 200, 100));
    el.dispatchEvent(pointer('pointermove', 2, 300, 100));
    expect(state.camera.zoom).toBeGreaterThan(1);
  });

  it('roda biasa menggeser dan mencegah gulir halaman', () => {
    const { el, state } = setup();
    const event = new WheelEvent('wheel', { deltaX: 10, deltaY: 20, cancelable: true, bubbles: true });
    el.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(state.camera).toEqual({ x: 10, y: 20, zoom: 1 });
  });

  it('ctrl+roda memperbesar (deltaY negatif) di titik kursor', () => {
    const { el, state } = setup();
    const before = state.camera;
    const event = new WheelEvent('wheel', {
      deltaY: -10,
      ctrlKey: true,
      clientX: 80,
      clientY: 60,
      cancelable: true,
      bubbles: true,
    });
    el.dispatchEvent(event);
    expect(state.camera.zoom).toBeGreaterThan(1);
    const world = screenToWorld(before, { x: 80, y: 60 });
    expectPoint(worldToScreen(state.camera, world), { x: 80, y: 60 });
  });

  it('detach melepas semua pendengar', () => {
    const { el, state, detach } = setup();
    detach();
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: 50, cancelable: true, bubbles: true }));
    el.dispatchEvent(pointer('pointerdown', 1, 0, 0));
    el.dispatchEvent(pointer('pointermove', 1, 50, 50));
    expect(state.camera).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});
