import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // matchMedia palsu dibuat per tes; bersihkan supaya tes lain mulai dari nol.
  Reflect.deleteProperty(window, 'matchMedia');
});
