import { describe, expect, it } from 'vitest';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  clampZoom,
  panBy,
  pinch,
  screenToWorld,
  worldToScreen,
  zoomAt,
  zoomBy,
  type Camera,
  type Point,
} from './camera';

const cameras: Camera[] = [
  { x: 0, y: 0, zoom: 1 },
  { x: -40, y: 25, zoom: 0.5 },
  { x: 1234.5, y: -987.25, zoom: 3 },
  { x: 10, y: 10, zoom: MAX_ZOOM },
];
const points: Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 50 },
  { x: 333.3, y: 777.7 },
];

function expectPoint(actual: Point, expected: Point) {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
}

describe('screenToWorld dan worldToScreen', () => {
  it.each(cameras)('bolak-balik kembali ke titik semula (kamera %o)', (camera) => {
    for (const p of points) {
      expectPoint(worldToScreen(camera, screenToWorld(camera, p)), p);
      expectPoint(screenToWorld(camera, worldToScreen(camera, p)), p);
    }
  });

  it('pojok kiri-atas layar adalah (x, y) kamera', () => {
    expectPoint(screenToWorld({ x: 7, y: -3, zoom: 2 }, { x: 0, y: 0 }), { x: 7, y: -3 });
  });

  it('zoom 2: 100 piksel layar = 50 satuan dunia', () => {
    expectPoint(screenToWorld({ x: 0, y: 0, zoom: 2 }, { x: 100, y: 0 }), { x: 50, y: 0 });
  });
});

describe('clampZoom', () => {
  it('menjepit ke batas', () => {
    expect(clampZoom(0.001)).toBe(MIN_ZOOM);
    expect(clampZoom(100)).toBe(MAX_ZOOM);
    expect(clampZoom(2)).toBe(2);
  });

  it('NaN jatuh ke 1', () => {
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});

describe('panBy', () => {
  it('isi bergeser sejauh jari pada zoom 1', () => {
    const next = panBy({ x: 0, y: 0, zoom: 1 }, 30, -10);
    expect(next).toEqual({ x: -30, y: 10, zoom: 1 });
  });

  it('pada zoom 2, geser 10 piksel = 5 satuan dunia', () => {
    expect(panBy({ x: 0, y: 0, zoom: 2 }, 10, 0).x).toBe(-5);
  });

  it('titik dunia ikut bergeser tepat sejauh jari', () => {
    const camera: Camera = { x: 5, y: 5, zoom: 4 };
    const world = { x: 20, y: 30 };
    const before = worldToScreen(camera, world);
    const after = worldToScreen(panBy(camera, 12, -8), world);
    expectPoint(after, { x: before.x + 12, y: before.y - 8 });
  });
});

describe('zoomAt', () => {
  it.each(cameras)('titik di bawah jari tetap diam (kamera %o)', (camera) => {
    for (const p of points) {
      const world = screenToWorld(camera, p);
      for (const zoom of [0.2, 1, 2.5, 7]) {
        expectPoint(worldToScreen(zoomAt(camera, p, zoom), world), p);
      }
    }
  });

  it('titik tetap diam juga saat zoom dijepit', () => {
    const camera: Camera = { x: 3, y: 4, zoom: 1 };
    const p = { x: 200, y: 120 };
    const world = screenToWorld(camera, p);
    const zoomed = zoomAt(camera, p, 1000);
    expect(zoomed.zoom).toBe(MAX_ZOOM);
    expectPoint(worldToScreen(zoomed, world), p);
    const shrunk = zoomAt(camera, p, 0.0001);
    expect(shrunk.zoom).toBe(MIN_ZOOM);
    expectPoint(worldToScreen(shrunk, world), p);
  });

  it('zoomBy mengalikan zoom', () => {
    expect(zoomBy({ x: 0, y: 0, zoom: 2 }, { x: 0, y: 0 }, 1.5).zoom).toBe(3);
  });
});

describe('pinch', () => {
  const camera: Camera = { x: -40, y: -40, zoom: 1 };
  const prev = [
    { x: 100, y: 100 },
    { x: 200, y: 100 },
  ] as const;

  it('jarak dua kali lipat menggandakan zoom', () => {
    const next = [
      { x: 50, y: 100 },
      { x: 250, y: 100 },
    ] as const;
    expect(pinch(camera, prev, next).zoom).toBeCloseTo(2, 9);
  });

  it('titik dunia di titik tengah lama berakhir di titik tengah baru', () => {
    const next = [
      { x: 150, y: 220 },
      { x: 400, y: 260 },
    ] as const;
    const world = screenToWorld(camera, { x: 150, y: 100 });
    const result = pinch(camera, prev, next);
    expectPoint(worldToScreen(result, world), { x: 275, y: 240 });
  });

  it('jari digeser tanpa ubah jarak: hanya geser, zoom sama', () => {
    const next = [
      { x: 130, y: 90 },
      { x: 230, y: 90 },
    ] as const;
    const result = pinch(camera, prev, next);
    expect(result.zoom).toBeCloseTo(1, 9);
    expectPoint(result, { x: camera.x - 30, y: camera.y + 10 });
  });

  it('zoom dijepit tetapi titik tengah tetap terkunci', () => {
    const next = [
      { x: 0, y: 100 },
      { x: 10000, y: 100 },
    ] as const;
    const world = screenToWorld(camera, { x: 150, y: 100 });
    const result = pinch(camera, prev, next);
    expect(result.zoom).toBe(MAX_ZOOM);
    expectPoint(worldToScreen(result, world), { x: 5000, y: 100 });
  });

  it('jarak nol tidak mengubah zoom dan tidak menghasilkan NaN', () => {
    const same = [
      { x: 100, y: 100 },
      { x: 100, y: 100 },
    ] as const;
    const result = pinch(camera, same, prev);
    expect(result.zoom).toBe(1);
    expect(Number.isFinite(result.x) && Number.isFinite(result.y)).toBe(true);
    const collapsed = pinch(camera, prev, same);
    expect(collapsed.zoom).toBe(1);
  });
});
