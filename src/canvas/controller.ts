import { INITIAL_CAMERA, zoomBy, type Camera } from './camera';
import { attachGestures } from './gestures';
import { drawScene, readSceneColors } from './render';
import { createScheduler } from './scheduler';
import { fitCanvas, sanitizeDpr, watchDpr, watchSize } from './viewport';

export interface CanvasControllerOptions {
  /** Bawaan true (Fase 1 belum punya alat gambar). */
  panWithOnePointer?: boolean;
  getDpr?: () => number;
}

export interface CanvasController {
  getCamera(): Camera;
  subscribe(listener: (camera: Camera) => void): () => void;
  /** Zoom di sekitar titik tengah kanvas. */
  zoomBy(factor: number): void;
  resetCamera(): void;
  dispose(): void;
}

/** Menyatukan ukuran/DPR, kamera, gestur, dan penjadwal gambar. Tanpa React. */
export function createCanvasController(
  canvas: HTMLCanvasElement,
  options: CanvasControllerOptions = {},
): CanvasController {
  const getDpr = options.getDpr ?? (() => window.devicePixelRatio);
  const ctx = canvas.getContext('2d');
  const colors = readSceneColors(canvas);
  const listeners = new Set<(camera: Camera) => void>();

  let camera: Camera = INITIAL_CAMERA;
  let size = { width: 0, height: 0 };
  let dpr = sanitizeDpr(getDpr());

  const draw = () => {
    if (!ctx || size.width === 0 || size.height === 0) return;
    drawScene(ctx, camera, size, dpr, colors);
  };

  const scheduler = createScheduler(
    draw,
    (callback) => requestAnimationFrame(callback),
    (handle) => {
      cancelAnimationFrame(handle);
    },
  );

  // Mengubah ukuran bitmap menghapus isinya: gambar langsung (sinkron) supaya tidak berkedip.
  const refit = () => {
    dpr = sanitizeDpr(getDpr());
    fitCanvas(canvas, size.width, size.height, dpr);
    scheduler.cancel();
    draw();
  };

  const setCamera = (next: Camera) => {
    camera = next;
    [...listeners].forEach((listener) => {
      listener(next);
    });
    scheduler.request();
  };

  const stopSize = watchSize(canvas, (width, height) => {
    size = { width, height };
    refit();
  });
  const stopDpr = watchDpr(refit);
  const detachGestures = attachGestures(canvas, {
    getCamera: () => camera,
    setCamera,
    panWithOnePointer: options.panWithOnePointer ?? true,
  });

  return {
    getCamera: () => camera,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    zoomBy(factor) {
      setCamera(zoomBy(camera, { x: size.width / 2, y: size.height / 2 }, factor));
    },
    resetCamera() {
      setCamera(INITIAL_CAMERA);
    },
    dispose() {
      stopSize();
      stopDpr();
      detachGestures();
      scheduler.cancel();
      listeners.clear();
    },
  };
}
