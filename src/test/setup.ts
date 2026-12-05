import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  // matchMedia palsu dibuat per tes; bersihkan supaya tes lain mulai dari nol.
  Reflect.deleteProperty(window, 'matchMedia');
});
