import { useEffect, type ReactNode } from 'react';
import { CloseIcon } from '../icons';
import { cx, iconButtonVariants } from '../variants';

export interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** Ikon kecil di sebelah judul. */
  icon?: ReactNode;
}

/** Komponen Dialog modal yang aksesibel dengan dukungan tombol Escape. */
export function Dialog({ open, title, onClose, children, className, icon }: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-4 wide:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cx(
          'flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-panel border border-line bg-surface p-4 text-ink shadow-none',
          className,
        )}
      >
        <header className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            {icon ? <span className="text-accent">{icon}</span> : null}
            {title}
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className={iconButtonVariants({ tone: 'default', size: 'control' })}
          >
            <CloseIcon />
          </button>
        </header>
        <div>{children}</div>
      </div>
    </div>
  );
}
