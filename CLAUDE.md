# CLAUDE.md — Panduan Utama Pengembangan InfoLoker.id

## 1. Identitas Proyek
- **Nama Aplikasi:** InfoLoker.id
- **Deskripsi:** Platform agregator dan portal lowongan kerja nasional yang menjangkau seluruh kabupaten/kota di Indonesia, menghubungkan pencari kerja dengan instansi pemerintah, perusahaan swasta (PT/CV), BUMN, dan UMKM di seluruh sektor industri.
- **Prinsip Utama:** Keaslian lowongan (anti-penipuan), perlindungan data pribadi pelamar (high-security PII & CV storage), dan desain antarmuka lokal yang autentik (anti-template AI).

## 2. Tech Stack & Konvensi Dasar
- **Framework:** Next.js `16.5.1` (App Router, Server Components, Server Actions, Route Handlers)
- **UI Library:** React `19.3.1`
- **Bahasa:** TypeScript `^5` (Strict Mode wajib aktif; dilarang menggunakan `any` tanpa alasan eksplisit)
- **Styling:** Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`)
- **Auth & Database:** Supabase Auth dan PostgreSQL dengan `@supabase/ssr` untuk sesi Next.js berbasis cookie dan `@supabase/supabase-js` untuk klien Supabase.
- **Ekspansi Stack:** Paket awal di `package.json` bersifat minimal. Jika menambahkan library baru (misalnya ORM seperti Prisma/Drizzle, validasi `zod`, auth seperti Auth.js/Supabase, storage S3/R2, atau ikon), **wajib memperbarui dokumentasi** di `ARCHITECTURE.md` dan `CLAUDE.md` serta menjelaskan alasannya sebelum instalasi.

## 3. Aturan Kerja untuk Claude (Guardrails)
1. **Kerjakan Bertahap:** Eksekusi satu tugas spesifik per sesi berdasarkan `IMPLEMENTATION_PLAN.md`. Jangan membuat seluruh sistem sekaligus dalam satu prompt.
2. **Keamanan Data Sensitif (Zero-Trust PII):**
   - Data pelamar (NIK/identitas opsional, nomor HP, alamat, file CV, portofolio) adalah data rahasia.
   - Jangan pernah mengekspos URL publik langsung untuk file CV. Gunakan *signed URL* dengan masa berlaku singkat dan validasi kepemilikan (hanya pelamar terkait dan HRD perusahaan terverifikasi yang dapat mengakses).
   - Sanitasi seluruh input pengguna dan validasi tipe/ukuran file CV di sisi server (hanya PDF/DOCX, cek *magic bytes*, maks 5MB).
3. **Anti-Penipuan Loker (Employer Verification):**
   - Setiap pemberi kerja wajib memiliki status verifikasi (`UNVERIFIED`, `VERIFIED_UMKM`, `VERIFIED_PT`, `VERIFIED_GOV`, `SUSPENDED`).
   - Lowongan dari agregator eksternal (API pemerintah/portal mitra) wajib menampilkan label sumber asli dan tautan verifikasi resmi.
4. **Anti-Template AI (UI/UX Standard):**
   - Dilarang membuat tampilan generik penuh gradasi ungu/biru mengambang atau kartu seragam tanpa hierarki informasi.
   - Ikuti standar tipografi, warna editorial Indonesia, kepadatan informasi tinggi namun bersih, dan komponen interaktif sesuai `DESIGN_SYSTEM.md`.
5. **Verifikasi Kode:** Setelah setiap perubahan kode, jalankan `npm run lint` dan `npm run build` (atau `npx tsc --noEmit`) untuk memastikan tidak ada error tipe maupun build.
6. **Kredensial Supabase:** Simpan URL dan publishable key di `.env.local` sesuai `.env.example`. Jangan commit `.env.local` atau secret/service-role key. Aktifkan RLS pada setiap tabel yang dapat diakses aplikasi.

## 4. Struktur Direktori Standar
```text
src/
├── app/                    # App Router (halaman publik, dashboard pelamar, dashboard HRD, API routes)
│   ├── (public)/           # Beranda, eksplorasi loker, detail loker, profil perusahaan
│   ├── (auth)/             # Login, registrasi pelamar & pemberi kerja
│   ├── dashboard/
│   │   ├── pelamar/        # Profil, CV vault, riwayat lamaran, loker tersimpan
│   │   └── perusahaan/     # Manajemen loker, verifikasi legalitas, review pelamar
│   └── api/
│       ├── jobs/           # Agregasi & pencarian loker lintas sumber
│       ├── applications/   # Submit lamaran terenkripsi
│       └── files/          # Secure CV upload & signed download endpoint
├── components/
│   ├── ui/                 # Komponen primitif (Button, Badge, Modal, Drawer, Input)
│   ├── jobs/               # JobCard, FilterSidebar, SalaryBadge, VerificationBadge
│   └── layout/             # Navbar, Footer, MobileFilterSheet
├── lib/
│   ├── connectors/         # Adapter API eksternal (Kemnaker/SIAPkerja, BUMN, portal mitra)
│   ├── security/           # Enkripsi PII, validasi file, rate limiting, audit log
│   ├── db/                 # Skema database & query layer
│   └── validators/         # Skema validasi Zod untuk form & API
└── types/                  # Definisi tipe TypeScript global
```