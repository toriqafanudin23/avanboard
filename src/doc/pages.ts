import { INITIAL_CAMERA, type Camera } from '../canvas/camera';
import type { BoardElement } from './types';

export interface PageData {
  id: string;
  title: string;
  elements: BoardElement[];
  camera: Camera;
}

export interface BoardDocument {
  id: string;
  version: 1;
  title: string;
  updatedAt: number;
  activePageIndex: number;
  pages: PageData[];
}

export const DEFAULT_BOARD_ID = 'papan-utama';

export function createBlankPage(id: string, title: string): PageData {
  return {
    id,
    title,
    elements: [],
    camera: { ...INITIAL_CAMERA },
  };
}

export function createInitialDocument(id = DEFAULT_BOARD_ID, nowMs = Date.now()): BoardDocument {
  return {
    id,
    version: 1,
    title: 'Papan Tulis',
    updatedAt: nowMs,
    activePageIndex: 0,
    pages: [createBlankPage('hal-1', 'Halaman 1')],
  };
}

export interface PageManager {
  getDocument(nowMs?: number): BoardDocument;
  getPages(): readonly PageData[];
  getActivePageIndex(): number;
  getActivePage(): PageData;
  updateActivePage(elements: readonly BoardElement[], camera: Camera): void;
  addPage(): number;
  goToPage(index: number): boolean;
  deletePage(index: number): boolean;
  /** Gandakan halaman `index` (disisipkan tepat sesudahnya, lalu jadi aktif). */
  duplicatePage(index: number): number;
  loadDocument(doc: BoardDocument): void;
}

/** Mengelola daftar halaman papan tulis (tambah, pindah, hapus) dan sinkronisasi kamera/elemen aktif. */
export function createPageManager(initial?: BoardDocument): PageManager {
  let doc: BoardDocument = initial ? cloneDoc(initial) : createInitialDocument();
  let pageSeq = doc.pages.length;

  const clampIndex = (idx: number) => Math.max(0, Math.min(doc.pages.length - 1, idx));

  return {
    getDocument(nowMs = Date.now()) {
      return {
        ...doc,
        updatedAt: nowMs,
        pages: doc.pages.map((p) => ({
          ...p,
          camera: { ...p.camera },
          elements: p.elements.slice(),
        })),
      };
    },
    getPages: () => doc.pages,
    getActivePageIndex: () => doc.activePageIndex,
    getActivePage: () => doc.pages[doc.activePageIndex],
    updateActivePage(elements, camera) {
      const current = doc.pages[doc.activePageIndex];
      if (!current) return;
      doc.pages[doc.activePageIndex] = {
        ...current,
        elements: elements.slice(),
        camera: { ...camera },
      };
    },
    addPage() {
      pageSeq += 1;
      const page = createBlankPage(`hal-${pageSeq}-${Date.now()}`, `Halaman ${doc.pages.length + 1}`);
      doc.pages.push(page);
      doc.activePageIndex = doc.pages.length - 1;
      return doc.activePageIndex;
    },
    goToPage(index) {
      if (index < 0 || index >= doc.pages.length || index === doc.activePageIndex) return false;
      doc.activePageIndex = index;
      return true;
    },
    deletePage(index) {
      if (doc.pages.length <= 1 || index < 0 || index >= doc.pages.length) return false;
      doc.pages.splice(index, 1);
      doc.activePageIndex = clampIndex(doc.activePageIndex > index ? doc.activePageIndex - 1 : doc.activePageIndex);
      return true;
    },
    duplicatePage(index) {
      const source = doc.pages[index];
      if (!source) return doc.activePageIndex;
      pageSeq += 1;
      const copy: PageData = {
        id: `hal-${pageSeq}-${Date.now()}`,
        title: `${source.title} (salinan)`,
        camera: { ...source.camera },
        elements: JSON.parse(JSON.stringify(source.elements)) as BoardElement[],
      };
      doc.pages.splice(index + 1, 0, copy);
      doc.activePageIndex = index + 1;
      return doc.activePageIndex;
    },
    loadDocument(next) {
      doc = cloneDoc(next);
      doc.activePageIndex = clampIndex(doc.activePageIndex);
      pageSeq = Math.max(pageSeq, doc.pages.length);
    },
  };
}

function cloneDoc(doc: BoardDocument): BoardDocument {
  return {
    ...doc,
    pages:
      doc.pages.length > 0
        ? doc.pages.map((p) => ({
            ...p,
            camera: { ...p.camera },
            elements: p.elements.slice(),
          }))
        : [createBlankPage('hal-1', 'Halaman 1')],
  };
}
