import type { ReactNode } from 'react';
import { useLayout } from './useLayout';

/** Kerangka halaman. Ponsel dulu: kelas dasar = ponsel, varian `wide:` = layar lebar. */
export function AppShell({ children }: { children: ReactNode }) {
  const layout = useLayout();
  return (
    <div data-layout={layout} className="min-h-full bg-surface text-ink">
      <main className="mx-auto w-full max-w-3xl p-4 wide:p-8">{children}</main>
    </div>
  );
}
