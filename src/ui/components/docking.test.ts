import { describe, expect, it } from 'vitest';
import { resolveNearestDock } from './docking';

describe('resolveNearestDock', () => {
  it('memilih tepi terdekat (atas, bawah, kiri, kanan)', () => {
    expect(resolveNearestDock(500, 20, 1000, 800)).toBe('top');
    expect(resolveNearestDock(500, 770, 1000, 800)).toBe('bottom');
    expect(resolveNearestDock(30, 400, 1000, 800)).toBe('left');
    expect(resolveNearestDock(970, 400, 1000, 800)).toBe('right');
  });
});
