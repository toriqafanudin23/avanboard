import type { ReactNode } from 'react';
import { cx } from '../variants';

export interface PanelProps {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Komponen Panel untuk wadah fitur (Grafik, Penyetel, dan daftar). */
export function Panel({ title, children, actions, className }: PanelProps) {
  return (
    <section
      aria-label={title}
      className={cx('flex flex-col gap-3 rounded-panel border border-line bg-surface p-4 text-ink shadow-none', className)}
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {actions}
      </header>
      <div>{children}</div>
    </section>
  );
}
