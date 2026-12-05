import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './swRegister';

describe('registerServiceWorker (K13)', () => {
  it('mengembalikan null bila serviceWorker tidak didukung', async () => {
    const handle = await registerServiceWorker({ onUpdateReady: vi.fn() });
    expect(handle).toBeNull();
  });

  it('memanggil onUpdateReady saat worker menunggu dan mengirim SKIP_WAITING lalu reload saat Muat ulang dipilih', async () => {
    const postMessage = vi.fn();
    const waiting = { postMessage } as unknown as ServiceWorker;
    const listeners = new Map<string, Set<() => void>>();

    const fakeContainer = {
      controller: {},
      register: vi.fn().mockResolvedValue({
        waiting,
        installing: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
      addEventListener: (type: string, cb: () => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)?.add(cb);
      },
      removeEventListener: (type: string, cb: () => void) => {
        listeners.get(type)?.delete(cb);
      },
    };

    vi.stubGlobal('navigator', { ...navigator, serviceWorker: fakeContainer });

    const reload = vi.fn();
    const onUpdateReady = vi.fn();
    const handle = await registerServiceWorker({
      onUpdateReady,
      reload,
    });

    expect(onUpdateReady).toHaveBeenCalledTimes(1);
    const apply = onUpdateReady.mock.calls[0]?.[0] as (() => void) | undefined;
    expect(typeof apply).toBe('function');
    apply?.();
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

    listeners.get('controllerchange')?.forEach((cb) => cb());
    expect(reload).toHaveBeenCalledTimes(1);
    handle?.dispose();
  });
});
