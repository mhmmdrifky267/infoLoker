# ARCHITECTURE.md — Arsitektur Sistem, Integrasi API & Keamanan Tingkat Tinggi

## 1. Arsitektur Umum (Next.js App Router)
Aplikasi menggunakan pendekatan **Modular Monolith** berbasis Next.js 16:
- **Frontend & SSR:** Server Components untuk halaman daftar lowongan dan detail lowongan (SEO optimal untuk pencarian loker per kota/industri), dikombinasikan dengan Client Components untuk filter interaktif dan form lamaran multi-langkah.
- **Backend API & Server Actions:** Menangani mutasi data (submit lamaran, unggah CV, verifikasi perusahaan) dengan validasi ketat di server.
- **Ingestion & Connector Layer (`src/lib/connectors/`):** Lapisan adaptor terpisah untuk menarik dan menormalisasi data lowongan dari API pemerintah maupun mitra swasta ke skema internal yang seragam.

## 2. Arsitektur Agregasi API Lowongan (Multi-Sumber)
Karena penyedia lowongan berasal dari pemerintah (misalnya ekosistem Kemnaker/SIAPkerja, portal karier BUMN, dinas tenaga kerja daerah) dan portal swasta/UMKM, sistem menggunakan **Adapter Pattern**:

```text
[API Pemerintah / Disnaker] ──┐
[API Portal Mitra / BUMN]   ──┼──> [Connector Normalizer] ──> [Deduplicator & Validator] ──> [Database Utama]
[Form Input PT & UMKM]      ──┘
```

### Aturan Normalisasi Data Eksternal
1. Setiap sumber memiliki `connector` independen (misal: `kemnakerAdapter.ts`, `bumnAdapter.ts`, `partnerFeedAdapter.ts`).
2. Data eksternal dipetakan ke kode wilayah standar nasional (**Kode Kemendagri** untuk Provinsi & Kabupaten/Kota) dan taksonomi industri internal agar filter lintas kota/industri selalu konsisten.
3. **Deduplikasi:** Menggunakan kombinasi `normalized_company_name + normalized_job_title + city_code` untuk mencegah lowongan ganda dari dua sumber berbeda.
4. **Kepatuhan API:** Gunakan *scheduled cron job* / background worker dengan *rate limit* dan *caching* agar tidak membebani API pihak ketiga serta menjaga kecepatan respons pengguna.

## 3. Skema Data Inti (Konseptual)
Saat mengimplementasikan database (disarankan PostgreSQL + Prisma/Drizzle), gunakan entitas utama berikut:

1. **`users`**: `id`, `email`, `password_hash` / `oauth_provider`, `role` (`APPLICANT`, `EMPLOYER`, `ADMIN`), `mfa_enabled`, `created_at`.
2. **`applicant_profiles`**: `user_id`, `full_name`, `phone_encrypted`, `city_name`, `province_name`, optional validated `city_code`/`province_code`, `headline`, `summary`, `skills[]`, `experience_json`, `education_json`.
3. **`cv_documents`**: `id`, `applicant_id`, `storage_key` (bukan URL publik), `original_filename_encrypted`, `mime_type`, `file_size`, `checksum_sha256`, `virus_scan_status`, `created_at`.
4. **`companies`**: `id`, `owner_user_id`, `name`, `slug`, `entity_type` (`GOV`, `BUMN`, `PT`, `CV`, `UMKM`), `industry_code`, `city_code`, `province_code`, `verification_tier` (`UNVERIFIED`, `VERIFIED_UMKM`, `VERIFIED_PT`, `VERIFIED_GOV`, `SUSPENDED`), `nib_hash`, `npwp_hash`, `website_url`, `address`, `verified_at`.
5. **`jobs`**: `id`, `company_id`, `source_type` (`DIRECT`, `EXTERNAL_API`), `source_name`, `external_url`, `title`, `slug`, `industry_code`, `city_code`, `province_code`, `work_mode` (`ONSITE`, `HYBRID`, `REMOTE`), `employment_type`, `salary_min`, `salary_max`, `salary_visibility` (`EXACT`, `RANGE`, `ESTIMATED_UMK`), `requirements_json`, `description_sanitized`, `screening_questions_json`, `status` (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `CLOSED`, `FLAGGED`), `expires_at`.
6. **`applications`**: `id`, `job_id`, `applicant_id`, `cv_document_id`, `cover_note_encrypted`, `screening_answers_encrypted`, `status` (`SUBMITTED`, `VIEWED`, `SHORTLISTED`, `INTERVIEW`, `OFFERED`, `REJECTED`), `applied_at`, `updated_at`.
7. **`audit_logs`**: `id`, `actor_user_id`, `action` (misal: `VIEW_CV`, `DOWNLOAD_CV`, `VERIFY_COMPANY`, `FLAG_JOB`), `target_type`, `target_id`, `ip_hash`, `user_agent`, `created_at`.

## 4. Standar Keamanan Tingkat Tinggi (Security Blueprint)

### A. Perlindungan Data Pribadi (PII) & Enkripsi
- **Field-Level Encryption:** Data sensitif pelamar (nomor telepon, catatan lamaran, jawaban skrining) dienkripsi di level aplikasi menggunakan `AES-256-GCM` sebelum disimpan ke database.
- **Isolasi File CV:**
  - File CV disimpan di bucket Supabase Storage `cv-vault` yang private; objek diberi key UUID per user dan tidak memakai URL publik.
  - Metadata menyimpan nama file yang dienkripsi AES-256-GCM; hanya PDF sampai 5 MB yang diterima, maksimal tiga dokumen per pelamar.
  - Setiap unggahan mulai dengan status `PENDING_SCAN`. Pemilik hanya boleh membaca metadata dan menghapus file miliknya; RLS tidak memberi pemilik hak mengubah status pemindaian.
  - Worker internal Docker Compose mengambil dokumen pending dengan server-only service key, memeriksa metadata/checksum/PDF, lalu mengirim bytes ke ClamAV `INSTREAM` pada jaringan internal Docker. File tidak dikirim ke API pemindaian pihak ketiga dan port ClamAV tidak dipublikasikan ke host.
  - Role PostgreSQL `service_role` diberi `SELECT` atas metadata CV dan `UPDATE` hanya pada kolom `virus_scan_status`; worker tidak mengubah kepemilikan atau kolom metadata lainnya.
  - Status berubah menjadi `CLEAN` hanya setelah semua pemeriksaan lolos dan ClamAV menjawab eksplisit `stream: OK`. Deteksi malware atau validasi gagal menjadi `INFECTED`; gangguan worker/ClamAV tetap `PENDING_SCAN` dan dicatat di log container.
  - Unduhan hanya melalui endpoint server `/api/files/cv/[id]` yang memverifikasi sesi pemilik dan status `CLEAN`, lalu mencatat audit sebelum mengirim file. Tidak ada akses unduh untuk status pending/terinfeksi.
  - Endpoint employer/application belum tersedia. Ketika modul lamaran dibuat, akses HRD harus memverifikasi:
    1. Sesi pengguna valid & akun perusahaan terverifikasi.
    2. Pelamar benar-benar melamar ke lowongan milik perusahaan tersebut.
    3. Memberi akses singkat dan mencatat peristiwa akses ke tabel `audit_logs`.
  - Status `CLEAN` hanya boleh ditetapkan scanner internal memakai kredensial server tepercaya. Service-role key disimpan pada `.env.scanner` lokal/secret store deployment dan hanya diberikan ke worker; tidak boleh berada di browser, image layer, atau repository.

### B. Keamanan Unggahan & Input
- **Validasi File Ketat:** Periksa ekstensi, MIME type, dan *magic bytes* file untuk memastikan file benar-benar PDF (`%PDF`) atau DOCX valid, bukan skrip berbahaya yang disamarkan. Batas ukuran maksimal 5 MB.
- **Sanitasi HTML/Markdown:** Deskripsi lowongan dari perusahaan maupun API eksternal wajib disanitasi (misalnya dengan `DOMPurify` / sanitizer server-side) untuk mencegah serangan **XSS (Cross-Site Scripting)**.

### C. Autentikasi, Otorisasi & Anti-Abuse
- **RBAC (Role-Based Access Control) & Row-Level Ownership:** Setiap query database wajib memfilter kepemilikan data (`where: { companyId: session.companyId }`) untuk mencegah kerentanan **IDOR (Insecure Direct Object Reference)**.
- **Autentikasi Kuat:** Password di-hash dengan `Argon2id` atau `bcrypt` (cost >= 12). Wajib menyediakan opsi **2FA/MFA** untuk akun pemberi kerja/HRD agar akun perusahaan terverifikasi tidak mudah dibajak penipu.
- **Rate Limiting & Bot Protection:** Terapkan pembatasan permintaan pada endpoint login, registrasi, unggah CV, dan pengiriman lamaran untuk mencegah *spam* dan *scraping* massal data pelamar.
- **Security Headers (`next.config.ts`):** Wajib mengaktifkan `Content-Security-Policy (CSP)`, `Strict-Transport-Security (HSTS)`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `Referrer-Policy: strict-origin-when-cross-origin`.

## 5. Backend Autentikasi dan Data Pelamar (Supabase)
- **Auth dan PostgreSQL:** Supabase Auth menangani registrasi, verifikasi email, login, dan sesi. PostgreSQL Supabase menyimpan profil pelamar. Password tidak disimpan atau di-hash oleh aplikasi; pengelolaan kredensial menjadi tanggung jawab Supabase Auth.
- **Next.js SSR:** Gunakan `@supabase/ssr` untuk klien browser/server berbasis cookie. Refresh sesi pada `src/proxy.ts` tanpa menghapus header CSP nonce yang sudah diterapkan.
- **Environment:** `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` adalah konfigurasi publik; `NEXT_PUBLIC_SITE_URL` menentukan callback email. Semua tabel yang diakses aplikasi wajib memakai Row Level Security (RLS) dan kebijakan kepemilikan. Jangan menaruh secret/service-role key di variabel `NEXT_PUBLIC_*`, bundle, atau kode klien; tahap ini tidak memerlukan secret key.
- **Profil:** Tabel `applicant_profiles` memakai `user_id` dari `auth.uid()` sebagai primary key. Kebijakan SELECT/INSERT/UPDATE hanya mengizinkan pengguna mengakses baris miliknya sendiri. Server Action tetap memvalidasi dan membatasi field yang dapat ditulis; nomor WhatsApp dienkripsi dengan AES-256-GCM dan AAD user ID sebelum disimpan.
- **Kesiapan deployment:** Redirect URL dan email confirmation harus dikonfigurasi pada Supabase Auth. Migrasi SQL perlu diterapkan ke proyek Supabase sebelum profil persisten digunakan.