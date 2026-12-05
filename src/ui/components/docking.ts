export type DockSide = 'bottom' | 'top' | 'left' | 'right';

export const DOCK_LABELS: Record<DockSide, string> = {
  top: 'Atas',
  bottom: 'Bawah',
  left: 'Kiri',
  right: 'Kanan',
};

/** Pilih tepi dok terdekat dari posisi pointer saat menyeret toolbar. */
export function resolveNearestDock(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
): DockSide {
  const distances: { side: DockSide; dist: number }[] = [
    { side: 'top', dist: Math.max(0, y) },
    { side: 'bottom', dist: Math.max(0, viewportHeight - y) },
    { side: 'left', dist: Math.max(0, x) },
    { side: 'right', dist: Math.max(0, viewportWidth - x) },
  ];
  distances.sort((a, b) => a.dist - b.dist);
  return distances[0].side;
}
