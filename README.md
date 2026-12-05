# Papan Tulis

Papan tulis digital offline-first untuk guru matematika. Fase 0–5: fondasi, kanvas/kamera, mesin goresan, alat dasar, toolbar adaptif, multi-halaman & offline storage. Fase 6: modul Grafik mandiri (mathjs, JSXGraph dimuat malas, titik penting, garis singgung, luas, parameter, transformasi, pratinjau SVG, menulis di atas grafik).

## Memulai

Butuh Node 20.19 atau lebih baru.

```bash
npm install      # pertama kali; komit package-lock.json yang dihasilkan
npm run dev      # server pengembangan
npm run ci       # typecheck, lint, check-style, test, build, check-bundle
```

Buka `http://localhost:5173/#/katalog` untuk katalog token dan layout, `http://localhost:5173/#/kanvas` untuk kanvas (tulis, geser, cubit, zoom), dan `http://localhost:5173/#/penyetel` untuk penyetel filter goresan dan rekam/putar ulang JSON.

Panduan lengkap (aturan CSS, token, struktur folder) ada di `CLAUDE.md`.
