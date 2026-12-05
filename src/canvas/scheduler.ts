export interface Scheduler {
  /** Minta satu gambar ulang di frame berikut. Banyak permintaan sebelum frame jadi satu. */
  request(): void;
  cancel(): void;
  readonly pending: boolean;
}

export function createScheduler(
  draw: () => void,
  raf: (callback: () => void) => number,
  caf: (handle: number) => void,
): Scheduler {
  let handle: number | null = null;
  return {
    request() {
      if (handle !== null) return;
      handle = raf(() => {
        handle = null; // dulu null, supaya draw boleh minta frame berikutnya
        draw();
      });
    },
    cancel() {
      if (handle === null) return;
      caf(handle);
      handle = null;
    },
    get pending() {
      return handle !== null;
    },
  };
}
