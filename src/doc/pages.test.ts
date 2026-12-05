import type { BoardElement } from './types';
import { describe, expect, it } from 'vitest';
import { createInitialDocument, createPageManager } from './pages';

describe('createPageManager', () => {
  it('memulai dengan 1 halaman, bisa menambah, berpindah, dan menghapus halaman dengan aman', () => {
    const mgr = createPageManager(createInitialDocument('doc-1', 100));
    expect(mgr.getPages()).toHaveLength(1);
    expect(mgr.getActivePageIndex()).toBe(0);

    // Tidak bisa menghapus halaman terakhir
    expect(mgr.deletePage(0)).toBe(false);

    const idx2 = mgr.addPage();
    expect(idx2).toBe(1);
    expect(mgr.getPages()).toHaveLength(2);
    expect(mgr.getActivePageIndex()).toBe(1);

    expect(mgr.goToPage(0)).toBe(true);
    expect(mgr.getActivePageIndex()).toBe(0);
    expect(mgr.goToPage(5)).toBe(false);

    expect(mgr.deletePage(0)).toBe(true);
    expect(mgr.getPages()).toHaveLength(1);
    expect(mgr.getActivePageIndex()).toBe(0);
  });

  it('menyimpan kamera dan elemen per halaman saat berpindah halaman', () => {
    const mgr = createPageManager();
    mgr.updateActivePage([], { x: 100, y: 200, zoom: 2 });
    mgr.addPage();
    expect(mgr.getActivePage().camera.zoom).toBe(1);
    mgr.goToPage(0);
    expect(mgr.getActivePage().camera).toEqual({ x: 100, y: 200, zoom: 2 });
  });

  it('menggandakan halaman: isi salinan terpisah dari aslinya dan jadi aktif', () => {
    const mgr = createPageManager();
    const el = {
      kind: 'shape',
      id: 'b-1',
      version: 1,
      anchor: null,
      shape: 'rect',
      color: 'hitam',
      size: 4,
      x1: 0,
      y1: 0,
      x2: 10,
      y2: 10,
      bounds: { left: 0, top: 0, right: 10, bottom: 10 },
    } as unknown as BoardElement;
    mgr.updateActivePage([el], { x: 5, y: 6, zoom: 1.5 });
    expect(mgr.duplicatePage(0)).toBe(1);
    expect(mgr.getPages()).toHaveLength(2);
    expect(mgr.getActivePageIndex()).toBe(1);
    const [orig, copy] = mgr.getPages();
    expect(copy.title).toBe('Halaman 1 (salinan)');
    expect(copy.id).not.toBe(orig.id);
    expect(copy.camera).toEqual({ x: 5, y: 6, zoom: 1.5 });
    expect(copy.elements).toEqual(orig.elements);
    expect(copy.elements[0]).not.toBe(orig.elements[0]);
  });
});
