import { panBy, pinch, zoomAt, type Camera, type Point } from './camera';

/** Melacak jari/pointer dan mengubah kamera: satu pointer = geser, dua pointer = cubit. */
export class GestureTracker {
  private pointers: { id: number; p: Point }[] = [];

  get count(): number {
    return this.pointers.length;
  }

  down(id: number, p: Point): void {
    this.pointers = this.pointers.filter((entry) => entry.id !== id);
    this.pointers.push({ id, p });
  }

  up(id: number): void {
    this.pointers = this.pointers.filter((entry) => entry.id !== id);
  }

  /** Mengembalikan objek kamera yang sama bila tidak ada perubahan. */
  move(id: number, p: Point, camera: Camera, panWithOnePointer: boolean): Camera {
    const entry = this.pointers.find((candidate) => candidate.id === id);
    if (!entry) return camera;

    const prevFirst = this.pointers[0]?.p;
    const prevSecond = this.pointers[1]?.p;
    const prev = entry.p;
    entry.p = p;

    if (this.pointers.length === 1) {
      return panWithOnePointer ? panBy(camera, p.x - prev.x, p.y - prev.y) : camera;
    }
    // Hanya dua pointer pertama yang menggerakkan cubit; pointer ketiga diabaikan.
    if (entry !== this.pointers[0] && entry !== this.pointers[1]) return camera;
    const nextFirst = this.pointers[0]?.p;
    const nextSecond = this.pointers[1]?.p;
    if (!prevFirst || !prevSecond || !nextFirst || !nextSecond) return camera;
    return pinch(camera, [prevFirst, prevSecond], [nextFirst, nextSecond]);
  }
}

const LINE_PX = 16;
const PAGE_PX = 400;

/** deltaMode 0 = piksel, 1 = baris, 2 = halaman. */
export function wheelPixels(deltaMode: number, delta: number): number {
  if (deltaMode === 1) return delta * LINE_PX;
  if (deltaMode === 2) return delta * PAGE_PX;
  return delta;
}

/** Faktor zoom dari deltaY roda (ctrl+roda atau cubit trackpad). Dijepit supaya satu klik roda tidak melompat. */
export function wheelZoomFactor(deltaY: number): number {
  const clamped = Math.min(30, Math.max(-30, deltaY));
  return Math.exp(-clamped * 0.01);
}

export interface GestureTarget {
  getCamera(): Camera;
  setCamera(camera: Camera): void;
  /** Bawaan true. Setelah ada alat gambar (Fase 2), satu pointer dipakai menulis, bukan menggeser. */
  panWithOnePointer?: boolean;
}

/** Pasang geser, cubit, dan roda pada elemen. Elemen perlu `touch-action: none` (kelas `.kanvas`). */
export function attachGestures(el: HTMLElement, target: GestureTarget): () => void {
  const tracker = new GestureTracker();
  const panWithOnePointer = () => target.panWithOnePointer ?? true;

  const local = (e: { clientX: number; clientY: number }): Point => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    tracker.down(e.pointerId, local(e));
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // pointer sudah tidak aktif; tidak apa-apa
    }
  };

  const onMove = (e: PointerEvent) => {
    const camera = target.getCamera();
    const next = tracker.move(e.pointerId, local(e), camera, panWithOnePointer());
    if (next !== camera) target.setCamera(next);
  };

  const onEnd = (e: PointerEvent) => {
    tracker.up(e.pointerId);
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      // sudah dilepas
    }
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const camera = target.getCamera();
    if (e.ctrlKey || e.metaKey) {
      const factor = wheelZoomFactor(wheelPixels(e.deltaMode, e.deltaY));
      target.setCamera(zoomAt(camera, local(e), camera.zoom * factor));
    } else {
      target.setCamera(panBy(camera, -wheelPixels(e.deltaMode, e.deltaX), -wheelPixels(e.deltaMode, e.deltaY)));
    }
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onEnd);
  el.addEventListener('pointercancel', onEnd);
  el.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onEnd);
    el.removeEventListener('pointercancel', onEnd);
    el.removeEventListener('wheel', onWheel);
  };
}
