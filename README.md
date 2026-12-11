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
setelah migrasi `supabase/migrations/20261210224000_create_applicant_profiles.sql` dan kebijakan
RLS diterapkan di Supabase. Isi `PII_ENCRYPTION_KEY` dengan 64 karakter hex acak untuk mengaktifkan
penyimpanan nomor WhatsApp terenkripsi.

Brankas CV membutuhkan penerapan migrasi
`supabase/migrations/20261210231500_create_cv_vault.sql` di Supabase SQL Editor. Migrasi ini membuat
tabel metadata, RLS, batas tiga file, bucket private `cv-vault`, serta kebijakan storage.
Scanner internal berjalan sebagai worker Docker Compose dengan ClamAV. Setelah migrasi CV diterapkan,
pastikan `service_role` memiliki hak `SELECT` serta hak `UPDATE` hanya pada kolom `virus_scan_status`
di `public.cv_documents` (grant ini ada pada migrasi terbaru). Jika migrasi sudah sempat dijalankan
sebelum grant tersebut ditambahkan, jalankan di SQL Editor:

```sql
grant select on public.cv_documents to service_role;
grant update (virus_scan_status) on public.cv_documents to service_role;
```

Kemudian salin `.env.scanner.example` menjadi `.env.scanner`, lalu isi `SUPABASE_URL` dan
`SUPABASE_SERVICE_ROLE_KEY` dari pengaturan proyek Supabase. Jalankan:

```powershell
docker compose -f compose.cv-scanner.yml up --build -d
docker compose -f compose.cv-scanner.yml logs -f cv-scanner clamav
```

Worker menunggu ClamAV siap beserta database tandatangannya, lalu hanya menandai file `CLEAN` setelah
validasi PDF/checksum dan jawaban bersih eksplisit dari ClamAV. Jika Docker, kredensial, atau engine belum siap, file tetap `PENDING_SCAN` dan tidak dapat
diunduh/dilampirkan. ClamAV memperbarui database signature melalui internet, tetapi isi CV dipindai
di jaringan Docker internal dan tidak diunggah ke layanan pemindaian pihak ketiga. Jangan pernah
memasukkan `.env.scanner` atau service-role key ke repository, image, browser, atau chat.

Untuk menguji lamaran, terapkan
`supabase/migrations/20261211000000_create_applications.sql` di Supabase SQL Editor. Migrasi ini membuat
tabel lamaran, RLS kepemilikan, pencegahan duplikat, dan aksi audit `APPLY_JOB`. Lamaran pada tahap ini
menggunakan snapshot lowongan dummy dan harus tetap diberi label sebagai lamaran contoh.

Pendaftaran pemberi kerja membutuhkan
`supabase/migrations/20261211010000_create_companies.sql`. Migrasi ini membuat profil perusahaan milik
pemilik akun, RLS kepemilikan, dan status awal `UNVERIFIED`. NIB/NPWP disimpan sebagai SHA-256 dari
angka saja; nilai asli tidak disimpan. Verifikasi tetap manual dan tidak boleh dinaikkan oleh pemilik
melalui publishable key/RLS.

Verifikasi dokumen perusahaan memerlukan
`supabase/migrations/20261211020000_create_company_verification.sql`. Migrasi ini membuat bucket private
`company-verification` dan tabel dokumen dengan status review `PENDING`. Pemilik dapat unggah/hapus
dokumen pending, tetapi hanya moderator tepercaya dengan service-role credential yang boleh menyetujui
atau menolak dokumen dan mengubah `verification_tier` perusahaan.

Satu akun Supabase dapat menjadi pelamar dan pemberi kerja sekaligus. Registrasi/login tidak memisahkan
akun per role. Profil pelamar berada di `applicant_profiles`, sedangkan perusahaan milik akun yang sama
berada di `companies` dan dapat dibuka dari mode perusahaan. Menu Mode Pelamar dan Mode Perusahaan hanya
memindahkan dashboard; identitas Supabase dan seluruh RLS tetap memakai `auth.uid()`. Otorisasi perusahaan
tetap memerlukan kepemilikan `owner_user_id` dan status verifikasi yang sesuai.

Moderasi memerlukan penerapan
`supabase/migrations/20261211030000_company_verification_moderation.sql`, lalu menambahkan satu
`auth.users.id` ke tabel `public.app_admins` melalui Supabase Dashboard atau SQL Editor. Jangan buat
admin melalui publishable key. Halaman `/admin/verifikasi` hanya dapat dibuka oleh user yang tercatat
di `app_admins`; keputusan disimpan melalui RPC atomik `review_company_verification`.

Review lamaran memerlukan
`supabase/migrations/20261211050000_create_employer_application_review.sql`. Migrasi menautkan lamaran
ke perusahaan/lowongan saat lamaran real tersedia, memberi employer hanya akses baca/status pada
lamaran miliknya, dan menyediakan RPC pembaruan status. Lamaran dummy tidak memiliki perusahaan
real dan harus tetap terlabel sebagai contoh; mereka tidak masuk antrean employer produksi.

Manajemen lowongan memerlukan migrasi
`supabase/migrations/20261211040000_create_employer_jobs.sql` lalu
`supabase/migrations/20261211060000_moderate_employer_jobs.sql`. Migrasi kedua membatasi perubahan
status melalui RPC: employer terverifikasi dapat mengirim draft untuk ditinjau atau menutup
lowongannya, sedangkan administrator pada `app_admins` dapat menyetujui/menolak melalui
`/admin/lowongan`. Penolakan wajib disertai catatan dan dapat diperbaiki sebelum diajukan ulang.
Jalankan semua migrasi database satu kali sesuai urutan timestamp di Supabase SQL Editor (termasuk
migrasi review lamaran di antara keduanya); jangan masukkan
service-role key ke aplikasi browser.

Perintah lain: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Font (Newsreader, Plus Jakarta Sans, JetBrains Mono) diambil dari Google Fonts saat build, jadi mesin build perlu akses internet.

## Dokumentasi

`PRD.md` (produk), `ARCHITECTURE.md` (arsitektur & keamanan), `CLAUDE.md` (panduan pengembangan), `DECISIONS.md` (catatan keputusan).

Snapshot data wilayah administratif dan atribusi lisensinya dicatat di
[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
