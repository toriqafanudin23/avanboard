import { describe, expect, it } from 'vitest';
import { createFakeContext } from '../test/fakeCanvas';
import { hitTestSegment, pickTopElement, selectElementsInRect } from './hitTest';
import { LaserTrail } from './laser';
import { getSelectionBox, hitTestSelectionHandle } from './selection';
import type { FormulaElement, VideoElement } from '../doc/types';
import { createShapeElement } from './shapes';
import { rotateElement, scaleElement, translateElement } from './transform';
import { isPenEraserButton, resolveBoardShortcut, resolveKey } from './shortcuts';
import { SHORTCUT_LIST } from './shortcutList';
import { TwoFingerTapDetector } from './twoFingerTap';

describe('hitTest', () => {
  const line = createShapeElement({
    id: 'l1',
    shape: 'line',
    color: 'hitam',
    size: 6,
    x1: 0,
    y1: 0,
    x2: 100,
    y2: 0,
  });
  const rect = createShapeElement({
    id: 'r1',
    shape: 'rect',
    color: 'biru',
    size: 6,
    x1: 20,
    y1: 20,
    x2: 80,
    y2: 80,
  });

  it('pickTopElement memilih elemen teratas dan mengabaikan ruang kosong di tengah persegi', () => {
    expect(pickTopElement([line, rect], { x: 50, y: 0 }, 8)?.id).toBe('l1');
    expect(pickTopElement([line, rect], { x: 20, y: 50 }, 8)?.id).toBe('r1');
    expect(pickTopElement([line, rect], { x: 50, y: 50 }, 4)).toBeNull();
  });

  it('hitTestSegment dan selectElementsInRect menemukan elemen tersentuh penghapus/marquee', () => {
    expect(hitTestSegment([line, rect], { x: 50, y: -10 }, { x: 50, y: 25 }, 6).map((e) => e.id)).toEqual([
      'l1',
      'r1',
    ]);
    expect(selectElementsInRect([line, rect], { left: 15, top: 15, right: 90, bottom: 90 }).map((e) => e.id)).toEqual([
      'r1',
    ]);
  });
});

describe('selection handles', () => {
  it('mendeteksi gagang pojok dan gagang putar', () => {
    const rect = createShapeElement({
      id: 'r1',
      shape: 'rect',
      color: 'hitam',
      size: 6,
      x1: 100,
      y1: 100,
      x2: 200,
      y2: 200,
    });
    const box = getSelectionBox([rect], 1);
    expect(box).not.toBeNull();
    if (!box) return;
    expect(hitTestSelectionHandle(box, box.handles.se, 1)).toBe('se');
    expect(hitTestSelectionHandle(box, box.handles.rotate, 1)).toBe('rotate');
    expect(hitTestSelectionHandle(box, { x: 150, y: 150 }, 1)).toBeNull();
  });
});

describe('LaserTrail', () => {
  it('menggambar jejak hidup lalu memudar setelah TTL lewat', () => {
    const trail = new LaserTrail();
    const ctx = Object.assign(createFakeContext(), {
      save: () => undefined,
      restore: () => undefined,
      globalAlpha: 1,
      lineCap: 'round',
      lineJoin: 'round',
    }) as unknown as CanvasRenderingContext2D;

    trail.add(10, 10, 0);
    trail.add(40, 20, 100);
    expect(trail.draw(ctx, 1, 200, 'red')).toBe(true);
    expect(ctx.stroke).toHaveBeenCalled();
    expect(trail.draw(ctx, 1, 1000, 'red')).toBe(false);
    expect(trail.getPoints()).toHaveLength(0);
  });
});

describe('TwoFingerTapDetector', () => {
  it('mengenali ketuk dua jari cepat', () => {
    const det = new TwoFingerTapDetector();
    det.onDown(1, { x: 100, y: 100 }, 0);
    det.onDown(2, { x: 160, y: 100 }, 20);
    expect(det.onUp(1, 120)).toBe(false);
    expect(det.onUp(2, 130)).toBe(true);
  });

  it('tidak memicu undo jika jari bergerak jauh (cubit/geser)', () => {
    const det = new TwoFingerTapDetector();
    det.onDown(1, { x: 100, y: 100 }, 0);
    det.onDown(2, { x: 160, y: 100 }, 20);
    det.onMove(2, { x: 220, y: 100 });
    det.onUp(1, 120);
    expect(det.onUp(2, 130)).toBe(false);
  });
});

describe('shortcuts & pen side button', () => {
  it('memetakan Ctrl+Z, Ctrl+Shift+Z, Ctrl+C/V, Delete, dan tombol alat', () => {
    expect(resolveBoardShortcut({ key: 'z', ctrlKey: true })).toEqual({ type: 'undo' });
    expect(resolveBoardShortcut({ key: 'z', ctrlKey: true, shiftKey: true })).toEqual({ type: 'redo' });
    expect(resolveBoardShortcut({ key: 'y', ctrlKey: true }, 'windows')).toEqual({ type: 'redo' });
    expect(resolveBoardShortcut({ key: 'z', metaKey: true }, 'mac')).toEqual({ type: 'undo' });
    expect(resolveBoardShortcut({ key: 'y', metaKey: true }, 'mac')).toBeNull();
    expect(resolveBoardShortcut({ key: 'z', ctrlKey: true }, 'mac')).toBeNull();
    expect(resolveBoardShortcut({ key: 'z', ctrlKey: true, altKey: true }, 'windows')).toBeNull();
    expect(resolveBoardShortcut({ key: 'c', ctrlKey: true }, 'windows')).toEqual({ type: 'copy' });
    expect(resolveBoardShortcut({ key: 'v', ctrlKey: true }, 'windows')).toEqual({ type: 'paste' });
    expect(resolveBoardShortcut({ key: 'Delete' })).toEqual({ type: 'delete' });
    expect(resolveBoardShortcut({ key: 'p' })).toEqual({ type: 'tool', tool: 'pen' });
    expect(resolveBoardShortcut({ key: 'm' })).toEqual({ type: 'tool', tool: 'highlighter' });
    expect(resolveBoardShortcut({ key: 'e' })).toEqual({ type: 'tool', tool: 'eraser' });
    expect(resolveBoardShortcut({ key: 's' })).toEqual({ type: 'tool', tool: 'select' });
    expect(resolveBoardShortcut({ key: 'h' })).toEqual({ type: 'tool', tool: 'pan' });
    expect(resolveBoardShortcut({ key: 'b' })).toEqual({ type: 'tool', tool: 'shape' });
    expect(resolveBoardShortcut({ key: 'l' })).toEqual({ type: 'laser' });
    expect(resolveBoardShortcut({ key: ' ' })).toEqual({ type: 'holdPan' });
    expect(resolveBoardShortcut({ key: '3' })).toEqual({ type: 'color', index: 2 });
    expect(resolveBoardShortcut({ key: '7' })).toBeNull();
    expect(resolveBoardShortcut({ key: '[' })).toEqual({ type: 'width', delta: -1 });
    expect(resolveBoardShortcut({ key: ']' })).toEqual({ type: 'width', delta: 1 });
    expect(resolveBoardShortcut({ key: '=' })).toEqual({ type: 'zoom', dir: 'in' });
    expect(resolveBoardShortcut({ key: '_' })).toEqual({ type: 'zoom', dir: 'out' });
    expect(resolveBoardShortcut({ key: '0' })).toEqual({ type: 'zoom', dir: 'reset' });
    expect(resolveBoardShortcut({ key: 'x', ctrlKey: true })).toEqual({ type: 'cut' });
    expect(resolveBoardShortcut({ key: 'a', ctrlKey: true })).toEqual({ type: 'selectAll' });
    expect(resolveBoardShortcut({ key: 'd', ctrlKey: true })).toEqual({ type: 'duplicate' });
    expect(resolveBoardShortcut({ key: 's', ctrlKey: true })).toEqual({ type: 'save' });
    expect(resolveBoardShortcut({ key: 'ArrowLeft', shiftKey: true })).toEqual({ type: 'arrow', dx: -1, dy: 0, far: true });
    expect(resolveBoardShortcut({ key: 'N', shiftKey: true })).toEqual({ type: 'newPage', duplicate: true });
    expect(resolveBoardShortcut({ key: 'PageDown' })).toEqual({ type: 'page', dir: 1 });
    // Ctrl+S tetap menyimpan di kolom isian; pintasan lain tidak.
    const input = { tagName: 'INPUT' } as unknown as EventTarget;
    expect(resolveBoardShortcut({ key: 's', ctrlKey: true, target: input }, 'windows')).toEqual({ type: 'save' });
    expect(resolveBoardShortcut({ key: 'p', target: input })).toBeNull();
    expect(resolveBoardShortcut({ key: 'p', isComposing: true })).toBeNull();
    // Tata letak non-Latin: huruf dicocokkan lewat posisi fisik tombol.
    expect(resolveKey({ key: 'з', code: 'KeyP', shiftKey: false })).toBe('p');
    expect(resolveBoardShortcut({ key: 'з', code: 'KeyP' })).toEqual({ type: 'tool', tool: 'pen' });
    expect(resolveKey({ key: '&', code: 'Digit1', shiftKey: false })).toBe('1');
    expect(resolveKey({ key: '1', code: 'Digit1', shiftKey: true })).toBe('1');
    const button = { closest: () => ({}) } as unknown as EventTarget;
    expect(resolveBoardShortcut({ key: ' ', target: button })).toBeNull();
    expect(resolveBoardShortcut({ key: 'ArrowLeft', target: button })).toBeNull();
    expect(resolveBoardShortcut({ key: 'z', ctrlKey: true, target: { tagName: 'INPUT' } as unknown as EventTarget })).toBeNull();
  });

  it('mengenali tombol samping atau penghapus pena', () => {
    expect(isPenEraserButton({ pointerType: 'pen', button: 2, buttons: 2 })).toBe(true);
    expect(isPenEraserButton({ pointerType: 'pen', button: 5, buttons: 32 })).toBe(true);
    expect(isPenEraserButton({ pointerType: 'pen', button: 0, buttons: 1 })).toBe(false);
    expect(isPenEraserButton({ pointerType: 'mouse', button: 2, buttons: 2 })).toBe(false);
  });
});

describe('FormulaElement & VideoElement hitTest dan transformasi', () => {
  const formula: FormulaElement = {
    kind: 'formula',
    id: 'f1',
    version: 1,
    anchor: null,
    latex: 'x^2 + y^2 = r^2',
    color: 'hitam',
    fontSize: 28,
    x: 100,
    y: 100,
    width: 180,
    height: 60,
    rotation: 0,
    bounds: { left: 100, top: 100, right: 280, bottom: 160 },
  };
  const video: VideoElement = {
    kind: 'video',
    id: 'v1',
    version: 1,
    anchor: null,
    src: 'blob:demo',
    title: 'Video Demo',
    x: 200,
    y: 200,
    width: 320,
    height: 180,
    rotation: 0,
    bounds: { left: 200, top: 200, right: 520, bottom: 380 },
  };

  it('memilih, menggeser, menskalakan, dan memutar elemen rumus dan video', () => {
    expect(pickTopElement([formula, video], { x: 150, y: 120 }, 4)?.id).toBe('f1');
    expect(pickTopElement([formula, video], { x: 300, y: 260 }, 4)?.id).toBe('v1');

    const moved = translateElement(formula, 20, -10) as FormulaElement;
    expect(moved.x).toBe(120);
    expect(moved.y).toBe(90);
    expect(moved.bounds).toEqual({ left: 120, top: 90, right: 300, bottom: 150 });

    const scaled = scaleElement(video, { x: 200, y: 200 }, 1.5, 1.5) as VideoElement;
    expect(scaled.width).toBe(480);
    expect(scaled.height).toBe(270);

    const rotated = rotateElement(formula, { x: 190, y: 130 }, Math.PI / 4) as FormulaElement;
    expect(rotated.rotation).toBeCloseTo(Math.PI / 4);
  });
});

describe('daftar pintasan', () => {
  it('tiap entri daftar menghasilkan aksi yang dijanjikan', () => {
    for (const entry of SHORTCUT_LIST) {
      expect(resolveBoardShortcut(entry.contoh, 'windows')?.type, entry.id).toBe(entry.hasil);
    }
  });
});
