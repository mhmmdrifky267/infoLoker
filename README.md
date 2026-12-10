# InfoLoker.id

Portal lowongan kerja nasional dengan status verifikasi pemberi kerja yang transparan dan perlindungan data pelamar.

## Menjalankan

```bash
cp .env.example .env.local   # isi PII_ENCRYPTION_KEY, CV_TOKEN_SECRET, AUDIT_IP_HASH_SECRET
npm install
npm run dev
```

Perintah lain: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Font (Newsreader, Plus Jakarta Sans, JetBrains Mono) diambil dari Google Fonts saat build, jadi mesin build perlu akses internet.

## Dokumentasi

`PRD.md` (produk), `ARCHITECTURE.md` (arsitektur & keamanan), `CLAUDE.md` (panduan pengembangan), `DECISIONS.md` (catatan keputusan).
