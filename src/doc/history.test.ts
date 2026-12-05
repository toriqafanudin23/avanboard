import { describe, expect, it, vi } from 'vitest';
import type { StrokeData } from '../ink/types';
import {
  createAddCommand,
  createDocumentStore,
  createRemoveCommand,
  createUpdateCommand,
} from './history';

function stroke(id: string, x = 0): StrokeData {
  return {
    id,
    version: 1,
    anchor: null,
    color: 'hitam',
    size: 6,
    points: [
      { x, y: 0, pressure: 0.5, t: 0 },
      { x: x + 10, y: 10, pressure: 0.5, t: 16 },
    ],
    options: { thinning: 0.5, smoothing: 0.6, streamline: 0.4, simulatePressure: false },
    bounds: { left: x - 3, top: -3, right: x + 13, bottom: 13 },
  };
}

describe('DocumentStore & riwayat perintah (K10)', () => {
  it('tambah, urungkan, dan ulangi bekerja dan mengembalikan daerah kotor', () => {
    const doc = createDocumentStore();
    const s1 = stroke('s1', 0);
    const s2 = stroke('s2', 100);

    const listener = vi.fn();
    doc.subscribe(listener);

    doc.execute(createAddCommand([s1]));
    doc.execute(createAddCommand([s2]));
    expect(doc.getElements().map((e) => e.id)).toEqual(['s1', 's2']);
    expect(doc.canUndo()).toBe(true);
    expect(doc.canRedo()).toBe(false);

    const undoDirty = doc.undo();
    expect(undoDirty).toEqual([s2.bounds]);
    expect(doc.getElements().map((e) => e.id)).toEqual(['s1']);
    expect(doc.canRedo()).toBe(true);

    doc.redo();
    expect(doc.getElements().map((e) => e.id)).toEqual(['s1', 's2']);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('hapus dan urungkan memulihkan urutan indeks asli', () => {
    const doc = createDocumentStore();
    const s1 = stroke('s1', 0);
    const s2 = stroke('s2', 50);
    const s3 = stroke('s3', 100);
    doc.execute(createAddCommand([s1, s2, s3]));

    doc.execute(createRemoveCommand(new Set(['s1', 's3'])));
    expect(doc.getElements().map((e) => e.id)).toEqual(['s2']);

    doc.undo();
    expect(doc.getElements().map((e) => e.id)).toEqual(['s1', 's2', 's3']);
  });

  it('ubah elemen memperbarui tanpa menyentuh elemen lain dan bisa diurungkan/diulangi', () => {
    const doc = createDocumentStore();
    const s1 = stroke('s1', 0);
    const s2 = stroke('s2', 50);
    doc.execute(createAddCommand([s1, s2]));

    const s1Moved: StrokeData = { ...s1, version: 2, bounds: { left: 20, top: 20, right: 36, bottom: 36 } };
    const dirty = doc.execute(createUpdateCommand([{ before: s1, after: s1Moved }]));
    expect(dirty).toEqual([s1.bounds, s1Moved.bounds]);
    expect(doc.getElements()[0]).toBe(s1Moved);
    expect(doc.getElements()[1]).toBe(s2);

    doc.undo();
    expect(doc.getElements()[0]).toBe(s1);
    doc.redo();
    expect(doc.getElements()[0]).toBe(s1Moved);
  });

  it('perintah baru setelah undo membersihkan tumpukan redo', () => {
    const doc = createDocumentStore();
    doc.execute(createAddCommand([stroke('a')]));
    doc.undo();
    expect(doc.canRedo()).toBe(true);

    doc.execute(createAddCommand([stroke('b')]));
    expect(doc.canRedo()).toBe(false);
    expect(doc.getElements().map((e) => e.id)).toEqual(['b']);
  });
});
