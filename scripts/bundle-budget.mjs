// Murni: menilai total JS awal (gzip) terhadap anggaran.

/**
 * @param {{ name: string, gzipBytes: number, initial: boolean }[]} assets
 * @param {{ initialJsGzipKB: number }} budget
 * @returns {{ ok: boolean, message: string }}
 */
export function evaluateBudget(assets, budget) {
  const limitKB = budget?.initialJsGzipKB;
  if (typeof limitKB !== 'number' || !Number.isFinite(limitKB) || limitKB <= 0) {
    return { ok: false, message: 'anggaran tidak valid: initialJsGzipKB harus angka positif' };
  }

  const initial = assets.filter((asset) => asset.initial);
  if (initial.length === 0) {
    return {
      ok: false,
      message: 'tidak ada aset awal: dist kosong atau manifest tanpa entri. Jalankan "npm run build" dulu.',
    };
  }

  const totalBytes = initial.reduce((sum, asset) => sum + asset.gzipBytes, 0);
  const totalKB = (totalBytes / 1024).toFixed(1);

  if (totalBytes > limitKB * 1024) {
    return { ok: false, message: `JS awal ${totalKB} KB gzip melewati anggaran ${limitKB} KB` };
  }
  return { ok: true, message: `JS awal ${totalKB} KB gzip dari anggaran ${limitKB} KB` };
}
