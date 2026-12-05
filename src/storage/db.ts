import type { BoardDocument } from '../doc/pages';

const DB_NAME = 'papan-tulis-db';
const DB_VERSION = 1;
const STORE_NAME = 'boards';

function openBoardDb(idb?: IDBFactory): Promise<IDBDatabase | null> {
  const factory = idb ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  if (!factory) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB'));
  });
}

export async function saveBoardToDb(doc: BoardDocument, idb?: IDBFactory): Promise<boolean> {
  const db = await openBoardDb(idb);
  if (!db) return false;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan papan ke IndexedDB'));
      tx.onabort = () => reject(tx.error ?? new Error('Transaksi IndexedDB dibatalkan'));
    });
    return true;
  } finally {
    db.close();
  }
}

export async function loadBoardFromDb(id: string, idb?: IDBFactory): Promise<BoardDocument | null> {
  const db = await openBoardDb(idb);
  if (!db) return null;
  try {
    return await new Promise<BoardDocument | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as BoardDocument | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Gagal memuat papan dari IndexedDB'));
    });
  } finally {
    db.close();
  }
}

/** Minta penyimpanan persisten dari browser (K11) agar papan tidak terhapus otomatis. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const persist = navigator.storage?.persist;
  if (typeof persist !== 'function') return false;
  try {
    return await persist.call(navigator.storage);
  } catch {
    return false;
  }
}
