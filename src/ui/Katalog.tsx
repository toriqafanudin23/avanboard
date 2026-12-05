import { useState } from 'react';
import { BottomSheet } from './components/BottomSheet';
import { Dialog } from './components/Dialog';
import { Panel } from './components/Panel';
import { Popover } from './components/Popover';
import { ToolbarPill } from './components/ToolbarPill';
import { EraserIcon, MoreDotsIcon, PenIcon, SelectIcon, UndoIcon } from './icons';
import { useLayout } from './useLayout';
import { iconButtonVariants } from './variants';

// Nama kelas ditulis utuh supaya Tailwind bisa mendeteksinya.
const PENA = [
  { nama: 'hitam', kelas: 'bg-pen-hitam' },
  { nama: 'ungu', kelas: 'bg-pen-ungu' },
  { nama: 'biru', kelas: 'bg-pen-biru' },
  { nama: 'merah', kelas: 'bg-pen-merah' },
  { nama: 'hijau', kelas: 'bg-pen-hijau' },
  { nama: 'oranye', kelas: 'bg-pen-oranye' },
] as const;

export function Katalog() {
  const layout = useLayout();
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Katalog</h1>

      <p className="text-ink-muted">{`Layout: ${layout}`}</p>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Warna pena</h2>
        <div className="flex flex-wrap gap-3">
          {PENA.map(({ nama, kelas }) => (
            <div
              key={nama}
              role="img"
              aria-label={`Pena ${nama}`}
              className={`size-control-phone rounded-pill border border-line wide:size-control-wide ${kelas}`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Tombol</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="h-control-phone rounded-pill bg-accent px-5 text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent wide:h-control-wide"
          >
            Tombol contoh
          </button>
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className={iconButtonVariants({ tone: 'default', size: 'compact' }, 'border border-line')}
          >
            Buka dialog
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Pil toolbar</h2>
        <div className="flex flex-wrap items-start gap-4">
          <ToolbarPill label="Contoh pil ponsel">
            <button type="button" aria-label="Contoh pena" className={iconButtonVariants({ tone: 'active', size: 'control' })}>
              <PenIcon />
            </button>
            <button type="button" aria-label="Contoh penghapus" className={iconButtonVariants({ tone: 'default', size: 'control' })}>
              <EraserIcon />
            </button>
            <button type="button" aria-label="Contoh pilih" className={iconButtonVariants({ tone: 'default', size: 'control' })}>
              <SelectIcon />
            </button>
            <button type="button" aria-label="Contoh urungkan" className={iconButtonVariants({ tone: 'default', size: 'control' })}>
              <UndoIcon />
            </button>
            <button type="button" aria-label="Contoh lainnya" className={iconButtonVariants({ tone: 'default', size: 'control' })}>
              <MoreDotsIcon />
            </button>
          </ToolbarPill>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 wide:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Popover</h2>
          <Popover label="Contoh popover">
            <p className="text-sm text-ink-muted">Isi popover: ketebalan, warna, bentuk.</p>
          </Popover>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">Panel</h2>
          <Panel title="Panel contoh">
            <p className="text-sm text-ink-muted">Panel di dok pada layar lebar.</p>
          </Panel>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Bottom sheet</h2>
        <BottomSheet title="Contoh bottom sheet">
          <p className="p-2 text-sm text-ink-muted">Menu atau panel di bawah pada ponsel.</p>
        </BottomSheet>
      </div>

      <Dialog open={dialogOpen} title="Dialog contoh" onClose={() => setDialogOpen(false)}>
        <p className="text-sm text-ink-muted">Contoh dialog konfirmasi atau informasi.</p>
      </Dialog>
    </section>
  );
}
