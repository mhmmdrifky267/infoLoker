# IMPLEMENTATION_PLAN.md - Rencana Implementasi Bertahap

## Prinsip Eksekusi

Mengerjakan satu tahap spesifik dalam satu sesi, memverifikasi lint/typecheck/build, lalu melanjutkan ke tahap berikutnya.

## Tahap 0 - Fondasi

- [x] Struktur `src/` dan alias `@/*`
- [x] TypeScript strict
- [x] Header keamanan dan CSP berbasis nonce
- [x] Kontrak tipe pelamar dan lowongan
- [x] Modul enkripsi PII, signed CV token, validasi PDF, sanitasi, dan audit log
- [x] Master wilayah serta referensi UMP/UMK
- [x] Lapisan adapter dan deduplikasi lowongan

## Tahap 1 - Landing Page

- [x] Header dan navigasi publik
- [x] Hero pencarian lowongan
- [x] Ringkasan perlindungan pelamar
- [x] Strip verifikasi dan keamanan
- [x] Lowongan unggulan representatif
- [x] Daftar bidang kerja
- [x] Ajakan bagi pemberi kerja
- [x] Footer
- [x] Pemeriksaan visual beranda pada desktop, tablet, dan mobile tanpa overflow horizontal

## Tahap 2 - Eksplorasi dan Pencarian

- [x] Route `/loker`
- [x] Pencarian berdasarkan judul dan lokasi
- [x] Filter provinsi, industri, gaji minimum, tipe kerja, dan mode kerja
- [x] Filter provinsi, kabupaten/kota, dan kecamatan dengan autocomplete data wilayah Indonesia
- [x] State pencarian berbasis URL
- [x] State kosong, loading, dan error
- [x] Dataset dummy nasional lintas 38 provinsi, tipe kerja, mode kerja, industri, dan status rekrutmen

## Tahap 3 - Detail Lowongan

- [x] Route `/loker/[slug]`
- [x] Header perusahaan dan badge verifikasi
- [x] Transparansi gaji
- [x] Pembanding gaji UMK/UMP daerah untuk lowongan bulanan dengan referensi resmi 2026 yang tersedia
- [x] Sumber dan placeholder tautan asli
- [x] Indikator keamanan serta pelaporan

## Tahap 4 - Autentikasi dan Pelamar

- [x] Registrasi dan login
- [x] Supabase Auth dan SSR cookie session foundation
- [x] RLS profile schema
- [x] Profil pelamar
- [x] Dashboard pelamar dengan ringkasan akun, tautan profil/CV, dan riwayat kosong tanpa data palsu
- [x] CV vault: validasi PDF, bucket private/quarantine, batas 3 file, nama terenkripsi, metadata RLS, audit, dan unduh pemilik berstatus CLEAN
- [x] Worker scanner internal ClamAV terautentikasi; hanya worker yang boleh menetapkan CLEAN/INFECTED
- [ ] Jalankan dan verifikasi kontainer scanner terhadap Supabase setelah Docker dan secret runtime tersedia
- [ ] Akses CV HRD hanya melalui lamaran terverifikasi dan employer terverifikasi
- [ ] Jalankan migrasi lamaran dan uji kirim lamaran demo dengan CV bersih
- [x] Lamaran pelamar: CV bersih, surat/catatan terenkripsi, snapshot lowongan dummy, pencegahan duplikat
- [x] Application tracker dengan status awal SUBMITTED dan riwayat pelamar

### Model Akun Dua Peran

- [x] Satu akun Supabase dipakai untuk pelamar dan pemberi kerja
- [x] Tidak ada registrasi akun terpisah atau pemilihan role yang mengubah identitas login
- [x] Profil pelamar dan profil perusahaan disimpan terpisah pada tabel yang sama milik `auth.uid()`
- [x] Navigasi mode pelamar dan mode perusahaan tersedia di seluruh dashboard
- [x] Otorisasi perusahaan tetap berbasis kepemilikan perusahaan dan status verifikasi

## Tahap 5 - Employer dan Admin

- [ ] Jalankan migrasi perusahaan dan uji registrasi employer
- [x] Registrasi perusahaan dasar dengan status UNVERIFIED dan NIB/NPWP sebagai hash
- [ ] Terapkan migrasi dokumen verifikasi dan uji antrean private
- [x] Upload dokumen legalitas PDF private; status review PENDING dan tidak dapat disetujui pemilik
- [x] Workflow moderator untuk APPROVED/REJECTED dan perubahan tier perusahaan
- [x] Workflow moderator internal dengan RPC atomik APPROVED/REJECTED dan audit
- [ ] Terapkan migrasi lowongan dan uji draft/pengajuan moderasi
- [x] Manajemen lowongan employer: draft, status moderasi, tutup lowongan, dan RLS kepemilikan perusahaan
- [ ] Terapkan migrasi moderasi lowongan dan uji approve/reject serta RLS
- [ ] Terapkan migrasi review lamaran dan uji RLS/status recruiter
- [x] Antrean lamaran employer, pembaruan status terotorisasi, dan akses CV melalui verifikasi lamaran/perusahaan
- [x] Moderasi publikasi lowongan dengan antrean admin, keputusan atomik, dan catatan penolakan
- [ ] Laporan lowongan dan dashboard audit
