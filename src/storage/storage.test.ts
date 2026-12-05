import { describe, expect, it, vi } from 'vitest';
import { createInitialDocument } from '../doc/pages';
import { AUTOSAVE_DELAY_MS, createAutosave } from './autosave';
import { loadBoardFromDb, requestPersistentStorage, saveBoardToDb } from './db';

describe('createAutosave (K11)', () => {
  it('menyimpan otomatis 2,5 detik setelah berhenti menulis dan mereset jeda saat ada tulisan baru', async () => {
    vi.useFakeTimers();
    try {
      const onSave = vi.fn().mockResolvedValue(undefined);
      const statuses: string[] = [];
      const autosave = createAutosave({
        onSave,
        onStatusChange: (s) => statuses.push(s),
      });

      autosave.markDirty();
      await vi.advanceTimersByTimeAsync(1500);
      expect(onSave).not.toHaveBeenCalled();

      // Menulis lagi me-reset timer 2,5 detik
      autosave.markDirty();
      await vi.advanceTimersByTimeAsync(2000);
      expect(onSave).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 2000);
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(autosave.getStatus()).toBe('saved');
      expect(statuses).toContain('dirty');
      expect(statuses).toContain('saving');
      expect(statuses[statuses.length - 1]).toBe('saved');
      autosave.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('flush menyimpan seketika dan menandai error bila onSave gagal', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('disk penuh')).mockResolvedValueOnce(undefined);
    const autosave = createAutosave({ onSave });
    autosave.markDirty();
    await autosave.flush();
    expect(autosave.getStatus()).toBe('error');

    await autosave.flush();
    expect(autosave.getStatus()).toBe('saved');
    autosave.dispose();
  });
});

describe('db & persistent storage', () => {
  it('saveBoardToDb dan loadBoardFromDb aman bila indexedDB tidak tersedia', async () => {
    expect(await saveBoardToDb(createInitialDocument())).toBe(false);
    expect(await loadBoardFromDb('papan-utama')).toBeNull();
  });

  it('requestPersistentStorage memanggil navigator.storage.persist bila tersedia', async () => {
    expect(await requestPersistentStorage()).toBe(false);
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { ...navigator, storage: { persist } });
    expect(await requestPersistentStorage()).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
  });
});
