import type { ReactNode } from 'react';
import { createVariants } from '../variants';

const pillVariants = createVariants(
  'inline-flex items-center gap-1 rounded-pill border border-line bg-surface p-1 shadow-none',
  {
    orientation: {
      horizontal: 'flex-row',
      vertical: 'flex-col',
    },
    emphasis: {
      normal: 'border-line',
      dragging: 'border-accent',
    },
  },
);

export interface ToolbarPillProps {
  children: ReactNode;
  orientation?: 'horizontal' | 'vertical';
  dragging?: boolean;
  label?: string;
  className?: string;
}

/** Komponen Pil toolbar: satu baris horizontal (atas/bawah/ponsel) atau vertikal (kiri/kanan). */
export function ToolbarPill({
  children,
  orientation = 'horizontal',
  dragging = false,
  label = 'Toolbar papan tulis',
  className,
}: ToolbarPillProps) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      className={pillVariants(
        { orientation, emphasis: dragging ? 'dragging' : 'normal' },
        className,
      )}
    >
      {children}
    </div>
  );
}
