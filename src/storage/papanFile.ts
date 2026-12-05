import { createBlankPage, type BoardDocument, type PageData } from '../doc/pages';

export const PAPAN_FILE_FORMAT = 'papan-tulis';
export const PAPAN_FILE_VERSION = 1;

export interface PapanFileEnvelope {
  format: typeof PAPAN_FILE_FORMAT;
  version: typeof PAPAN_FILE_VERSION;
  exportedAt: number;
  document: BoardDocument;
}

export function serializePapanFile(doc: BoardDocument, exportedAt = Date.now()): string {
  const envelope: PapanFileEnvelope = {
    format: PAPAN_FILE_FORMAT,
    version: PAPAN_FILE_VERSION,
    exportedAt,
    document: doc,
  };
  return JSON.stringify(envelope, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidPage(value: unknown): value is PageData {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || typeof value.title !== 'string') return false;
  if (!Array.isArray(value.elements)) return false;
  if (!isRecord(value.camera)) return false;
  const { x, y, zoom } = value.camera;
  return typeof x === 'number' && typeof y === 'number' && typeof zoom === 'number' && zoom > 0;
}

export function parsePapanFile(raw: string): BoardDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Berkas .papan bukan JSON yang valid');
  }

  if (!isRecord(parsed) || parsed.format !== PAPAN_FILE_FORMAT || parsed.version !== PAPAN_FILE_VERSION) {
    throw new Error('Format berkas .papan tidak dikenali');
  }

  const doc = parsed.document;
  if (!isRecord(doc) || typeof doc.id !== 'string' || doc.version !== 1 || !Array.isArray(doc.pages)) {
    throw new Error('Struktur dokumen di berkas .papan tidak valid');
  }

  if (doc.pages.length === 0 || !doc.pages.every(isValidPage)) {
    throw new Error('Data halaman di berkas .papan rusak atau kosong');
  }

  const rawIdx = typeof doc.activePageIndex === 'number' ? doc.activePageIndex : 0;
  const activePageIndex = Math.max(0, Math.min(doc.pages.length - 1, Math.floor(rawIdx)));

  return {
    id: doc.id,
    version: 1,
    title: typeof doc.title === 'string' ? doc.title : 'Papan Tulis',
    updatedAt: typeof doc.updatedAt === 'number' ? doc.updatedAt : Date.now(),
    activePageIndex,
    pages: doc.pages.map((p) => ({
      ...createBlankPage(p.id, p.title),
      elements: p.elements.slice(),
      camera: { ...p.camera },
    })),
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
