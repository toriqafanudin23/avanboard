export function sanitizeDpr(dpr: number): number {
  return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
}

export function computeBackingSize(cssWidth: number, cssHeight: number, dpr: number) {
  const scale = sanitizeDpr(dpr);
  return {
    width: Math.max(0, Math.round(cssWidth * scale)),
    height: Math.max(0, Math.round(cssHeight * scale)),
    dpr: scale,
  };
}

/** Samakan ukuran bitmap dengan ukuran CSS x DPR. Mengembalikan true bila berubah (bitmap terhapus). */
export function fitCanvas(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number, dpr: number): boolean {
  const { width, height } = computeBackingSize(cssWidth, cssHeight, dpr);
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

/** Pantau ukuran elemen. Tanpa ResizeObserver: ukur sekali, lalu ikuti resize jendela. */
export function watchSize(el: Element, onSize: (width: number, height: number) => void): () => void {
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) onSize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }
  const measure = () => {
    const rect = el.getBoundingClientRect();
    onSize(rect.width, rect.height);
  };
  measure();
  window.addEventListener('resize', measure);
  return () => {
    window.removeEventListener('resize', measure);
  };
}

/** Panggil `onChange` saat devicePixelRatio berubah (zoom peramban, pindah monitor). */
export function watchDpr(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => undefined;
  let disposed = false;
  let mql: MediaQueryList | null = null;

  function handler() {
    if (disposed) return;
    onChange();
    arm();
  }
  function arm() {
    mql?.removeEventListener('change', handler);
    mql = window.matchMedia(`(resolution: ${sanitizeDpr(window.devicePixelRatio)}dppx)`);
    mql.addEventListener('change', handler);
  }
  arm();

  return () => {
    disposed = true;
    mql?.removeEventListener('change', handler);
  };
}
