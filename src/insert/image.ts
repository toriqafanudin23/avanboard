export function fitMediaDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxScreenPx: number,
  zoom: number,
): { width: number; height: number } {
  const safeZoom = zoom > 0 ? zoom : 1;
  const w = naturalWidth > 0 ? naturalWidth : 320;
  const h = naturalHeight > 0 ? naturalHeight : 240;
  const maxDim = Math.max(w, h);
  const targetMaxWorld = maxScreenPx / safeZoom;
  const scale = maxDim > targetMaxWorld ? targetMaxWorld / maxDim : 1 / safeZoom;
  return {
    width: Math.max(40, w * scale),
    height: Math.max(40, h * scale),
  };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca berkas'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas'));
    reader.readAsDataURL(file);
  });
}

export function measureImageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (typeof Image !== 'function') {
      resolve({ width: 320, height: 240 });
      return;
    }
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 320,
        height: img.naturalHeight || 240,
      });
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}
