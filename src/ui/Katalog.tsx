import { useLayout } from './useLayout';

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
        <div>
          <button
            type="button"
            className="h-control-phone rounded-pill bg-accent px-5 text-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent wide:h-control-wide"
          >
            Tombol contoh
          </button>
        </div>
      </div>
    </section>
  );
}
