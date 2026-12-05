import type { ReactNode } from 'react';
import { useLayout } from './useLayout';

/**
 * Kerangka halaman. Ponsel dulu: kelas dasar = ponsel, varian `wide:` = layar lebar.
 * `penuh`: isi memenuhi layar tanpa bantalan (untuk kanvas).
 */
export function AppShell({ children, penuh = false }: { children: ReactNode; penuh?: boolean }) {
  const layout = useLayout();
  return (
    <div data-layout={layout} className={`${penuh ? 'h-full' : 'min-h-full'} bg-surface text-ink`}>
      <main className={penuh ? 'h-full w-full' : 'mx-auto w-full max-w-3xl p-4 wide:p-8'}>{children}</main>
    </div>
  );
}
