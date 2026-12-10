# InfoLoker.id

Portal lowongan kerja nasional dengan status verifikasi pemberi kerja yang transparan dan perlindungan data pelamar.

## Menjalankan

```bash
cp .env.example .env.local   # isi PII_ENCRYPTION_KEY, CV_TOKEN_SECRET, AUDIT_IP_HASH_SECRET
npm install
npm run dev
```

Untuk registrasi dan login, buat proyek Supabase lalu isi `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, dan `NEXT_PUBLIC_SITE_URL` di `.env.local`.
Tambahkan `${NEXT_PUBLIC_SITE_URL}/auth/callback` ke daftar Redirect URLs pada Supabase Auth.
Jangan masukkan service-role/secret key ke aplikasi atau repository. Fitur profil baru aktif
setelah migrasi SQL dan kebijakan RLS diterapkan.

Perintah lain: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Font (Newsreader, Plus Jakarta Sans, JetBrains Mono) diambil dari Google Fonts saat build, jadi mesin build perlu akses internet.

## Dokumentasi

`PRD.md` (produk), `ARCHITECTURE.md` (arsitektur & keamanan), `CLAUDE.md` (panduan pengembangan), `DECISIONS.md` (catatan keputusan).
