import { describe, expect, it, vi } from 'vitest';
import { createStrokeSession } from '../ink/session';
import type { StrokeData } from '../ink/types';
import { createFakeContext } from '../test/fakeCanvas';
import { drawCommittedLayer, drawOverlayLayer } from './render';
import { TileCache, type PenColorMap } from './tiles';

const COLORS: PenColorMap = {
  hitam: 'black',
  ungu: 'purple',
  biru: 'blue',
  merah: 'red',
  hijau: 'green',
  oranye: 'orange',
};

describe('drawCommittedLayer', () => {
  it('membersihkan kanvas saat belum ada goresan tanpa menggambar ubin', () => {
    const ctx = createFakeContext() as unknown as CanvasRenderingContext2D;
    const cache = new TileCache();
    const renderSpy = vi.spyOn(cache, 'render');

    drawCommittedLayer(ctx, { x: -40, y: -40, zoom: 1 }, { width: 300, height: 200 }, 2, [], COLORS, cache);
    expect(ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 600, 400);
    expect(renderSpy).not.toHaveBeenCalled();
  });

  it('memasang transformasi kamera*DPR lalu memanggil tileCache.render', () => {
    const ctx = createFakeContext() as unknown as CanvasRenderingContext2D;
    const cache = new TileCache();
    const renderSpy = vi.spyOn(cache, 'render').mockImplementation(() => undefined);
    const stroke: StrokeData = {
      id: 's1',
      version: 1,
      anchor: null,
      color: 'hitam',
      size: 6,
      points: [{ x: 0, y: 0, pressure: 0.5, t: 0 }],
      options: { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false },
      bounds: { left: -3, top: -3, right: 3, bottom: 3 },
    };

    drawCommittedLayer(ctx, { x: -40, y: -40, zoom: 1 }, { width: 300, height: 200 }, 2, [stroke], COLORS, cache);
    expect(ctx.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 80, 80);
    expect(renderSpy).toHaveBeenCalledTimes(1);
  });
});

describe('drawOverlayLayer', () => {
  it('hanya membersihkan overlay bila tidak ada goresan hidup', () => {
    const ctx = createFakeContext() as unknown as CanvasRenderingContext2D;
    drawOverlayLayer(ctx, { x: 0, y: 0, zoom: 1 }, { width: 300, height: 200 }, 2, null, COLORS);
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 600, 400);
    expect(ctx.fill).not.toHaveBeenCalled();
  });

  it('menggambar goresan hidup beserta prediksi pada overlay', () => {
    const ctx = createFakeContext() as unknown as CanvasRenderingContext2D;
    const session = createStrokeSession({ id: 'live', color: 'ungu', pointerType: 'pen', initialPressure: 0.6 });
    session.addSamples(
      [
        { x: 10, y: 10, pressure: 0.6, t: 0 },
        { x: 30, y: 20, pressure: 0.6, t: 16 },
      ],
      { x: 0, y: 0, zoom: 1 },
    );

    drawOverlayLayer(ctx, { x: 0, y: 0, zoom: 1 }, { width: 300, height: 200 }, 2, session, COLORS);
    expect(ctx.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0);
    expect(ctx.fillStyle).toBe('purple');
    expect(ctx.fill).toHaveBeenCalledTimes(1);
  });
});
