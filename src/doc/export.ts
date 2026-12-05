import type { Rect } from '../canvas/grid';
import { drawBoardElement, type PenColorMap } from '../canvas/tiles';
import { getStrokeGeometry } from '../ink/contour';
import { HIGHLIGHTER_ALPHA } from '../ink/types';
import type { PageData } from './pages';
import { isFormulaElement, isImageElement, isShapeElement, isVideoElement, type BoardElement, type ShapeElement } from './types';

const EXPORT_PAD = 32;
const DEFAULT_EXPORT_RECT: Rect = { left: 0, top: 0, right: 800, bottom: 600 };

export function computeExportBounds(elements: readonly BoardElement[]): Rect {
  if (elements.length === 0) return { ...DEFAULT_EXPORT_RECT };
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const el of elements) {
    if (el.bounds.left < left) left = el.bounds.left;
    if (el.bounds.top < top) top = el.bounds.top;
    if (el.bounds.right > right) right = el.bounds.right;
    if (el.bounds.bottom > bottom) bottom = el.bounds.bottom;
  }
  return {
    left: left - EXPORT_PAD,
    top: top - EXPORT_PAD,
    right: Math.max(left + 100, right) + EXPORT_PAD,
    bottom: Math.max(top + 100, bottom) + EXPORT_PAD,
  };
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function shapeToSvg(el: ShapeElement, colorCss: string): string {
  const stroke = escapeAttr(colorCss);
  const sw = el.size.toFixed(2);
  const common = `fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;

  if (el.shape === 'line') {
    return `<line x1="${el.x1.toFixed(2)}" y1="${el.y1.toFixed(2)}" x2="${el.x2.toFixed(2)}" y2="${el.y2.toFixed(2)}" ${common} />`;
  }

  if (el.shape === 'arrow') {
    const dx = el.x2 - el.x1;
    const dy = el.y2 - el.y1;
    const len = Math.hypot(dx, dy);
    let d = `M${el.x1.toFixed(2)},${el.y1.toFixed(2)} L${el.x2.toFixed(2)},${el.y2.toFixed(2)}`;
    if (len > 1) {
      const angle = Math.atan2(dy, dx);
      const head = Math.min(len * 0.45, Math.max(10, el.size * 2.8));
      const spread = Math.PI / 6;
      const ax1 = el.x2 - head * Math.cos(angle - spread);
      const ay1 = el.y2 - head * Math.sin(angle - spread);
      const ax2 = el.x2 - head * Math.cos(angle + spread);
      const ay2 = el.y2 - head * Math.sin(angle + spread);
      d += ` M${ax1.toFixed(2)},${ay1.toFixed(2)} L${el.x2.toFixed(2)},${el.y2.toFixed(2)} L${ax2.toFixed(2)},${ay2.toFixed(2)}`;
    }
    return `<path d="${d}" ${common} />`;
  }

  const cx = (el.x1 + el.x2) / 2;
  const cy = (el.y1 + el.y2) / 2;
  const w = Math.abs(el.x2 - el.x1);
  const h = Math.abs(el.y2 - el.y1);
  const x = Math.min(el.x1, el.x2);
  const y = Math.min(el.y1, el.y2);
  const deg = (el.rotation * 180) / Math.PI;
  const transform = el.rotation !== 0 ? ` transform="rotate(${deg.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})"` : '';

  if (el.shape === 'rect') {
    return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" ${common}${transform} />`;
  }
  if (el.shape === 'triangle') {
    const pts = `${cx.toFixed(2)},${y.toFixed(2)} ${(x + w).toFixed(2)},${(y + h).toFixed(2)} ${x.toFixed(2)},${(y + h).toFixed(2)}`;
    return `<polygon points="${pts}" ${common}${transform} />`;
  }
  return `<ellipse cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="${Math.max(0.5, w / 2).toFixed(2)}" ry="${Math.max(0.5, h / 2).toFixed(2)}" ${common}${transform} />`;
}

/** Ekspor satu halaman menjadi string SVG mandiri (siap unduh). */
export function exportPageToSvg(page: PageData, colors: PenColorMap, backgroundCss: string): string {
  const bounds = computeExportBounds(page.elements);
  const width = Math.max(1, Math.ceil(bounds.right - bounds.left));
  const height = Math.max(1, Math.ceil(bounds.bottom - bounds.top));
  const bg = escapeAttr(backgroundCss);

  const items: string[] = [];
  for (const el of page.elements) {
    if (isFormulaElement(el)) {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const rot = el.rotation !== 0 ? ` transform="rotate(${((el.rotation * 180) / Math.PI).toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})"` : '';
      items.push(
        `<text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" fill="${escapeAttr(colors[el.color])}" font-size="${Math.max(12, Math.round(el.fontSize))}" text-anchor="middle" dominant-baseline="central"${rot}>${escapeAttr(el.latex)}</text>`,
      );
    } else if (isVideoElement(el)) {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      items.push(
        `<rect x="${el.x.toFixed(2)}" y="${el.y.toFixed(2)}" width="${el.width.toFixed(2)}" height="${el.height.toFixed(2)}" fill="none" stroke="${escapeAttr(colors.ungu)}" stroke-width="1.5" />`,
        `<text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" fill="${escapeAttr(colors.hitam)}" font-size="14" text-anchor="middle" dominant-baseline="central">${escapeAttr(el.title || 'Video')}</text>`,
      );
    } else if (isImageElement(el)) {
      items.push(
        `<image href="${escapeAttr(el.src)}" x="${el.x.toFixed(2)}" y="${el.y.toFixed(2)}" width="${el.width.toFixed(2)}" height="${el.height.toFixed(2)}" />`,
      );
    } else if (isShapeElement(el)) {
      items.push(shapeToSvg(el, colors[el.color]));
    } else {
      const geom = getStrokeGeometry(el);
      if (!geom.svgPath) continue;
      const fill = escapeAttr(colors[el.color]);
      const opacity = el.tool === 'highlighter' ? ` fill-opacity="${HIGHLIGHTER_ALPHA}"` : '';
      items.push(`<path d="${geom.svgPath}" fill="${fill}"${opacity} />`);
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.left.toFixed(2)} ${bounds.top.toFixed(2)} ${width} ${height}" width="${width}" height="${height}">`,
    `<rect x="${bounds.left.toFixed(2)}" y="${bounds.top.toFixed(2)}" width="${width}" height="${height}" fill="${bg}" />`,
    ...items,
    '</svg>',
  ].join('\n');
}

function renderPageToCanvas(
  page: PageData,
  colors: PenColorMap,
  backgroundCss: string,
  scale = 2,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const bounds = computeExportBounds(page.elements);
  const width = Math.max(1, Math.ceil(bounds.right - bounds.left));
  const height = Math.max(1, Math.ceil(bounds.bottom - bounds.top));

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, width, height };

  ctx.fillStyle = backgroundCss;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);
  for (const el of page.elements) {
    drawBoardElement(ctx, el, colors, { drawDomFallbacks: true });
  }
  return { canvas, width, height };
}

/** Ekspor satu halaman menjadi Blob PNG beresolusi tinggi. */
export async function exportPageToPng(
  page: PageData,
  colors: PenColorMap,
  backgroundCss: string,
  scale = 2,
): Promise<Blob> {
  const { canvas } = renderPageToCanvas(page, colors, backgroundCss, scale);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat berkas PNG'));
    }, 'image/png');
  });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export interface PdfJpegPage {
  widthPt: number;
  heightPt: number;
  pixelWidth: number;
  pixelHeight: number;
  jpegBytes: Uint8Array;
}

/**
 * Bangun dokumen PDF 1.4 multi-halaman secara murni dari gambar JPEG per halaman.
 * Tanpa dependensi eksternal, berjalan 100% offline.
 */
export function buildPdfFromJpegPages(pages: readonly PdfJpegPage[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // indeks 0 untuk objek bebas
  let bytePos = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    bytePos += bytes.length;
  };
  const pushText = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const pageCount = pages.length;
  const pageRefs: string[] = [];
  for (let i = 0; i < pageCount; i += 1) {
    pageRefs.push(`${3 + i * 3} 0 R`);
  }

  // Objek 1: Catalog
  offsets.push(bytePos);
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Objek 2: Pages
  offsets.push(bytePos);
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  for (let i = 0; i < pageCount; i += 1) {
    const page = pages[i];
    const pageObj = 3 + i * 3;
    const imgObj = pageObj + 1;
    const contentObj = pageObj + 2;
    const w = page.widthPt.toFixed(2);
    const h = page.heightPt.toFixed(2);

    offsets.push(bytePos);
    pushText(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`,
    );

    offsets.push(bytePos);
    pushText(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushText('\nendstream\nendobj\n');

    const stream = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    offsets.push(bytePos);
    pushText(`${contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  const xrefPos = bytePos;
  pushText(`xref\n0 ${offsets.length}\n`);
  pushText('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushText(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const total = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    total.set(c, cursor);
    cursor += c.length;
  }
  return total;
}

/** Ekspor seluruh halaman dokumen menjadi Blob PDF multi-halaman. */
export function exportDocumentToPdf(
  pages: readonly PageData[],
  colors: PenColorMap,
  backgroundCss: string,
  scale = 2,
): Blob {
  const jpegPages: PdfJpegPage[] = pages.map((page) => {
    const { canvas, width, height } = renderPageToCanvas(page, colors, backgroundCss, scale);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return {
      widthPt: width * 0.75,
      heightPt: height * 0.75,
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      jpegBytes: dataUrlToBytes(dataUrl),
    };
  });
  const bytes = buildPdfFromJpegPages(jpegPages);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buffer], { type: 'application/pdf' });
}
