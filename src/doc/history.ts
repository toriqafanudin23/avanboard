import type { Rect } from '../canvas/grid';
import type { BoardElement } from './types';

export interface ElementPatch {
  before: BoardElement;
  after: BoardElement;
}

/**
 * Perintah riwayat (K10): menyimpan hanya delta elemen yang ditambah/dihapus/diubah,
 * tanpa menyalin seluruh larik elemen dokumen pada setiap langkah riwayat.
 */
export interface HistoryCommand {
  readonly label: string;
  do(elements: BoardElement[]): Rect[];
  undo(elements: BoardElement[]): Rect[];
}

interface IndexedElement {
  index: number;
  element: BoardElement;
}

export function createAddCommand(added: readonly BoardElement[], label = 'tambah'): HistoryCommand {
  const items = added.slice();
  return {
    label,
    do(elements) {
      for (const item of items) {
        elements.push(item);
      }
      return items.map((item) => item.bounds);
    },
    undo(elements) {
      const idSet = new Set(items.map((item) => item.id));
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        if (idSet.has(elements[i].id)) {
          elements.splice(i, 1);
        }
      }
      return items.map((item) => item.bounds);
    },
  };
}

export function createRemoveCommand(targetIds: ReadonlySet<string>, label = 'hapus'): HistoryCommand {
  let removed: IndexedElement[] = [];
  return {
    label,
    do(elements) {
      removed = [];
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        if (targetIds.has(elements[i].id)) {
          removed.push({ index: i, element: elements[i] });
          elements.splice(i, 1);
        }
      }
      // Simpan urutan naik agar penyisipan ulang memulihkan posisi asli persis
      removed.reverse();
      return removed.map((entry) => entry.element.bounds);
    },
    undo(elements) {
      for (const entry of removed) {
        const idx = Math.min(entry.index, elements.length);
        elements.splice(idx, 0, entry.element);
      }
      return removed.map((entry) => entry.element.bounds);
    },
  };
}

export function createUpdateCommand(patches: readonly ElementPatch[], label = 'ubah'): HistoryCommand {
  const entries = patches.slice();
  const dirty = entries.flatMap((p) => [p.before.bounds, p.after.bounds]);

  const apply = (elements: BoardElement[], useAfter: boolean) => {
    const map = new Map<string, BoardElement>();
    for (const p of entries) {
      map.set(p.before.id, useAfter ? p.after : p.before);
    }
    for (let i = 0; i < elements.length; i += 1) {
      const replacement = map.get(elements[i].id);
      if (replacement) {
        elements[i] = replacement;
      }
    }
    return dirty;
  };

  return {
    label,
    do(elements) {
      return apply(elements, true);
    },
    undo(elements) {
      return apply(elements, false);
    },
  };
}

export interface DocumentListenerEvent {
  elements: readonly BoardElement[];
  dirtyRects: Rect[] | 'all';
}

export interface DocumentStore {
  getElements(): readonly BoardElement[];
  execute(command: HistoryCommand): Rect[];
  undo(): Rect[] | null;
  redo(): Rect[] | null;
  canUndo(): boolean;
  canRedo(): boolean;
  replaceAll(next: readonly BoardElement[]): void;
  clearHistory(): void;
  subscribe(listener: (event: DocumentListenerEvent) => void): () => void;
}

const DEFAULT_MAX_HISTORY = 200;

export function createDocumentStore(maxHistory = DEFAULT_MAX_HISTORY): DocumentStore {
  let elements: BoardElement[] = [];
  const undoStack: HistoryCommand[] = [];
  const redoStack: HistoryCommand[] = [];
  const listeners = new Set<(event: DocumentListenerEvent) => void>();

  const notify = (dirtyRects: Rect[] | 'all') => {
    const snapshot = elements.slice();
    [...listeners].forEach((listener) => {
      listener({ elements: snapshot, dirtyRects });
    });
  };

  return {
    getElements: () => elements,
    execute(command) {
      const dirty = command.do(elements);
      undoStack.push(command);
      if (undoStack.length > maxHistory) {
        undoStack.shift();
      }
      redoStack.length = 0;
      notify(dirty);
      return dirty;
    },
    undo() {
      const command = undoStack.pop();
      if (!command) return null;
      const dirty = command.undo(elements);
      redoStack.push(command);
      notify(dirty);
      return dirty;
    },
    redo() {
      const command = redoStack.pop();
      if (!command) return null;
      const dirty = command.do(elements);
      undoStack.push(command);
      notify(dirty);
      return dirty;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    replaceAll(next) {
      elements = next.slice();
      undoStack.length = 0;
      redoStack.length = 0;
      notify('all');
    },
    clearHistory() {
      undoStack.length = 0;
      redoStack.length = 0;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
