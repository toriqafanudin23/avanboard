import { describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../test/fakeCanvas';
import { INITIAL_CAMERA } from './camera';
import { createCanvasController } from './controller';

function setup(dpr = 2, mode: 'pen' | 'pan' = 'pen') {
  const fake = installFakeCanvas();
  const committed = document.createElement('canvas');
  const overlay = document.createElement('canvas');
  const controller = createCanvasController(committed, {
    overlayCanvas: overlay,
    mode,
    getDpr: () => dpr,
  });
  return { ...fake, committed, overlay, controller };
}

function pointerEvent(
  type: string,
  opts: {
    id?: number;
    x?: number;
    y?: number;
    pointerType?: string;
    button?: number;
    buttons?: number;
    shiftKey?: boolean;
    pressure?: number;
    timeStamp?: number;
    width?: number;
    height?: number;
    coalesced?: { clientX: number; clientY: number; pressure: number; timeStamp: number }[];
    predicted?: { clientX: number; clientY: number; pressure: number; timeStamp: number }[];
  } = {},
) {
  const ev = new MouseEvent(type, {
    clientX: opts.x ?? 0,
    clientY: opts.y ?? 0,
    button: opts.button ?? 0,
    buttons: opts.buttons ?? 0,
    shiftKey: opts.shiftKey ?? false,
    bubbles: true,
  });
  Object.defineProperty(ev, 'timeStamp', { value: opts.timeStamp ?? 10 });
  return Object.assign(ev, {
    pointerId: opts.id ?? 1,
    pointerType: opts.pointerType ?? 'pen',
    pressure: opts.pressure ?? 0.6,
    width: opts.width ?? 1,
    height: opts.height ?? 1,
    getCoalescedEvents: opts.coalesced ? () => opts.coalesced : undefined,
    getPredictedEvents: opts.predicted ? () => opts.predicted : undefined,
  });
}

describe('createCanvasController (Fase 2)', () => {
  it('belum menggambar sebelum ukuran diketahui', () => {
    const { ctx, controller } = setup();
    expect(ctx.setTransform).not.toHaveBeenCalled();
    expect(controller.getCamera()).toEqual(INITIAL_CAMERA);
  });

  it('menyamakan ukuran bitmap kedua kanvas dengan CSS x DPR', () => {
    const { committed, overlay, resize } = setup(2);
    resize(300, 200);
    expect([committed.width, committed.height]).toEqual([600, 400]);
    expect([overlay.width, overlay.height]).toEqual([600, 400]);
  });

  it('menulis dengan pointer capture, titik gabungan, prediksi, lalu commit ke strokes', () => {
    const { overlay, resize, controller, flushFrames, ctx } = setup(1, 'pen');
    resize(400, 300);
    const setCapture = vi.fn();
    overlay.setPointerCapture = setCapture;

    const strokeListener = vi.fn();
    controller.subscribeStrokes(strokeListener);

    overlay.dispatchEvent(
      pointerEvent('pointerdown', { id: 1, x: 50, y: 50, pointerType: 'pen', pressure: 0.5, timeStamp: 0 }),
    );
    expect(setCapture).toHaveBeenCalledWith(1);

    overlay.dispatchEvent(
      pointerEvent('pointermove', {
        id: 1,
        x: 90,
        y: 80,
        pointerType: 'pen',
        timeStamp: 16,
        coalesced: [
          { clientX: 65, clientY: 60, pressure: 0.6, timeStamp: 8 },
          { clientX: 90, clientY: 80, pressure: 0.7, timeStamp: 16 },
        ],
        predicted: [{ clientX: 110, clientY: 95, pressure: 0.7, timeStamp: 24 }],
      }),
    );

    flushFrames();
    expect(ctx.fill).toHaveBeenCalled();

    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 95, y: 85, pointerType: 'pen', timeStamp: 24 }));
    flushFrames();

    expect(controller.getStrokes()).toHaveLength(1);
    expect(strokeListener).toHaveBeenCalledTimes(1);
    expect(controller.getStrokes()[0]?.points.length).toBeGreaterThanOrEqual(3);
  });

  it('menolak telapak (sentuh berarea lebar) sehingga tidak menulis', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);

    overlay.dispatchEvent(
      pointerEvent('pointerdown', {
        id: 2,
        x: 80,
        y: 80,
        pointerType: 'touch',
        width: 50,
        height: 50,
        timeStamp: 10,
      }),
    );
    overlay.dispatchEvent(
      pointerEvent('pointermove', { id: 2, x: 140, y: 120, pointerType: 'touch', timeStamp: 26 }),
    );
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 2, x: 140, y: 120, pointerType: 'touch', timeStamp: 32 }));
    flushFrames();

    expect(controller.getStrokes()).toHaveLength(0);
  });

  it('mode Pena saja tidak menulis dengan sentuhan, tetapi dua jari tetap mencubit kamera', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);
    controller.setPenOnly(true);

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100, pointerType: 'touch', timeStamp: 0 }));
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 2, x: 200, y: 100, pointerType: 'touch', timeStamp: 10 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 2, x: 300, y: 100, pointerType: 'touch', timeStamp: 26 }));
    flushFrames();

    expect(controller.getCamera().zoom).toBeGreaterThan(1);
    expect(controller.getStrokes()).toHaveLength(0);
  });

  it('sentuhan jari kedua membatalkan goresan sentuh sementara dan beralih ke cubit', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100, pointerType: 'touch', timeStamp: 0 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 105, y: 102, pointerType: 'touch', timeStamp: 8 }));
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 2, x: 200, y: 100, pointerType: 'touch', timeStamp: 16 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 2, x: 300, y: 100, pointerType: 'touch', timeStamp: 32 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 105, y: 102, pointerType: 'touch', timeStamp: 40 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 2, x: 300, y: 100, pointerType: 'touch', timeStamp: 40 }));
    flushFrames();

    expect(controller.getCamera().zoom).toBeGreaterThan(1);
    expect(controller.getStrokes()).toHaveLength(0);
  });

  it('mode pan menggeser kamera dengan satu pointer tanpa menulis', () => {
    const { overlay, resize, controller } = setup(1, 'pan');
    resize(400, 300);

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100, pointerType: 'mouse' }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 130, y: 120, pointerType: 'mouse' }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 130, y: 120, pointerType: 'mouse' }));

    expect(controller.getCamera()).toEqual({ x: -70, y: -60, zoom: 1 });
    expect(controller.getStrokes()).toHaveLength(0);
  });

  it('merekam masukan JSON dan clearStrokes mengosongkan papan', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);
    controller.startRecording();

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 20, y: 20, pointerType: 'pen', timeStamp: 0 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 50, y: 40, pointerType: 'pen', timeStamp: 16 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 50, y: 40, pointerType: 'pen', timeStamp: 24 }));
    flushFrames();

    const rec = controller.stopRecording();
    expect(rec?.events.map((e) => e.type)).toEqual(['down', 'move', 'up']);
    expect(controller.getStrokes()).toHaveLength(1);

    controller.clearStrokes();
    expect(controller.getStrokes()).toHaveLength(0);
  });

  it('zoomBy, resetCamera, wheel, dan dispose bekerja bersih', () => {
    const { overlay, resize, controller, flushFrames, pendingFrames } = setup(2, 'pen');
    resize(300, 200);
    controller.zoomBy(2);
    expect(controller.getCamera()).toEqual({ x: 35, y: 10, zoom: 2 });
    flushFrames();

    controller.resetCamera();
    expect(controller.getCamera()).toEqual(INITIAL_CAMERA);

    overlay.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 40, cancelable: true }));
    expect(controller.getCamera()).toEqual({ x: -40, y: 0, zoom: 1 });

    controller.zoomBy(1.5);
    expect(pendingFrames()).toBe(1);
    controller.dispose();
    expect(pendingFrames()).toBe(0);
  });

  it('tanpa konteks 2D tidak melempar', () => {
    const fake = installFakeCanvas();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const canvas = document.createElement('canvas');
    const controller = createCanvasController(canvas, { getDpr: () => 1 });
    expect(() => {
      fake.resize(300, 200);
      controller.zoomBy(2);
      fake.flushFrames();
    }).not.toThrow();
  });
});

describe('createCanvasController (Fase 3: Alat dasar & riwayat)', () => {
  it('stabilo menyimpan goresan dengan tool highlighter dan bisa diurungkan/diulangi', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);
    controller.setTool('highlighter');
    controller.setColor('oranye');
    controller.setWidth('tebal');

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 40, y: 40, timeStamp: 0 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 140, y: 40, timeStamp: 16 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 140, y: 40, timeStamp: 32 }));
    flushFrames();

    expect(controller.getStrokes()).toHaveLength(1);
    expect(controller.getStrokes()[0]?.tool).toBe('highlighter');
    expect(controller.getStrokes()[0]?.color).toBe('oranye');
    expect(controller.canUndo()).toBe(true);

    expect(controller.undo()).toBe(true);
    expect(controller.getElements()).toHaveLength(0);
    expect(controller.canRedo()).toBe(true);

    expect(controller.redo()).toBe(true);
    expect(controller.getElements()).toHaveLength(1);
  });

  it('luruskan otomatis: tahan 500 ms di akhir goresan mengubah goresan jadi bentuk garis', () => {
    vi.useFakeTimers();
    try {
      const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
      resize(400, 300);

      overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 50, y: 50, timeStamp: 0 }));
      overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 120, y: 52, timeStamp: 16 }));
      overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 200, y: 50, timeStamp: 32 }));

      vi.advanceTimersByTime(520);
      flushFrames();

      overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 200, y: 50, timeStamp: 552 }));
      flushFrames();

      const els = controller.getElements();
      expect(els).toHaveLength(1);
      expect(els[0]?.kind).toBe('shape');
      if (els[0]?.kind === 'shape') {
        expect(els[0].shape).toBe('line');
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('alat bentuk menggambar persegi dan panah, serta penghapus + tombol samping pena menghapusnya', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);

    controller.setTool('shape');
    controller.setShapeKind('rect');
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 50, y: 50 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 150, y: 120 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 150, y: 120 }));
    flushFrames();
    expect(controller.getElements()).toHaveLength(1);

    // Tombol samping pena menghapus langsung walau alat aktif masih Pena/Bentuk
    controller.setTool('pen');
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 2, x: 50, y: 80, pointerType: 'pen', button: 2, buttons: 2 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 2, x: 52, y: 82, pointerType: 'pen', buttons: 2 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 2, x: 52, y: 82, pointerType: 'pen' }));
    flushFrames();

    expect(controller.getElements()).toHaveLength(0);
    expect(controller.getTool()).toBe('pen');

    // Urungkan mengembalikan persegi
    controller.undo();
    expect(controller.getElements()).toHaveLength(1);
  });

  it('pilih, geser, ubah ukuran, salin, tempel, dan hapus bekerja serta dapat diurungkan', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(500, 400);

    controller.setTool('shape');
    controller.setShapeKind('rect');
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 100 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 200, y: 160 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 200, y: 160 }));
    flushFrames();

    // Pilih dan geser persegi (+40, +30)
    controller.setTool('select');
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 100, y: 120 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 140, y: 150 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 140, y: 150 }));
    flushFrames();

    const moved = controller.getElements()[0];
    expect(moved?.kind).toBe('shape');
    if (moved?.kind === 'shape') {
      // Kamera awal (-40, -40) -> layar (100, 100) = dunia (60, 60) -> +40,+30 = (100, 90)
      expect(moved.x1).toBe(100);
      expect(moved.y1).toBe(90);
    }

    // Salin & tempel
    expect(controller.copySelection()).toBe(1);
    expect(controller.pasteSelection()).toBe(1);
    expect(controller.getElements()).toHaveLength(2);

    // Hapus hasil tempel lewat tombol/pintasan
    expect(controller.deleteSelection()).toBe(true);
    expect(controller.getElements()).toHaveLength(1);

    // Urungkan hapus -> kembali 2
    controller.undo();
    expect(controller.getElements()).toHaveLength(2);
  });

  it('laser tidak menambah elemen ke dokumen', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);
    controller.setTool('laser');

    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 80, y: 80 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 150, y: 100 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 150, y: 100 }));
    flushFrames();

    expect(controller.getElements()).toHaveLength(0);
  });

  it('ketuk dua jari mengurungkan langkah terakhir dan pintasan Ctrl+Z / Ctrl+Shift+Z bekerja', () => {
    const { overlay, resize, controller, flushFrames } = setup(1, 'pen');
    resize(400, 300);

    // Gambar 1 garis
    controller.setTool('shape');
    controller.setShapeKind('line');
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 1, x: 50, y: 50 }));
    overlay.dispatchEvent(pointerEvent('pointermove', { id: 1, x: 150, y: 50 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 1, x: 150, y: 50 }));
    flushFrames();
    expect(controller.getElements()).toHaveLength(1);

    // Ketuk dua jari -> undo
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 10, x: 100, y: 200, pointerType: 'touch', timeStamp: 100 }));
    overlay.dispatchEvent(pointerEvent('pointerdown', { id: 11, x: 160, y: 200, pointerType: 'touch', timeStamp: 120 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 10, x: 100, y: 200, pointerType: 'touch', timeStamp: 180 }));
    overlay.dispatchEvent(pointerEvent('pointerup', { id: 11, x: 160, y: 200, pointerType: 'touch', timeStamp: 200 }));
    expect(controller.getElements()).toHaveLength(0);

    // Ctrl+Shift+Z -> redo
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }));
    expect(controller.getElements()).toHaveLength(1);

    // Ctrl+Z -> undo
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(controller.getElements()).toHaveLength(0);
  });

  describe('lasso, grup, dan putar', () => {
    function drawRects(env: ReturnType<typeof setup>, rects: [number, number, number, number][]) {
      const { overlay, controller, flushFrames } = env;
      controller.setTool('shape');
      controller.setShapeKind('rect');
      rects.forEach(([x1, y1, x2, y2], i) => {
        const id = i + 1;
        overlay.dispatchEvent(pointerEvent('pointerdown', { id, x: x1, y: y1 }));
        overlay.dispatchEvent(pointerEvent('pointermove', { id, x: x2, y: y2 }));
        overlay.dispatchEvent(pointerEvent('pointerup', { id, x: x2, y: y2 }));
      });
      flushFrames();
    }

    function lassoAround(env: ReturnType<typeof setup>, l: number, t: number, r: number, b: number) {
      const { overlay } = env;
      const path: [number, number][] = [[l, t], [r, t], [r, b], [l, b], [l, t + 1]];
      overlay.dispatchEvent(pointerEvent('pointerdown', { id: 9, x: path[0][0], y: path[0][1] }));
      for (const [x, y] of path.slice(1)) overlay.dispatchEvent(pointerEvent('pointermove', { id: 9, x, y }));
      overlay.dispatchEvent(pointerEvent('pointerup', { id: 9, x: path[4][0], y: path[4][1] }));
    }

    it('lasso memilih hanya elemen yang terlingkar', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 140, 130], [100, 200, 140, 230], [300, 100, 340, 130]]);
      env.controller.setTool('lasso');
      lassoAround(env, 80, 180, 170, 250);
      expect(env.controller.getUiState().selectionCount).toBe(1);
    });

    it('Ctrl+G menggabungkan, mengetuk satu anggota memilih semuanya, Ctrl+Shift+G melepas', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 140, 130], [200, 200, 240, 230]]);
      env.controller.setTool('select');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
      expect(env.controller.getUiState().canGroup).toBe(true);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true }));
      const [a, b] = env.controller.getElements();
      expect(a.groupId).toBeTruthy();
      expect(a.groupId).toBe(b.groupId);
      expect(env.controller.getUiState().canGroup).toBe(false);
      expect(env.controller.getUiState().canUngroup).toBe(true);

      env.controller.clearSelection();
      env.overlay.dispatchEvent(pointerEvent('pointerdown', { id: 2, x: 100, y: 115 }));
      env.overlay.dispatchEvent(pointerEvent('pointerup', { id: 2, x: 100, y: 115 }));
      expect(env.controller.getUiState().selectionCount).toBe(2);

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, shiftKey: true }));
      expect(env.controller.getElements().every((el) => !el.groupId)).toBe(true);

      env.controller.undo();
      expect(env.controller.getElements().every((el) => Boolean(el.groupId))).toBe(true);
    });

    it('menempel grup membuat grup baru, bukan menggabung dengan yang asli', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 140, 130], [200, 200, 240, 230]]);
      env.controller.setTool('select');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
      env.controller.groupSelection();
      env.controller.copySelection();
      env.controller.pasteSelection();
      const ids = new Set(env.controller.getElements().map((el) => el.groupId));
      expect(env.controller.getElements()).toHaveLength(4);
      expect(ids.size).toBe(2);
    });

    it('rotateSelection memutar yang terpilih 90 derajat dan dapat diurungkan', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 200, 140]]);
      env.controller.setTool('select');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
      const before = env.controller.getElements()[0];
      expect(env.controller.rotateSelection(1)).toBe(true);
      const after = env.controller.getElements()[0];
      if (before.kind === 'shape' && after.kind === 'shape') {
        expect(after.rotation).toBeCloseTo(Math.PI / 2);
        expect(after.bounds.bottom - after.bounds.top).toBeGreaterThan(before.bounds.bottom - before.bounds.top);
      }
      env.controller.undo();
      const restored = env.controller.getElements()[0];
      if (restored.kind === 'shape') expect(restored.rotation).toBe(0);
    });

    it('menyeret gagang putar dengan Shift membulatkan ke 15 derajat', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 200, 140]]);
      env.controller.setTool('select');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
      // Kamera awal menggeser dunia (-40,-40): pusat kotak layar (150,120), gagang putar 28px di atas tepi atas.
      env.overlay.dispatchEvent(pointerEvent('pointerdown', { id: 3, x: 150, y: 72 }));
      env.overlay.dispatchEvent(pointerEvent('pointermove', { id: 3, x: 150 + 48 * Math.sin(0.3), y: 120 - 48 * Math.cos(0.3), shiftKey: true }));
      env.overlay.dispatchEvent(pointerEvent('pointerup', { id: 3, x: 150 + 48 * Math.sin(0.3), y: 120 - 48 * Math.cos(0.3), shiftKey: true }));
      const el = env.controller.getElements()[0];
      if (el.kind === 'shape') {
        const step = Math.PI / 12;
        expect(Math.abs(el.rotation / step - Math.round(el.rotation / step))).toBeLessThan(1e-6);
        expect(el.rotation).not.toBe(0);
      }
    });

    it('subscribePreview memberi pratinjau saat menyeret dan kosong setelah dilepas', () => {
      const env = setup(1, 'pen');
      env.resize(500, 400);
      drawRects(env, [[100, 100, 200, 140]]);
      const seen: number[] = [];
      env.controller.subscribePreview((p) => seen.push(p.length));
      env.controller.setTool('select');
      env.overlay.dispatchEvent(pointerEvent('pointerdown', { id: 5, x: 100, y: 120 }));
      env.overlay.dispatchEvent(pointerEvent('pointermove', { id: 5, x: 130, y: 150 }));
      expect(seen.some((n) => n === 1)).toBe(true);
      env.overlay.dispatchEvent(pointerEvent('pointerup', { id: 5, x: 130, y: 150 }));
      expect(seen[seen.length - 1]).toBe(0);
    });
  });
});
