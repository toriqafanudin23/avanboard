import { useSyncExternalStore } from 'react';
import { WIDE_QUERY, type Layout } from './layout';

/** `null` bila matchMedia tidak ada (uji, peramban lama). Jangan pernah melempar. */
function getMql(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(WIDE_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const mql = getMql();
  if (!mql) return () => undefined;
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', onChange);
    return () => {
      mql.removeEventListener('change', onChange);
    };
  }
  // Safari lama (sebelum 14) hanya punya addListener.
  mql.addListener(onChange);
  return () => {
    mql.removeListener(onChange);
  };
}

function getSnapshot(): Layout {
  return getMql()?.matches ? 'wide' : 'phone';
}

function getServerSnapshot(): Layout {
  return 'phone';
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
