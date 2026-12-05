import type { ReactNode } from 'react';
import { cx } from '../variants';

export interface PopoverProps {
  children: ReactNode;
  label: string;
  className?: string;
}

/** Wadah Popover minimal tanpa bayangan berbasis token. */
export function Popover({ children, label, className }: PopoverProps) {
  return (
    <div
      role="region"
      aria-label={label}
      className={cx(
        'rounded-panel border border-line bg-surface p-3 text-ink shadow-none',
        className,
      )}
    >
      {children}
    </div>
  );
}
