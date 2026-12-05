export const AUTOSAVE_DELAY_MS = 2500;

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

export interface AutosaveOptions {
  delayMs?: number;
  onSave: () => Promise<void>;
  onStatusChange?: (status: SaveStatus) => void;
}

export interface AutosaveController {
  getStatus(): SaveStatus;
  markDirty(): void;
  flush(): Promise<void>;
  dispose(): void;
}

/**
 * Penjadwal simpan otomatis (K11): menunggu sekitar 2,5 detik setelah berhenti menulis
 * sebelum menyimpan ke IndexedDB.
 */
export function createAutosave(options: AutosaveOptions): AutosaveController {
  const delayMs = options.delayMs ?? AUTOSAVE_DELAY_MS;
  let status: SaveStatus = 'saved';
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  let inFlight: Promise<void> | null = null;

  const setStatus = (next: SaveStatus) => {
    if (status === next) return;
    status = next;
    options.onStatusChange?.(next);
  };

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const runSave = async (): Promise<void> => {
    if (disposed) return;
    clearTimer();
    if (inFlight) {
      await inFlight;
      if (status !== 'dirty') return;
    }
    setStatus('saving');
    const task = (async () => {
      try {
        await options.onSave();
        if (!disposed) {
          setStatus('saved');
        }
      } catch {
        if (!disposed) {
          setStatus('error');
        }
      } finally {
        inFlight = null;
      }
    })();
    inFlight = task;
    await task;
  };

  return {
    getStatus: () => status,
    markDirty() {
      if (disposed) return;
      setStatus('dirty');
      clearTimer();
      timer = setTimeout(() => {
        void runSave();
      }, delayMs);
    },
    async flush() {
      if (disposed) return;
      clearTimer();
      if (status === 'dirty' || status === 'error') {
        await runSave();
      } else if (inFlight) {
        await inFlight;
      }
    },
    dispose() {
      disposed = true;
      clearTimer();
    },
  };
}
