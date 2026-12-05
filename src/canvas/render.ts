import type { Camera } from './camera';
import { gridPositions, gridStep, visibleWorldRect } from './grid';

export interface SceneColors {
  grid: string;
  axis: string;
  ink: string;
  accent: string;
}

export interface SceneSize {
  width: number;
  height: number;
}

/** Warna diambil dari token (`@theme static` membuatnya selalu ada sebagai variabel CSS). */
export function readSceneColors(el: Element): SceneColors {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    grid: read('--color-grid'),
    axis: read('--color-line'),
    ink: read('--color-ink-muted'),
    accent: read('--color-accent'),
  };
}

/**
 * Gambar adegan acuan Fase 1: grid, sumbu, kotak 100x100 di titik asal.
 * `size` dalam piksel CSS. Garis selalu setebal piksel layar tetap (tebal / zoom).
 */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  size: SceneSize,
  dpr: number,
  colors: SceneColors,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size.width * dpr, size.height * dpr);

  const scale = dpr * camera.zoom;
  ctx.setTransform(scale, 0, 0, scale, -camera.x * scale, -camera.y * scale);

  const rect = visibleWorldRect(camera, size.width, size.height);
  const step = gridStep(camera.zoom);

  ctx.lineWidth = 1 / camera.zoom;
  ctx.strokeStyle = colors.grid;
  ctx.beginPath();
  for (const x of gridPositions(rect.left, rect.right, step)) {
    ctx.moveTo(x, rect.top);
    ctx.lineTo(x, rect.bottom);
  }
  for (const y of gridPositions(rect.top, rect.bottom, step)) {
    ctx.moveTo(rect.left, y);
    ctx.lineTo(rect.right, y);
  }
  ctx.stroke();

  ctx.lineWidth = 2 / camera.zoom;
  ctx.strokeStyle = colors.axis;
  ctx.beginPath();
  ctx.moveTo(0, rect.top);
  ctx.lineTo(0, rect.bottom);
  ctx.moveTo(rect.left, 0);
  ctx.lineTo(rect.right, 0);
  ctx.stroke();

  ctx.strokeStyle = colors.ink;
  ctx.strokeRect(0, 0, 100, 100);

  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 6 / camera.zoom, 0, Math.PI * 2);
  ctx.fill();
}
