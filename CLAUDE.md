# CLAUDE.md: Papan Tulis

## Tujuan produk

Papan tulis digital untuk guru matematika SMP dan SMA: menulis mulus dengan pena, grafik fungsi yang berdiri sendiri, satu nada desain, berjalan sepenuhnya offline. Dibangun dari nol karena kode lama menumpuk CSS tambalan.

Dibangun untuk guru yang mengajar di depan kelas, offline. Layar dilihat siswa dari jauh, papan tidak boleh hilang, dan tidak ada hal dasar yang butuh internet. Setiap keputusan diuji dengan pertanyaan: apakah ini membantu guru menulis di depan kelas?

Dokumen acuan: PRD dan Rencana Papan Tulis Digital (Offline-First). Fase 0 hanya fondasi: tanpa kanvas, goresan, atau grafik.

## Dua layout, ponsel dulu

- Hanya dua layout: `phone` (dasar) dan `wide` (komputer dan tablet). Tidak ada layout ketiga.
- Rancang dan bangun ponsel lebih dulu, lalu perluas dengan varian `wide:`.
- Titik pindah `768px`, disimpan sebagai token `--breakpoint-wide` dan konstanta `WIDE_MIN_WIDTH_PX` di `src/ui/layout.ts`. Tes `layout.test.ts` menjaga keduanya sama. Ubah keduanya bersama.
- Lebar tepat 768 px dihitung `wide`.
- Tinggi kontrol: 40 px di ponsel (`h-control-phone`), 44 px di layar lebar (`wide:h-control-wide`).
- Pakai hook `useLayout()` hanya bila logika (bukan gaya) berbeda. Untuk gaya, pakai varian `wide:`.

## Token

Semua nilai visual berasal dari `src/ui/tokens.css` (`@theme` Tailwind 4).

| Kelompok | Token |
| --- | --- |
| UI | `accent` `#6d3fd0`, `accent-soft`, `ink`, `ink-muted`, `placeholder`, `surface`, `chip`, `line`, `grid`, `saved` |
| Pena | `pen-hitam`, `pen-ungu`, `pen-biru`, `pen-merah`, `pen-hijau`, `pen-oranye` |
| Ukuran | `control-phone` 40px, `control-wide` 44px |
| Bentuk | `radius-pill` 9999px, `radius-panel` 16px |
| Titik pindah | `breakpoint-wide` 768px |

`accent` UI dan `pen-ungu` sengaja dua ungu berbeda (sesuai artboard).

**Menambah token:** tambah baris `--nama: nilai;` di blok `@theme` pada `tokens.css`, tambah baris yang sama di tabel pada `src/ui/tokens.test.ts`, lalu perbarui tabel ini. Nilai berasal dari artboard. Bila desain berubah, ubah token, bukan komponen.

Nama token menjadi kelas Tailwind: `--color-accent` jadi `bg-accent`, `--spacing-control-phone` jadi `h-control-phone`, `--radius-pill` jadi `rounded-pill`.

## Aturan CSS

- Berkas CSS yang boleh ada hanya `src/ui/tokens.css` dan `src/ui/base.css`.
- Gaya komponen memakai utilitas Tailwind berbasis token di dalam komponen.
- Dilarang di komponen: warna literal (`#fff`, `rgb(`, `hsl(`), ukuran literal (`text-[13px]`), dan `shadow-*` selain `shadow-none`.
- Satu nada: aksen ungu, abu netral, tanpa bayangan, pil dan tombol minimal.
- Ditegakkan oleh `npm run check-style` (aturan di `scripts/style-rules.mjs`) dan dijalankan di CI. Berkas `*.test.*` dikecualikan.
- Nama kelas Tailwind ditulis utuh di sumber (jangan menyusun `bg-${x}`), supaya terdeteksi.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan. Buka `#/katalog` untuk katalog token |
| `npm run build` | Bangun ke `dist` (dengan manifest) |
| `npm run typecheck` | `tsc --noEmit`, TypeScript strict |
| `npm run lint` | ESLint |
| `npm test` | Vitest (termasuk `scripts/**/*.test.mjs`) |
| `npm run check-style` | Aturan CSS |
| `npm run check-bundle` | Anggaran bundle (`budget.json`, setelah `build`) |
| `npm run ci` | Semua di atas berurutan |

## Struktur folder

| Folder | Isi |
| --- | --- |
| `src/ink/` | Filter, perfect-freehand, path, prediksi (kosong di Fase 0) |
| `src/canvas/` | Kamera, lapisan, ubin (kosong) |
| `src/tools/` | Pena, stabilo, penghapus, dst (kosong) |
| `src/doc/` | Model data, riwayat, ekspor (kosong) |
| `src/graph/` | Modul Grafik mandiri (kosong) |
| `src/insert/` | Gambar, PDF, video (kosong) |
| `src/storage/` | IndexedDB, berkas `.papan` (kosong) |
| `src/ui/` | Token, layout, komponen, katalog |
| `src/app/` | Titik masuk aplikasi |
| `src/test/` | Setup dan pembantu uji |
| `scripts/` | Penegak aturan CSS dan anggaran bundle |

Mesin goresan (`ink/`) dan Grafik (`graph/`) adalah paket mandiri tanpa React.

## Konvensi

- TypeScript `strict`, tanpa `any` implisit.
- Antarmuka berbahasa Indonesia.
- Tes ditulis dulu, lalu implementasi. Satu commit per tugas, pesan gaya `feat:`, `chore:`, `docs:`.
- Anggaran bundle awal 150 KB gzip (usulan, dikonfirmasi pemilik akhir Fase 0). JSXGraph, KaTeX, pdfjs nanti dimuat malas.
