# PRD dan Rencana Papan Tulis Digital (Offline-First)

Dec 5, 2026 · @Anida Afan

## 1. Ringkasan

Papan tulis digital untuk guru matematika yang bersih, ringkas, dan berjalan sepenuhnya offline: menulis mulus dengan pena, grafik fungsi yang berdiri sendiri, satu nada desain dari awal sampai akhir, dan hanya dua layout: ponsel (dirancang lebih dulu) dan layar lebar (komputer dan tablet). Dibangun dari nol karena kode lama sudah menumpuk: 32 berkas CSS tambalan, fitur yang tidak terpakai, dan grafik 1.782 baris di lapisan DOM yang sulit dirawat.

| Hal | Keputusan |
| --- | --- |
| Platform | PWA offline-first, dibungkus aplikasi desktop atau tablet hanya bila sekolah meminta |
| Penyimpanan | IndexedDB di perangkat, ekspor dan impor berkas `.papan` sebagai cadangan |
| Server | Tidak ada di v1. Data dan riwayat dirancang siap sinkron supaya server bisa dipasang kemudian tanpa migrasi |
| Tumpukan | Vite, React, TypeScript ketat, Tailwind 4, Zustand, perfect-freehand, JSXGraph (dimuat malas), KaTeX |
| Bahasa antarmuka | Indonesia |
| Acuan desain | 20 gambar artboard (grafik, toolbar pil, dok, ponsel) |

## 2. Pengguna dan skenario pakai

Pemakai utama adalah guru matematika SMP dan SMA (asumsi, lihat bagian 10) yang menulis langsung di depan kelas. Siswa hanya melihat layar dan tidak punya akun. Sekolah sebagai pembeli lisensi baru relevan di fase lanjutan.

| Pemakai | Perangkat | Kebutuhan utama |
| --- | --- | --- |
| Guru | Tablet pena, laptop ke proyektor | Menulis cepat dan mulus, grafik tanpa internet, papan tidak hilang |
| Guru (sekunder) | Ponsel | Membuka dan menulis ringan, antarmuka tidak menutupi papan |
| Siswa | Layar kelas | Tulisan dan grafik jelas dari jauh |
| Sekolah (nanti) | Banyak perangkat | Lisensi, pemasangan seragam |

**Skenario inti.** Guru membuka papan, menulis soal, membuka Grafik, mengetik `y = x² − 4`, melihat titik potong dan puncak, menaruh gambar bersih ke papan, lalu menulis penyelesaian di sebelahnya dengan pena. Semua tanpa sambungan internet, dan tertutup rapi lewat simpan otomatis.

## 3. Tujuan, bukan-tujuan, anti-tujuan

**Tujuan v1**

- Goresan terasa setara aplikasi catatan bawaan di tablet pena, tanpa ujung tertinggal dan tanpa garis bergerigi.
- 60 fps saat menulis di papan dengan 5.000 goresan.
- Seluruh fitur, termasuk Grafik, jalan tanpa internet setelah kunjungan pertama.
- Satu sistem desain: tidak ada CSS di luar token dan modul komponen.
- Data guru tidak hilang: simpan otomatis ditambah cadangan `.papan`.

**Bukan-tujuan v1**

- Akun, bagikan tautan, kolaborasi waktu nyata.
- Tulisan tangan menjadi LaTeX atau pengenalan berbasis AI. Fitur ini dibuang, bukan ditunda.
- Lisensi dan manajemen sekolah.
- Rekam suara, video call, ruang kelas siswa.

**Anti-tujuan** (produk gagal walau semua fitur jalan)

- CSS tambalan kembali menumpuk.
- Fitur bertambah tanpa dipakai guru di kelas.
- Antarmuka terasa ramai atau berganti-ganti nada.
- Papan butuh internet untuk hal dasar.

## 4. Prinsip desain dan aturan CSS

Satu nada: pil dan tombol minimal, tanpa bayangan, aksen ungu, abu-abu netral. Semua nilai visual berasal dari satu tempat, jadi tampilan tidak bisa melenceng.

| Aturan | Isi |
| --- | --- |
| Sumber token | Satu `tokens.css` dengan `@theme` Tailwind 4: warna (aksen ungu, abu, 6 warna pena), jarak, radius, tinggi kontrol 40 dan 44 px |
| Gaya komponen | Utilitas Tailwind di dalam komponen. Varian lewat satu helper (misalnya `cva`), bukan berkas CSS baru |
| Berkas CSS yang boleh ada | `tokens.css` dan `base.css` (reset, kanvas, `touch-action`). Selain itu tidak boleh |
| Larangan | Warna, ukuran, atau bayangan literal di komponen. Dicegah oleh lint dan dicek di CI |
| Ikon | Satu set ikon bergaris, ukuran seragam |
| Aksesibilitas | Label tombol, fokus keyboard terlihat, kontras 4,5:1, warna pena punya penanda bentuk untuk buta warna |
| Komponen | Pil toolbar, popover, panel, bottom sheet, dialog. Tiap komponen punya satu berkas dan satu contoh di halaman katalog internal |

Token diekspor dari artboard sekali, lalu menjadi satu-satunya acuan. Bila desain berubah, token yang diubah, bukan komponennya.

**Tata letak: ponsel dulu, hanya dua layout.** Setiap layar dan komponen dirancang pertama untuk lebar paling sempit, lalu diperluas ke layar lebar dengan satu titik pindah (`min-width` Tailwind). Layout layar lebar dipakai komputer dan tablet. Tidak ada layout ketiga untuk tablet. Titik pindah awal 768 px, disimpan sebagai token dan dikunci di Fase 0. Setiap komponen punya contoh di kedua layout pada halaman katalog internal, dan tinjauan desain dimulai dari yang ponsel.

| Layout | Perangkat | Toolbar | Panel Grafik |
| --- | --- | --- | --- |
| Ponsel (dasar) | Ponsel, lebar di bawah titik pindah | Pil kecil dan menu ⋯ | Bottom sheet |
| Layar lebar | Komputer dan tablet | Pil penuh, dok bawah, atas, kiri, kanan, seret untuk pindah, mode sembunyi | Panel di dok, atau layar penuh |

## 5. Lingkup fitur

Aturan potong: fitur masuk v1 hanya bila ada di artboard atau dipakai langsung saat mengajar.

| Fitur | Status | Catatan |
| --- | --- | --- |
| Pena (3 lebar, 6 warna), stabilo, penghapus goresan | v1 | Inti produk |
| Pilih, geser, ubah ukuran, putar, salin dan tempel | v1 |  |
| Bentuk (garis, panah, persegi, segitiga, lingkaran) dan luruskan otomatis | v1 | Tahan 500 ms di akhir goresan |
| Tolak telapak dan mode Pena saja | v1 |  |
| Urungkan dan ulangi berbasis perintah | v1 | Ketuk dua jari = urungkan, tombol samping pena = hapus |
| Halaman (tambah, pindah, hapus) | v1 |  |
| Rumus (ketik LaTeX, render KaTeX) | v1 | Tanpa pengenalan tulisan tangan |
| Grafik: persamaan, titik penting, garis singgung, luas, parameter, transformasi | v1 | Modul mandiri |
| Pratinjau gambar grafik, Unduh SVG, Taruh di papan | v1 |  |
| Menulis di atas grafik | v1 | Pilihan A, lihat bagian 9 |
| Sisipkan gambar, PDF, video | v1 | Terpisah dari Grafik |
| Simpan otomatis, ekspor PNG, SVG, PDF, `.papan` | v1 |  |
| Laser | v1, prioritas rendah | Dipotong bila jadwal terdesak |
| Importer papan lama | Ditunda | Hanya bila ada data lama yang harus dibuka |
| Akun, bagikan tautan, sinkron | Ditunda | Fase opsional |
| Lisensi sekolah | Ditunda | Fase opsional |
| Tulisan tangan ke LaTeX, pengenalan AI | Dibuang | Keputusan pemilik produk |
| Kamera untuk mengetik persamaan | Dibuang | Sesuai desain |
| Fitur lama yang tidak ada di artboard | Dibuang | Tidak dibawa |

## 6. Kebutuhan fungsional

| ID | Kebutuhan | Prioritas |
| --- | --- | --- |
| K1 | Kanvas tajam di semua layar (DPR), zoom 0,1x sampai 8x, geser, cubit dua jari. Titik tetap diam di bawah jari | Wajib |
| K2 | Goresan lewat rantai: titik gabungan, One Euro Filter di ruang layar, buang titik terlalu dekat, kontur perfect-freehand, kurva titik-tengah, cache `Path2D` | Wajib |
| K3 | Prediksi ujung garis dengan `getPredictedEvents` untuk mengurangi latensi terasa | Wajib |
| K4 | Dua lapisan kanvas: tersimpan (cache bitmap per ubin, culling) dan overlay (goresan hidup, seleksi) | Wajib |
| K5 | Halaman dev penyetel filter (slider `minCutoff`, `beta`, `thinning`, `streamline`) dengan rekam dan putar ulang input JSON | Wajib |
| K6 | Input yang sama menghasilkan kontur yang sama (uji regresi dari rekaman) | Wajib |
| K7 | Layout layar lebar: toolbar pil satu baris. Dok bawah, atas, kiri, kanan. Seret untuk pindah. Mode sembunyi | Wajib |
| K8 | Layout ponsel (dirancang lebih dulu): pil kecil dan menu ⋯ (Panel grafik, Sisipkan, Geser kanvas, Ulangi, Halaman, Tersimpan, Sembunyikan antarmuka) | Wajib |
| K9 | Popover pena: tebal, warna, bentuk. Titik hijau menandai tersimpan | Wajib |
| K10 | Riwayat berbasis perintah (tambah, hapus, ubah), tanpa salinan seluruh array | Wajib |
| K11 | Simpan otomatis ke IndexedDB sekitar 2,5 detik setelah berhenti menulis. Minta penyimpanan persisten dari browser | Wajib |
| K12 | Ekspor PNG, SVG, PDF dan berkas `.papan`. Impor `.papan` | Wajib |
| K13 | Service worker: jaringan dulu untuk halaman, cache dulu untuk aset ber-hash, versi baru menunggu pengguna memilih Muat ulang | Wajib |
| K14 | Grafik: banyak persamaan (sembunyikan dan hapus per baris), contoh persamaan, parser mathjs | Wajib |
| K15 | Grafik: titik penting, garis singgung (input x, hasil m dan persamaan garis), luas (batas, nilai), pusatkan, angka besar, grid hidup atau mati penuh | Wajib |
| K16 | Grafik: parameter a, b, c dengan slider, tombol − dan +, kembalikan nilai awal | Wajib |
| K17 | Grafik: transformasi (translasi, rotasi, refleksi, dilatasi), tombol Putar, tabel hitungan titik, grid mati bawaan | Wajib |
| K18 | Grafik: layar penuh, panel di dok (layar lebar, termasuk tablet), bottom sheet (ponsel) | Wajib |
| K19 | Pratinjau gambar: latar kotak transparan, Sumbu x, Sumbu y, titik penting, Unduh SVG, Taruh di papan sebagai gambar bersih | Wajib |
| K20 | Menulis di atas grafik: tampilan terkunci saat menulis, goresan tersimpan dalam koordinat grafik, tombol Selesai. Field `anchor` disiapkan | Wajib |
| K21 | Objek rumus: editor LaTeX dengan templat, render KaTeX | Wajib |
| K22 | Sisipkan gambar, PDF (tangkap halaman ke papan), video. Modul terpisah: Grafik tetap jalan bila Sisipkan dimatikan | Wajib |
| K23 | Laser | Boleh dipotong |

**Aturan tata letak untuk semua kebutuhan di atas.** Rancang dan bangun layout ponsel lebih dulu, lalu layout layar lebar. Hanya dua layout: tablet memakai layout layar lebar. Sentuhan dan pena harus berfungsi penuh di kedua layout. Target sentuh tidak kurang dari 40 px di ponsel dan 44 px di layar lebar.

## 7. Kebutuhan non-fungsional dan metrik sukses

Semua angka adalah target awal dan harus diukur di perangkat nyata sebelum dianggap tercapai.

| Metrik | Target | Cara ukur |
| --- | --- | --- |
| Latensi goresan | Terasa setara aplikasi catatan bawaan di tablet pena | Uji tulis bersama guru, dibanding aplikasi bawaan |
| Kelancaran | 60 fps dengan 5.000 goresan | Profil kinerja pada papan uji |
| Ujung garis | Tidak tertinggal, tidak bergerigi pada tulisan kecil | Uji rekaman dan penilaian visual |
| Offline | Seluruh fitur jalan tanpa internet setelah kunjungan pertama | Uji mode pesawat di tiap perangkat |
| Ukuran awal | Anggaran bundle ditetapkan di Fase 0. JSXGraph, KaTeX, pdfjs dimuat malas | Laporan ukuran di CI |
| Kehilangan data | Nol pada tutup tab dan muat ulang. Cadangan `.papan` tersedia | Uji tutup paksa dan pulihkan |
| Konsistensi desain | Nol nilai visual literal di luar token | Lint di CI |
| Aksesibilitas | Kontras 4,5:1, fokus keyboard, label tombol | Audit otomatis dan manual |
| Perangkat uji | Minimal tiga: tablet pena (Apple Pencil atau S Pen), laptop, ponsel | Daftar perangkat beta |
| Regresi | Uji unit untuk logika, uji rekaman untuk goresan, Playwright untuk alur menulis, grafik, ekspor | CI |

## 8. Arsitektur dan pilihan teknologi

Mesin goresan dan Grafik adalah paket mandiri tanpa React, supaya bisa diuji sendiri dan diganti tanpa menyentuh UI.

**Lapisan tampilan (dari bawah ke atas)**

1. Kanvas goresan tersimpan: cache bitmap per ubin, digambar ulang hanya saat data atau kamera berubah.
2. Objek berat (grafik, rumus, PDF, gambar) di DOM atau SVG, posisinya mengikuti kamera.
3. Kanvas overlay: goresan hidup, seleksi, laser. Memakai `desynchronized: true` bila didukung.
4. UI React: toolbar pil, panel, dialog.

**Struktur folder**

| Folder | Isi |
| --- | --- |
| `ink/` | Filter One Euro, perfect-freehand, path, prediksi, uji rekaman |
| `canvas/` | Kamera, lapisan, ubin, culling, penjadwal rAF |
| `tools/` | Pena, stabilo, penghapus, pilih, bentuk, laser |
| `doc/` | Model data, riwayat perintah, halaman, ekspor |
| `graph/` | Parser, adaptor mesin gambar, titik penting, singgung, luas, parameter, transformasi |
| `insert/` | Gambar, PDF, video |
| `ui/` | Komponen, token |
| `storage/` | IndexedDB, cadangan, berkas `.papan` |

**Pilihan teknologi**

| Keputusan | Pilihan | Alasan |
| --- | --- | --- |
| Penggambaran | Canvas 2D dengan `Path2D` | Cukup cepat dan sederhana. Tinjau WebGL bila papan di atas 20.000 goresan masih lambat |
| Bentuk goresan | perfect-freehand | Terbukti dan kecil |
| Penyaring | One Euro Filter di piksel layar | Tenang saat pelan, responsif saat cepat. Setel ulang dari data perangkat nyata |
| Grafik | JSXGraph di balik adaptor, dimuat malas | Fitur matang. Adaptor memudahkan ganti mesin bila ekspor SVG bermasalah |
| State | Zustand | Sederhana |
| Gaya | Tailwind 4 dengan token | Bagian 4 |
| Data | Model dengan `id`, `version`, dan `anchor` pada goresan | Siap sinkron dan siap untuk goresan menempel di grafik |

**Parameter awal goresan** (titik mulai dari kode lama, disetel ulang di perangkat nyata): `minCutoff 4`, `beta 0,03`, `derivCutoff 1`, `minStepPx 0,5`, `thinning 0,5` (tekanan asli) dan `0,25` (tekanan tiruan), `smoothing 0,6`, `streamline 0,4`.

## 9. Rencana fase

Total sekitar 15,5 minggu untuk satu sampai dua pengembang sebelum fase opsional. Angka ini perkiraan kasar. Revisi setelah Fase 2, karena itu fase paling berisiko.

| Fase | Isi | Lama | Selesai bila |
| --- | --- | --- | --- |
| 0. Fondasi | Repo baru, Vite, React, TypeScript ketat, ESLint, uji, CI, pratinjau. `tokens.css` dari artboard. Aturan CSS dan lint. Titik pindah tunggal ponsel dan layar lebar sebagai token. Anggaran bundle | 1 minggu | Halaman kosong terpasang, lolos CI, token terpakai |
| 1. Kanvas dan kamera | DPR, `ResizeObserver`, penjadwal rAF, geser, zoom, cubit, `screenToWorld` dan `worldToScreen` dengan uji | 1 minggu | Zoom dan geser mulus di laptop dan tablet |
| 2. Mesin goresan | Pointer capture, titik gabungan dan prediksi, One Euro, perfect-freehand, dua lapisan, culling, tolak telapak, halaman dev penyetel, rekam dan putar ulang | 2 minggu | Target kelancaran dan latensi tercapai di tablet pena. Uji rekaman lulus |
| 3. Alat dasar | Pena, stabilo, penghapus, pilih, bentuk, luruskan otomatis, urungkan dan ulangi, pintasan, tombol samping pena, laser | 1,5 minggu | Semua alat jalan di mouse, sentuh, pena. Urungkan benar untuk semua alat |
| 4. Toolbar dan tata letak | Ponsel dulu: pil kecil dan menu ⋯, popover pena. Lalu layout layar lebar: pil, dok 4 sisi, seret, sembunyi. Uji aksesibilitas | 1,5 minggu | Sama dengan artboard di dua layout (ponsel dan layar lebar), termasuk semua posisi dok |
| 5. Halaman dan simpan offline | Model halaman, IndexedDB, simpan otomatis, ekspor dan impor `.papan`, PNG, SVG, PDF, service worker | 1,5 minggu | Tutup tab, buka lagi, papan utuh. Jalan tanpa internet |
| 6. Grafik | Persamaan, adaptor mesin, alat grafik, parameter, singgung dan luas, mode tampil, pratinjau gambar, transformasi, menulis di atas grafik | 3 minggu | Artboard grid mati, parameter, singgung, pratinjau, transformasi bisa dilakukan |
| 7. Rumus dan Sisipkan | Objek rumus KaTeX, gambar, PDF, video | 2 minggu | Grafik tetap jalan bila Sisipkan dimatikan |
| 8. Pengerasan dan beta | Anggaran kinerja, Playwright, regresi visual, kontras, beta tertutup dengan guru, setel ulang filter pena | 2 minggu | Guru memakai di kelas nyata tanpa kendala besar |
| 9. Opsional | Importer papan lama, akun dan sinkron, bagikan, lisensi sekolah, bungkus aplikasi desktop | Menyusul | Ditentukan setelah beta |

**Urutan 4 minggu pertama.** Minggu 1: Fase 0 dan 1. Minggu 2 sampai 3: Fase 2. Minggu 4: sebagian Fase 3 (pena, stabilo, penghapus, urungkan). Setelah minggu 3 lakukan uji tulis di tablet bersama guru. Hasilnya menentukan waktu penyetelan sebelum lanjut.

**Keputusan menulis di atas grafik.** Mulai dengan pilihan A: tampilan dikunci saat menulis, goresan disimpan dalam koordinat grafik. Field `anchor` disiapkan di data supaya pilihan B (goresan ikut zoom dan geser bersama grafik) bisa ditambah tanpa migrasi.

## 10. Risiko, asumsi, dan pertanyaan terbuka

**Risiko**

| Risiko | Dampak | Penanganan |
| --- | --- | --- |
| Perilaku pena beda tiap perangkat (Apple Pencil, S Pen, Wacom, layar murah) | Rasa menulis tidak merata | Halaman penyetel, rekaman input, uji di minimal tiga perangkat sejak Fase 2 |
| Kekhasan Safari dan iPadOS pada event pointer dan prediksi | Fitur gagal di iPad | Uji sejak Fase 2, bukan di akhir |
| Browser menghapus data lokal | Papan hilang | Minta penyimpanan persisten, simpan otomatis, ekspor `.papan`, ingatkan cadangan |
| Bobot JSXGraph | Muat awal lambat | Muat malas, anggaran bundle di CI |
| Fase 6 membengkak | Jadwal molor | Potong transformasi berantai dan laser bila terdesak |
| CSS tambalan kembali | Tujuan utama gagal | Lint, tanpa berkas CSS di luar token, tinjauan kode |

**Asumsi yang kuambil (koreksi bila salah)**

- Pemakai pertama adalah guru matematika SMP dan SMA.
- PWA dulu, dibungkus aplikasi desktop atau tablet hanya bila sekolah meminta.
- Lisensi sekolah, akun, dan sinkron tidak masuk v1.
- Laser masuk v1 dengan prioritas terendah.
- Tailwind 4 dengan `@theme` sebagai satu-satunya sumber token.
- Antarmuka hanya berbahasa Indonesia di v1.
- Hanya dua layout: ponsel (dirancang dan dibangun lebih dulu) dan layar lebar (komputer dan tablet). Titik pindah awal 768 px, dikunci di Fase 0.
- Ponsel lanskap berlebar di atas titik pindah akan memakai layout layar lebar. Perlu diuji khusus karena tingginya pendek.

**Pertanyaan terbuka**

- [ ] Perangkat tulis utama guru: Apple Pencil, S Pen, atau mouse dan touchpad? Menentukan perangkat uji.
- [ ] Browser dan OS target: apakah iPad wajib dari hari pertama?
- [ ] Adakah data papan lama yang harus bisa dibuka? Bila ya, importer naik dari opsional ke v1.
- [ ] Pilihan A atau B untuk menulis di atas grafik? Default A.
- [ ] Bagaimana rencana lisensi sekolah nanti: per perangkat, per sekolah, atau per tahun? Memengaruhi apakah perlu dibungkus aplikasi.
