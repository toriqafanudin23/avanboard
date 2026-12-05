import { useEffect, useRef, useState } from 'react';
import { createCanvasController, MAX_ZOOM, MIN_ZOOM, type CanvasController } from '../canvas';

const ZOOM_STEP = 1.25;

const TOMBOL =
  'inline-flex h-control-phone min-w-control-phone items-center justify-center rounded-pill px-3 text-ink hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:text-placeholder wide:h-control-wide wide:min-w-control-wide';

export function Kanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<CanvasController | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = createCanvasController(canvas);
    controllerRef.current = controller;
    // Kamera hidup di pengendali, bukan di state React. Hanya angka zoom yang masuk state.
    const unsubscribe = controller.subscribe((camera) => {
      setZoom(camera.zoom);
    });
    return () => {
      unsubscribe();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const persen = Math.round(zoom * 100);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas ref={canvasRef} role="img" aria-label="Kanvas papan tulis" className="kanvas block h-full w-full" />
      <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-pill border border-line bg-surface p-1">
        <button
          type="button"
          aria-label="Perkecil"
          disabled={zoom <= MIN_ZOOM}
          onClick={() => controllerRef.current?.zoomBy(1 / ZOOM_STEP)}
          className={TOMBOL}
        >
          <span aria-hidden="true">−</span>
        </button>
        <button
          type="button"
          aria-label={`Atur ulang zoom, sekarang ${persen}%`}
          onClick={() => controllerRef.current?.resetCamera()}
          className={`${TOMBOL} tabular-nums`}
        >
          {`${persen}%`}
        </button>
        <button
          type="button"
          aria-label="Perbesar"
          disabled={zoom >= MAX_ZOOM}
          onClick={() => controllerRef.current?.zoomBy(ZOOM_STEP)}
          className={TOMBOL}
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
