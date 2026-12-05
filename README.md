# Papan Tulis

Papan tulis digital offline-first untuk guru matematika. Fase 0: fondasi. Fase 1: kanvas dan kamera (DPR, geser, zoom, cubit).

## Memulai

Butuh Node 20.19 atau lebih baru.

```bash
npm install      # pertama kali; komit package-lock.json yang dihasilkan
npm run dev      # server pengembangan
npm run ci       # typecheck, lint, check-style, test, build, check-bundle
```

Buka `http://localhost:5173/#/katalog` untuk katalog token dan layout, dan `http://localhost:5173/#/kanvas` untuk kanvas (geser, cubit, zoom).

Panduan lengkap (aturan CSS, token, struktur folder) ada di `CLAUDE.md`.
