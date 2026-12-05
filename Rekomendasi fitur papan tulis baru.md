# Rekomendasi Fitur Papan Tulis Baru

Dasar: pembacaan kode papan lama (`frontend`, sekitar 65 ribu baris, panduan 26 topik) dan papan baru (`avanboard`, fase 7 ditambah lasso, grup, putar) beserta PRD-nya.
Catatan: ini hasil membaca kode, bukan menjalankan aplikasi. Status "belum ada" artinya tidak ditemukan di kode papan baru; periksa sekali lagi sebelum dikerjakan.

## 1. Ringkasan

Papan baru sudah kuat di inti: menulis, alat pilih, grafik, rumus, lampiran, simpan offline. Yang paling terasa hilang dibanding papan lama bukan fitur besar, tetapi hal-hal yang dipakai guru **setiap hari di depan kelas**:

1. Hanya ada **satu papan**. Papan lama punya daftar papan dengan miniatur.
2. Tidak ada **kertas papan** (kotak-kotak, bergaris, berbintik, sumbu) dan tidak ada tampilan gelap atau hijau.
3. Tidak ada **mode kelas** (garis lebih tebal, laser lebih besar, palet ramah buta warna).
4. Alat **geometri** belum ada: arsir daerah, tempel ke sudut dan perpotongan.
5. Grafik belum punya **pertidaksamaan** dan animasi parameter.

Lima hal itu mengisi sebagian besar jarak. Setelah itu, ada ide baru yang tidak ada di papan lama tetapi cocok untuk guru matematika: penggaris, busur, jangka, dan mode presentasi.

## 2. Yang sudah dipegang papan baru

Tidak perlu dikerjakan ulang.

| Area | Papan baru |
| --- | --- |
| Menulis | Pena, stabilo, penghapus goresan, laser, tolak telapak, mode pena saja |
| Bentuk | Garis, panah, persegi, segitiga, lingkaran, luruskan otomatis |
| Memilih | Kotak, lasso, grup (Ctrl+G), putar, ubah ukuran, salin, tempel, gandakan, geser dengan panah |
| Riwayat | Urungkan dan ulangi berbasis perintah, ketuk dua jari |
| Halaman | Tambah, pindah, hapus, gandakan halaman |
| Rumus | Objek rumus KaTeX dengan templat |
| Grafik | Persamaan, titik penting, singgung, luas, parameter, transformasi, panel, pratinjau, menulis di atas grafik |
| Lampiran | Gambar, PDF (tangkap halaman), video |
| Simpan | IndexedDB, simpan otomatis 2,5 detik, penyimpanan persisten, ekspor PNG, SVG, PDF, `.papan`, service worker |
| Antarmuka | Dua layout, dok empat sisi, mode sembunyi, pintasan papan ketik, bantuan pintasan |

## 3. Fitur papan lama yang belum ada di papan baru

Urutan mengikuti prioritas rekomendasi di bagian 4.

| Fitur papan lama | Apa gunanya bagi guru | Status papan baru | Catatan |
| --- | --- | --- | --- |
| Daftar papan dan miniatur (Papan saya) | Satu papan per kelas atau per bab | Belum ada. Hanya `papan-utama` | Basis data sudah memakai id papan, jadi tinggal lapisan daftar |
| Kertas papan: polos, berbintik, kotak-kotak, bergaris, sumbu; nada terang, gelap, hijau | Menulis lurus, menggambar grafik tangan, papan hijau ala kelas | Belum ada | PRD 5 tidak menyebut; perlu keputusan |
| Templat papan baru (Kosong, Kotak-kotak, Sumbu koordinat, Papan hijau, Gelap) | Mulai pelajaran dengan latar yang pas | Belum ada | Bergantung pada kertas papan |
| Tebal untuk kelas, laser besar | Terbaca dari bangku belakang | Belum ada | Papan lama: pengali 1,5 untuk goresan dan 1,6 untuk laser |
| Palet ramah buta warna, penanda bentuk pada warna | Siswa buta warna tetap bisa membedakan | Belum ada | Papan lama: 4 warna aman |
| Arsir daerah | Menandai luas, daerah penyelesaian, bangun datar | Belum ada | Papan lama: isi daerah tertutup dengan garis sejajar |
| Tempel ke sudut dan perpotongan (snap titik) | Titik tepat di sudut bangun dan perpotongan garis | Belum ada | Papan lama: radius 10 px |
| Pertidaksamaan di Grafik | Daerah penyelesaian diarsir otomatis | Tidak ditemukan | Tidak masuk K14 sampai K20 |
| Animasi parameter di Grafik | Menunjukkan arti a, b, c tanpa menggeser slider tangan | Tidak ditemukan. Slider ada (K16) | Papan lama: putar sekali atau berulang |
| Panel samping untuk PDF dan video | Soal di satu sisi, tulisan di sisi lain | Sebagian. Panel grafik ada (K18); lampiran belum | Papan lama: panel samping untuk tiga jenis |
| Pulihkan papan terakhir, salinan di perangkat | Papan tidak hilang saat tab tertutup tak sengaja | Sebagian. Simpan otomatis ada; versi sebelumnya belum | Lihat rekomendasi 7 |
| Rapikan tulisan tangan jadi LaTeX | Rumus tulisan tangan jadi rumus rapi | **Dibuang** oleh PRD | Perlu server dan internet; tetap dibuang |
| Akun, bagikan tautan, siswa mengikuti papan | Siswa melihat papan dari ponsel | **Ditunda** oleh PRD | Lihat bagian 6 |

## 4. Rekomendasi, urut dari yang paling berdampak

Skala usaha kasar untuk satu pengembang: S = 1 sampai 2 hari, M = 3 sampai 5 hari, L = lebih dari seminggu.

### P1. Lebih dari satu papan, dengan daftar dan miniatur (M)

- **Masalah.** Guru yang mengajar tiga kelas punya satu papan campur aduk. Tombol "Papan baru" tidak ada.
- **Usulan.** Layar daftar papan: miniatur, judul, tanggal terakhir diubah, tombol Papan baru, Ganti nama, Gandakan, Hapus (dengan urungkan 6 detik). Semua tetap di IndexedDB, tanpa akun.
- **Dasar.** `loadBoardFromDb(id)` dan `saveBoardToDb(doc)` sudah memakai id. Yang baru: indeks papan, miniatur (render halaman pertama ke gambar kecil), dan rute.
- **Ukuran sukses.** Guru membuka papan kelas lain dalam dua ketukan.

### P2. Kertas papan dan nada (M)

- **Usulan.** Menu Latar papan: polos, berbintik, kotak-kotak, bergaris, sumbu koordinat; nada terang, gelap, hijau. Tersimpan per papan di `BoardDocument`.
- **Aturan.** Kertas digambar di lapisan sendiri di bawah goresan (bukan bagian ubin goresan), dan ikut kamera. Ekspor PNG, SVG, PDF menyertakan kertas.
- **Awas.** Pada nada gelap dan hijau, warna pena hitam tidak terbaca. Papan lama memakai `hasLightInk`; di papan baru, token warna pena harus punya varian untuk nada gelap (aturan token di CLAUDE.md: tambah token, bukan warna literal).
- **Bonus.** Templat papan baru (Kosong, Kotak-kotak, Sumbu koordinat, Papan hijau, Gelap) jadi hampir gratis.

### P3. Mode kelas dan palet ramah buta warna (S)

- **Usulan.** Satu sakelar "Tebal untuk kelas": semua goresan baru ×1,5, laser ×1,6, titik sentuh dan toolbar sedikit lebih besar. Satu sakelar "Palet ramah buta warna" dengan empat warna aman dan penanda bentuk kecil di titik warna.
- **Aturan dari papan lama.** Goresan yang sudah ada tidak berubah; hanya yang baru. Untuk mengubah yang lama, pilih lalu beri warna.
- **Ukuran sukses.** Tulisan terbaca dari bangku paling belakang di proyektor tanpa zoom.

### P4. Alat geometri: arsir daerah dan tempel titik (M)

- **Arsir.** Ketuk di dalam daerah tertutup, isi dengan garis sejajar (arah /, \, mendatar, tegak; tiga kerapatan). Satu arsir = satu langkah urungkan. Garis putus-putus dihitung tertutup. Pesan singkat bila gagal (garis belum tertutup, daerah terlalu sempit).
- **Tempel titik.** Titik dan ujung bentuk menempel ke sudut bangun dan ke perpotongan dua garis dalam radius 10 px.
- **Dasar.** Papan lama memisahkan bagian murni (`region.ts`, `snap.ts`) dari tampilan, jadi bisa dibawa sebagai fungsi murni dan dites tanpa kanvas.

### P5. Grafik: pertidaksamaan dan animasi parameter (M sampai L)

- **Pertidaksamaan.** Ketik `y > x^2 - 4`, daerah penyelesaian diarsir; garis batas putus-putus untuk `>` dan `<`, penuh untuk `>=` dan `<=`. Beberapa pertidaksamaan sekaligus menunjukkan irisan daerahnya. Parser mathjs sudah ada; yang baru adalah pengenalan operator dan lapisan isian di adaptor.
- **Animasi parameter.** Tombol putar di samping slider: sekali jalan atau berulang. Berguna untuk menunjukkan pengaruh a pada parabola.
- **Awas.** Ini bagian Fase 6 yang paling mudah membengkak (PRD bagian 10). Kerjakan pertidaksamaan dulu, animasi belakangan.

### P6. Kenyamanan memilih dan mengatur (S sampai M)

| Item | Isi | Usaha |
| --- | --- | --- |
| Pratinjau seret rumus dan video | Sudah dikerjakan di sesi ini | Selesai |
| Edit rumus dengan klik dua kali | Salah satu huruf LaTeX tidak berarti hapus dan buat ulang | S |
| Urutan tumpukan | Ke depan, ke belakang, paling depan, paling belakang lewat perintah riwayat | S |
| Kunci objek | Gambar latar atau kotak soal tidak tergeser saat menulis di atasnya | S |
| Pegangan sisi | Tarik lebar saja atau tinggi saja; sekarang hanya empat sudut | S |
| Perataan dan sebaran | Rata kiri, tengah, jarak sama untuk beberapa objek | M |
| Tebal garis terpilih | Mengubah tebal goresan dan bentuk yang terpilih (warna sudah bisa) | S |

### P7. Jaring pengaman data (S)

- **Usulan.** Simpan 3 sampai 5 versi sebelumnya per papan (tiap 5 menit atau saat pindah halaman). Menu "Pulihkan versi sebelumnya". Peringatan bila ruang simpan hampir penuh. Pengingat ekspor `.papan` seminggu sekali bila belum pernah.
- **Alasan.** PRD menyebut risiko "browser menghapus data lokal". Penyimpanan persisten sudah diminta, tetapi tidak semua peramban memberikannya.

### P8. Panel samping untuk PDF dan video (M)

- **Usulan.** Soal PDF atau video di satu sisi layar, papan tulis di sisi lain, memakai dok yang sudah ada untuk grafik.
- **Alasan.** Skenario umum: membahas soal dari buku sambil menulis penyelesaian.

## 5. Ide baru, tidak ada di papan lama

Cocok untuk guru matematika SMP dan SMA, dan bisa jalan offline.

| Ide | Gambaran | Usaha |
| --- | --- | --- |
| Penggaris, busur, jangka di kanvas | Penggaris dengan skala dan tepi lurus untuk menarik garis; busur untuk mengukur dan menggambar sudut; jangka untuk busur dan lingkaran. Dipindah dan diputar dengan pegangan yang sama | L |
| Mode presentasi | Halaman jadi slide: PageUp dan PageDown berpindah, antarmuka disembunyikan, laser menyala dengan satu tombol | S |
| Sisipkan sumbu koordinat | Satu ketukan menaruh sumbu x dan y berskala sebagai objek di papan, tanpa membuka Grafik | M |
| Tempel soal dari papan klip | Ctrl+V gambar jadi objek gambar; teks LaTeX jadi objek rumus | S |
| Bagikan lewat berkas | Ekspor semua halaman jadi satu PDF dengan satu ketukan, dan Web Share di ponsel | S |
| Penghitung waktu kelas | Hitung mundur kecil di sudut, tidak ikut ekspor | S |

Penggaris, busur, dan jangka adalah satu-satunya ide yang bisa menjadi pembeda produk. Usahanya besar, jadi uji dulu dengan satu alat (penggaris) sebelum membuat semuanya.

## 6. Yang sebaiknya tidak dikerjakan sekarang

- **Rapikan tulisan tangan jadi LaTeX.** PRD sudah memutuskan dibuang. Fitur ini butuh server dan internet, melanggar prinsip offline-first. Kalau nanti dibutuhkan, jadikan modul opsional yang jelas-jelas butuh internet, seperti papan lama.
- **Akun, bagikan tautan, siswa mengikuti papan.** Ditunda oleh PRD dan butuh server. Bagian 5 ("Bagikan lewat berkas") adalah jalan tengah tanpa server.
- **Kolaborasi waktu nyata.** Di luar lingkup dan berisiko tinggi.

## 7. Urutan pengerjaan yang disarankan

| Gelombang | Isi | Alasan |
| --- | --- | --- |
| 1 | P3 (mode kelas), P6 (edit rumus, urutan tumpukan, kunci), P7 (versi sebelumnya) | Murah, langsung terasa, risiko rendah |
| 2 | P1 (daftar papan), P2 (kertas papan dan nada) | Dua jarak terbesar dari papan lama; saling melengkapi lewat templat |
| 3 | P4 (arsir dan tempel titik), P8 (panel samping) | Alat mengajar geometri dan soal buku |
| 4 | P5 (pertidaksamaan, lalu animasi) | Paling berisiko membengkak; kerjakan setelah sisanya stabil |
| 5 | Ide baru: penggaris dulu, lalu mode presentasi | Pembeda produk, uji dengan guru sebelum diperluas |

Setiap gelombang sebaiknya diuji sebentar dengan satu guru di kelas nyata sebelum lanjut, sesuai tujuan di CLAUDE.md: "apakah ini membantu guru menulis di depan kelas?".

## 8. Pertanyaan terbuka

1. Apakah kertas papan dan nada gelap atau hijau boleh masuk lingkup, atau PRD 5 ("Fitur lama yang tidak ada di artboard: dibuang") berlaku? Artboard perlu diperiksa dulu.
2. Berapa banyak papan yang biasanya dipegang guru? Jawabannya menentukan apakah daftar papan cukup berupa daftar sederhana atau perlu folder.
3. Apakah guru memakai proyektor atau layar besar? Kalau ya, P3 naik jadi prioritas pertama.
4. Pengguna papan lama mana yang perlu membuka datanya di papan baru? Itu menentukan apakah "importer papan lama" (PRD: ditunda) perlu masuk lebih cepat.
