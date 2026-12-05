import { vi } from 'vitest';
import { WIDE_QUERY } from '../ui/layout';

type Listener = () => void;

/** Pasang `window.matchMedia` palsu. `getMatches` dibaca tiap kali `matches` diminta. */
export function installMatchMedia(getMatches: () => boolean): { fire: () => void } {
  const listeners = new Set<Listener>();
  const mql = {
    media: WIDE_QUERY,
    get matches(): boolean {
      return getMatches();
    },
    addEventListener: (_type: string, listener: Listener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: Listener) => {
      listeners.delete(listener);
    },
  };
  window.matchMedia = vi.fn(() => mql) as unknown as typeof window.matchMedia;
  return {
    fire: () => {
      [...listeners].forEach((listener) => {
        listener();
      });
    },
  };
}
