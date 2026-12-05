export interface PdfPageRenderResult {
  dataUrl: string;
  width: number;
  height: number;
}

export interface LoadedPdfDocument {
  pageCount: number;
  renderPage: (pageNumber: number, scale?: number) => Promise<PdfPageRenderResult>;
  destroy: () => void;
}

/**
 * Muat berkas PDF secara malas (lazy-load pdfjs-dist) dan siapkan perender halaman
 * menjadi Data URL agar dapat ditangkap ke papan tulis secara offline.
 */
export async function loadPdfDocument(file: File): Promise<LoadedPdfDocument> {
  const [pdfjs, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const doc = await loadingTask.promise;

  return {
    pageCount: doc.numPages,
    async renderPage(pageNumber: number, scale = 1.5): Promise<PdfPageRenderResult> {
      const clamped = Math.max(1, Math.min(doc.numPages, Math.floor(pageNumber)));
      const page = await doc.getPage(clamped);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Konteks kanvas tidak tersedia untuk merender PDF');
      }
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      return {
        dataUrl: canvas.toDataURL('image/png'),
        width: canvas.width,
        height: canvas.height,
      };
    },
    destroy() {
      void loadingTask.destroy();
    },
  };
}
