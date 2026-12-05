import type { KeyLikeEvent, ShortcutAction } from './shortcuts';

export type ShortcutGroup = 'alat' | 'tampilan' | 'aksi';

export interface ShortcutEntry {
  id: string;
  /** Tulisan pada tombol kbd. */
  tampil: string;
  aksi: string;
  grup: ShortcutGroup;
  /** Peristiwa contoh dan hasil yang diharapkan: dipakai tes supaya daftar dan kode tidak berbeda. */
  contoh: KeyLikeEvent;
  hasil: ShortcutAction['type'];
}

export const GROUP_LABEL: Record<ShortcutGroup, string> = {
  alat: 'Alat',
  tampilan: 'Tampilan dan zoom',
  aksi: 'Aksi',
};

/** Satu-satunya daftar pintasan yang dibaca dialog bantuan. Ubah di sini dan di shortcuts.ts; tes gagal bila lupa salah satunya. */
export const SHORTCUT_LIST: readonly ShortcutEntry[] = [
  { id: 'pena', tampil: 'P', aksi: 'Pena', grup: 'alat', contoh: { key: 'p' }, hasil: 'tool' },
  { id: 'stabilo', tampil: 'M', aksi: 'Stabilo', grup: 'alat', contoh: { key: 'm' }, hasil: 'tool' },
  { id: 'penghapus', tampil: 'E', aksi: 'Penghapus', grup: 'alat', contoh: { key: 'e' }, hasil: 'tool' },
  { id: 'pilih', tampil: 'S', aksi: 'Pilih', grup: 'alat', contoh: { key: 's' }, hasil: 'tool' },
  { id: 'lasso', tampil: 'Q', aksi: 'Lasso (lingkari tulisan untuk memilih)', grup: 'alat', contoh: { key: 'q' }, hasil: 'tool' },
  { id: 'bentuk', tampil: 'B', aksi: 'Bentuk', grup: 'alat', contoh: { key: 'b' }, hasil: 'tool' },
  { id: 'geser', tampil: 'H', aksi: 'Geser kanvas', grup: 'alat', contoh: { key: 'h' }, hasil: 'tool' },
  { id: 'laser', tampil: 'L', aksi: 'Laser (ketuk nyala/mati, tahan untuk sementara)', grup: 'alat', contoh: { key: 'l' }, hasil: 'laser' },
  { id: 'warna', tampil: '1–6', aksi: 'Ganti warna pena; bila ada yang terpilih, mewarnai yang terpilih', grup: 'alat', contoh: { key: '1' }, hasil: 'color' },
  { id: 'tebal-tipis', tampil: '[', aksi: 'Goresan lebih tipis', grup: 'alat', contoh: { key: '[' }, hasil: 'width' },
  { id: 'tebal-tebal', tampil: ']', aksi: 'Goresan lebih tebal', grup: 'alat', contoh: { key: ']' }, hasil: 'width' },

  { id: 'geser-sementara', tampil: 'Spasi', aksi: 'Tahan untuk geser sementara', grup: 'tampilan', contoh: { key: ' ' }, hasil: 'holdPan' },
  { id: 'perbesar', tampil: '+', aksi: 'Perbesar', grup: 'tampilan', contoh: { key: '+' }, hasil: 'zoom' },
  { id: 'perkecil', tampil: '−', aksi: 'Perkecil', grup: 'tampilan', contoh: { key: '-' }, hasil: 'zoom' },
  { id: 'pusat', tampil: '0', aksi: 'Kembali ke 100%', grup: 'tampilan', contoh: { key: '0' }, hasil: 'zoom' },
  { id: 'lihat-semua', tampil: 'A', aksi: 'Lihat semua tulisan (muat seluruh isi papan)', grup: 'tampilan', contoh: { key: 'a' }, hasil: 'fitAll' },
  { id: 'layar-penuh', tampil: 'F', aksi: 'Layar penuh', grup: 'tampilan', contoh: { key: 'f' }, hasil: 'fullscreen' },
  { id: 'halaman-baru', tampil: 'N', aksi: 'Tambah halaman (Shift+N menggandakan halaman ini)', grup: 'tampilan', contoh: { key: 'n' }, hasil: 'newPage' },
  { id: 'halaman-sebelumnya', tampil: 'PageUp', aksi: 'Halaman sebelumnya (← bila tidak ada yang terpilih)', grup: 'tampilan', contoh: { key: 'PageUp' }, hasil: 'page' },
  { id: 'halaman-berikutnya', tampil: 'PageDown', aksi: 'Halaman berikutnya (→ bila tidak ada yang terpilih)', grup: 'tampilan', contoh: { key: 'PageDown' }, hasil: 'page' },
  { id: 'grafik', tampil: 'G', aksi: 'Buka atau tutup panel Grafik', grup: 'tampilan', contoh: { key: 'g' }, hasil: 'graph' },
  { id: 'sisipkan', tampil: 'I', aksi: 'Sisipkan gambar atau video', grup: 'tampilan', contoh: { key: 'i' }, hasil: 'insert' },
  { id: 'bantuan', tampil: '?', aksi: 'Daftar pintasan ini', grup: 'tampilan', contoh: { key: '?' }, hasil: 'help' },

  { id: 'urungkan', tampil: 'Ctrl+Z', aksi: 'Urungkan', grup: 'aksi', contoh: { key: 'z', ctrlKey: true }, hasil: 'undo' },
  { id: 'ulangi', tampil: 'Ctrl+Y', aksi: 'Ulangi (juga Ctrl+Shift+Z)', grup: 'aksi', contoh: { key: 'y', ctrlKey: true }, hasil: 'redo' },
  { id: 'simpan', tampil: 'Ctrl+S', aksi: 'Simpan sekarang', grup: 'aksi', contoh: { key: 's', ctrlKey: true }, hasil: 'save' },
  { id: 'pilih-semua', tampil: 'Ctrl+A', aksi: 'Pilih semua', grup: 'aksi', contoh: { key: 'a', ctrlKey: true }, hasil: 'selectAll' },
  { id: 'salin', tampil: 'Ctrl+C', aksi: 'Salin yang terpilih', grup: 'aksi', contoh: { key: 'c', ctrlKey: true }, hasil: 'copy' },
  { id: 'potong', tampil: 'Ctrl+X', aksi: 'Potong yang terpilih', grup: 'aksi', contoh: { key: 'x', ctrlKey: true }, hasil: 'cut' },
  { id: 'tempel', tampil: 'Ctrl+V', aksi: 'Tempel', grup: 'aksi', contoh: { key: 'v', ctrlKey: true }, hasil: 'paste' },
  { id: 'gandakan', tampil: 'Ctrl+D', aksi: 'Gandakan yang terpilih', grup: 'aksi', contoh: { key: 'd', ctrlKey: true }, hasil: 'duplicate' },
  { id: 'grup', tampil: 'Ctrl+G', aksi: 'Kelompokkan yang terpilih', grup: 'aksi', contoh: { key: 'g', ctrlKey: true }, hasil: 'group' },
  { id: 'lepas-grup', tampil: 'Ctrl+Shift+G', aksi: 'Lepas kelompok', grup: 'aksi', contoh: { key: 'g', ctrlKey: true, shiftKey: true }, hasil: 'ungroup' },
  { id: 'putar', tampil: 'R', aksi: 'Putar yang terpilih 90° (Shift+R berlawanan; seret gagang + Shift = 15°)', grup: 'aksi', contoh: { key: 'r' }, hasil: 'rotate' },
  { id: 'geser-seleksi', tampil: '←↑↓→', aksi: 'Geser yang terpilih (Shift = lebih jauh)', grup: 'aksi', contoh: { key: 'ArrowUp' }, hasil: 'arrow' },
  { id: 'hapus', tampil: 'Delete', aksi: 'Hapus yang terpilih (juga Backspace)', grup: 'aksi', contoh: { key: 'Delete' }, hasil: 'delete' },
  { id: 'batal', tampil: 'Esc', aksi: 'Lepas pilihan', grup: 'aksi', contoh: { key: 'Escape' }, hasil: 'escape' },
];
