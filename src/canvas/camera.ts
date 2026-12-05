export interface Point {
  x: number;
  y: number;
}

/** (x, y) = koordinat dunia di pojok kiri-atas kanvas. Layar = (dunia - kamera) * zoom, dalam piksel CSS. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;
export const INITIAL_CAMERA: Camera = { x: -40, y: -40, zoom: 1 };

export function clampZoom(zoom: number): number {
  if (Number.isNaN(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(camera: Camera, screen: Point): Point {
  return { x: camera.x + screen.x / camera.zoom, y: camera.y + screen.y / camera.zoom };
}

export function worldToScreen(camera: Camera, world: Point): Point {
  return { x: (world.x - camera.x) * camera.zoom, y: (world.y - camera.y) * camera.zoom };
}

/** Isi kanvas bergeser (dx, dy) piksel layar mengikuti jari. */
export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom };
}

/** Ganti zoom; titik dunia di bawah `screen` tetap diam. Zoom dijepit ke [MIN_ZOOM, MAX_ZOOM]. */
export function zoomAt(camera: Camera, screen: Point, zoom: number): Camera {
  const next = clampZoom(zoom);
  const world = screenToWorld(camera, screen);
  return { x: world.x - screen.x / next, y: world.y - screen.y / next, zoom: next };
}

export function zoomBy(camera: Camera, screen: Point, factor: number): Camera {
  return zoomAt(camera, screen, camera.zoom * factor);
}

type Pair = readonly [Point, Point];

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const midpoint = ([a, b]: Pair): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Cubit dua jari: zoom mengikuti perubahan jarak, geser mengikuti titik tengah.
 * Titik dunia di bawah titik tengah lama berakhir tepat di bawah titik tengah baru.
 */
export function pinch(camera: Camera, prev: Pair, next: Pair): Camera {
  const dPrev = distance(prev[0], prev[1]);
  const dNext = distance(next[0], next[1]);
  const zoom = dPrev > 0 && dNext > 0 ? clampZoom((camera.zoom * dNext) / dPrev) : camera.zoom;
  const world = screenToWorld(camera, midpoint(prev));
  const to = midpoint(next);
  return { x: world.x - to.x / zoom, y: world.y - to.y / zoom, zoom };
}
