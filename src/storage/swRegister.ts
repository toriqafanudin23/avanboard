export interface SwUpdateHandle {
  applyUpdate: () => void;
  dispose: () => void;
}

export interface RegisterSwOptions {
  swUrl?: string;
  onUpdateReady: (applyUpdate: () => void) => void;
  reload?: () => void;
}

/**
 * Daftarkan service worker offline-first (K13).
 * Versi baru menunggu di status `waiting` hingga pengguna memilih "Muat ulang".
 */
export async function registerServiceWorker(options: RegisterSwOptions): Promise<SwUpdateHandle | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  const swUrl = options.swUrl ?? './sw.js';
  const reload = options.reload ?? (() => window.location.reload());
  const swContainer = navigator.serviceWorker;

  let refreshing = false;
  const onControllerChange = () => {
    if (refreshing) return;
    refreshing = true;
    reload();
  };
  swContainer.addEventListener('controllerchange', onControllerChange);

  const notifyWaiting = (worker: ServiceWorker | null) => {
    if (!worker) return;
    options.onUpdateReady(() => {
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  let registration: ServiceWorkerRegistration;
  try {
    registration = await swContainer.register(swUrl);
  } catch {
    swContainer.removeEventListener('controllerchange', onControllerChange);
    return null;
  }

  if (registration.waiting) {
    notifyWaiting(registration.waiting);
  }

  const onUpdateFound = () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && swContainer.controller) {
        notifyWaiting(registration.waiting ?? installing);
      }
    });
  };
  registration.addEventListener('updatefound', onUpdateFound);

  return {
    applyUpdate: () => {
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    },
    dispose: () => {
      swContainer.removeEventListener('controllerchange', onControllerChange);
      registration.removeEventListener('updatefound', onUpdateFound);
    },
  };
}

/**
 * Mode pengembangan: copot service worker lama dan hapus cache-nya, supaya CSS/JS
 * yang basi tidak menutupi perubahan terbaru (SW prod bersifat cache-dulu).
 */
export async function removeServiceWorkerForDev(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((r) => r.unregister()));
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Pembersihan hanya upaya terbaik; abaikan galat.
  }
}
