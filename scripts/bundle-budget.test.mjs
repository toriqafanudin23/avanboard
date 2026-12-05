import { describe, expect, it } from 'vitest';
import { evaluateBudget } from './bundle-budget.mjs';

const budget = { initialJsGzipKB: 150 };
const asset = (kb, initial = true) => ({ name: 'a.js', gzipBytes: kb * 1024, initial });

describe('evaluateBudget', () => {
  it('lolos bila di bawah anggaran', () => {
    expect(evaluateBudget([asset(100)], budget).ok).toBe(true);
  });

  it('lolos tepat di anggaran', () => {
    expect(evaluateBudget([asset(150)], budget).ok).toBe(true);
  });

  it('gagal bila melewati anggaran dan pesan memuat ukuran serta anggaran', () => {
    const result = evaluateBudget([asset(151)], budget);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('151');
    expect(result.message).toContain('150');
  });

  it('menjumlah semua aset awal', () => {
    expect(evaluateBudget([asset(80), asset(80)], budget).ok).toBe(false);
  });

  it('aset bukan awal tidak dihitung', () => {
    expect(evaluateBudget([asset(100), asset(500, false)], budget).ok).toBe(true);
  });

  it('daftar kosong gagal dengan pesan jelas', () => {
    const result = evaluateBudget([], budget);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('tidak ada aset awal');
  });

  it('hanya aset tidak-awal juga gagal, bukan lolos diam-diam', () => {
    const result = evaluateBudget([asset(10, false)], budget);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('tidak ada aset awal');
  });

  it('anggaran tidak valid gagal', () => {
    expect(evaluateBudget([asset(1)], { initialJsGzipKB: 0 }).ok).toBe(false);
  });
});
