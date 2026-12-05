import { describe, expect, it } from 'vitest';
import type { Camera } from '../canvas/camera';
import { createStrokeSession } from './session';

const camera: Camera = { x: 100, y: 50, zoom: 2 };

describe('createStrokeSession', () => {
  it('menyaring di ruang layar, membuang titik berdekatan, lalu mengubah ke koordinat dunia', () => {
    const session = createStrokeSession({
      id: 'st-1',
      color: 'biru',
      pointerType: 'pen',
      initialPressure: 0.7,
      params: { minStepPx: 2 },
    });

    session.addSamples(
      [
        { x: 20, y: 10, pressure: 0.5, t: 0 },
        { x: 20.4, y: 10.2, pressure: 0.5, t: 4 },
        { x: 30, y: 20, pressure: 0.8, t: 16 },
        { x: 50, y: 40, pressure: 0.9, t: 32 },
      ],
      camera,
    );

    expect(session.rawPointCount).toBe(4);
    expect(session.keptPointCount).toBe(3);

    const stroke = session.finish();
    expect(stroke).not.toBeNull();
    expect(stroke?.id).toBe('st-1');
    expect(stroke?.version).toBe(1);
    expect(stroke?.anchor).toBeNull();
    expect(stroke?.color).toBe('biru');
    expect(stroke?.options.simulatePressure).toBe(false);
    // Titik pertama (screen 20,10) dengan kamera (100, 50, zoom 2) -> world (110, 55)
    expect(stroke?.points[0]).toMatchObject({ x: 110, y: 55 });
  });

  it('titik prediksi memperpanjang pratinjau tanpa masuk ke goresan akhir', () => {
    const session = createStrokeSession({
      id: 'st-2',
      color: 'hitam',
      pointerType: 'pen',
      initialPressure: 0.6,
    });

    session.addSamples(
      [
        { x: 0, y: 0, pressure: 0.6, t: 0 },
        { x: 20, y: 0, pressure: 0.6, t: 16 },
      ],
      { x: 0, y: 0, zoom: 1 },
    );
    expect(session.keptPointCount).toBe(2);

    session.setPredicted(
      [
        { x: 35, y: 0, pressure: 0.6, t: 24 },
        { x: 50, y: 0, pressure: 0.6, t: 32 },
      ],
      { x: 0, y: 0, zoom: 1 },
    );
    expect(session.getPreviewPoints().length).toBeGreaterThan(2);
    expect(session.getPreviewOutline().length).toBeGreaterThan(4);

    // Prediksi tidak masuk ke hasil akhir
    const finished = session.finish();
    expect(finished?.points).toHaveLength(2);
  });

  it('mouse memakai tekanan simulasi dan thinningSimulated', () => {
    const session = createStrokeSession({
      id: 'st-3',
      color: 'merah',
      pointerType: 'mouse',
      initialPressure: 0.5,
      params: { thinningPen: 0.7, thinningSimulated: 0.25 },
    });
    session.addSamples([{ x: 10, y: 10, pressure: 0.5, t: 0 }], { x: 0, y: 0, zoom: 1 });
    const finished = session.finish();
    expect(finished?.options.simulatePressure).toBe(true);
    expect(finished?.options.thinning).toBe(0.25);
  });

  it('menghaluskan tekanan dan flush() menutup ujung goresan tepat di titik akhir', () => {
    const session = createStrokeSession({
      id: 'st-4',
      color: 'hitam',
      pointerType: 'pen',
      initialPressure: 0.5,
      params: { minCutoff: 1, beta: 0, pressureMs: 30 },
    });
    session.addSamples(
      [
        { x: 0, y: 0, pressure: 0.5, t: 0 },
        { x: 100, y: 0, pressure: 1.0, t: 16 },
      ],
      { x: 0, y: 0, zoom: 1 },
    );
    // Tekanan dihaluskan: belum langsung melompat ke 1.0
    const beforeFlush = session.getPreviewPoints();
    expect(beforeFlush[1]?.pressure).toBeLessThan(1.0);
    expect(beforeFlush[1]?.pressure).toBeGreaterThan(0.5);

    // flush() menambahkan titik mentah terakhir karena filter masih tertinggal di belakang 100
    session.flush({ x: 0, y: 0, zoom: 1 });
    const finished = session.finish();
    expect(finished?.points[finished.points.length - 1]?.x).toBe(100);
  });
});
