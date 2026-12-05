import type { ReactNode } from 'react';
import { cx } from '../variants';

export interface BottomSheetProps {
  title: string;
  children: ReactNode;
  className?: string;
}

/** Komponen Bottom sheet untuk ponsel (muncul di bagian bawah layar). */
export function BottomSheet({ title, children, className }: BottomSheetProps) {
  return (
    <div
      role="dialog"
      aria-label={title}
      // Batas tinggi supaya sheet bisa digulir di layar ponsel yang pendek.
      style={{ maxHeight: 'calc(100dvh - 6rem)' }}
      className={cx(
        'flex w-full flex-col gap-1 overflow-y-auto rounded-panel border border-line bg-surface p-2 text-ink shadow-none',
        className,
      )}
    >
      {children}
    </div>
  );
}
