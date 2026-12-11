# DECISIONS.md — Catatan Keputusan Arsitektur & Standar Teknis

## ADR-001: Pendekatan Paket Minimal di Awal (`package.json`)
- **Konteks:** Proyek dimulai dengan `Next.js 16.5.1`, `React 19.3.1`, `Tailwind CSS 4.3.3`, dan `TypeScript 5` tanpa dependensi eksternal berlebih.
- **Keputusan:** Membangun seluruh struktur UI, sistem filter berbasis URL, validasi tipe, dan alur UX terlebih dahulu menggunakan fitur bawaan Next.js/React sebelum menambahkan library pihak ketiga (database, auth, storage, ikon).
- **Konsekuensi:** Setiap penambahan library baru wajib dicatat di bagian bawah dokumen ini agar dependensi tetap ramping, aman dari celah keamanan (*supply-chain risk*), dan kompatibel dengan React 19 + Next.js 16.

## ADR-002: Prinsip Minimisasi Data Pelamar (Privacy by Design)
- **Konteks:** Banyak penipuan lowongan kerja di Indonesia menargetkan foto KTP, kartu keluarga, dan data pribadi sensitif pelamar sejak tahap melamar awal.
- **Keputusan:** Form lamaran awal di InfoLoker.id **melarang** pengumpulan foto KTP, nomor KK, maupun data perbankan. Data yang dikumpulkan dibatasi pada kontak profesional, domisili kota, kualifikasi kerja, dan dokumen CV yang dienkripsi.
- **Konsekuensi:** Mengurangi dampak risiko kebocoran data dan meningkatkan kepercayaan pencari kerja.

## ADR-003: Transparansi Status Verifikasi Pemberi Kerja
- **Konteks:** Aplikasi menggabungkan lowongan dari instansi pemerintah, perusahaan besar (PT), dan UMKM lokal.
- **Keputusan:** Setiap lowongan wajib menampilkan asal sumber dan tingkat verifikasi entitas secara visual (`Instansi Pemerintah`, `BUMN`, `PT Terverifikasi`, `UMKM Terverifikasi`, atau `Agregasi Sumber Resmi`). Akun baru tanpa dokumen NIB/identitas usaha tidak dapat menayangkan lowongan secara langsung tanpa moderasi.

## ADR-004: Fondasi Direktori `src/`, Keamanan HTTP Header, & Pemisahan Kontrak PII (Task 1.1 & 1.2)
- **Konteks:** Template awal Next.js masih menaruh `app/` di root tanpa konfigurasi *security headers*, *strict indexing*, *design tokens* editorial, maupun kontrak tipe data pelamar dan lowongan.
- **Keputusan:**
  1. Memindahkan seluruh kode aplikasi ke `src/` (`app/`, `components/ui/`, `components/jobs/`, `lib/`, `types/`, `services/adapters/`) dengan alias `@/* -> ./src/*` serta mengaktifkan `strict` dan `noUncheckedIndexedAccess`.
  2. Menetapkan header keamanan HTTP global di `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, dan `Content-Security-Policy` yang memblokir inline script pada build produksi). Catatan: saat rute autentikasi dinamis ditambahkan, CSP dapat ditingkatkan menggunakan nonce per-request melalui `proxy.ts` jika diperlukan. Selain itu, `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"` diaktifkan agar evaluasi `@tailwindcss/turbopack` berjalan tanpa socket TCP loopback `childProcesses` yang terkena `EACCES` di lingkungan Windows + Node.js v24.14.0.
  3. Mendefinisikan token desain Tailwind v4 editorial di `src/app/globals.css` (latar `#FAF9F6`, tinta `#111827`, aksen `#0F5132`/`#064E3B`, tipografi `Newsreader` + `Plus Jakarta Sans` + `JetBrains Mono` `tabular-nums`) serta memisahkan tipe `ApplicantPII` dari `JobApplication` dan mewajibkan validasi CV berformat `application/pdf` maksimal 5 MB di `src/types/applicant.ts`.
- **Konsekuensi:** Seluruh modul fitur berikutnya memiliki batas arsitektur yang ketat terhadap IDOR/XSS/kebocoran PII dan standar visual editorial yang konsisten.

## ADR-005: Modul Keamanan & Validasi Zero-Dependency Berbasis `node:crypto` (Task 1.3)
- **Konteks:** Implementasi enkripsi PII (`AES-256-GCM`), validasi CV PDF, *signed token* akses CV, sanitasi HTML deskripsi lowongan, audit log, dan validator form lamaran perlu dilakukan tanpa menambah dependensi eksternal yang berisiko sesuai ADR-001.
- **Keputusan:** Menggunakan `node:crypto` bawaan Node.js untuk `encryptPii`/`decryptPii` (dengan AAD opsional dan format berversi `v1`), HMAC-SHA256 berbatas TTL maks 300 detik untuk token unduhan CV, validasi *magic bytes* `%PDF-` plus penolakan aksi PDF berbahaya (`/JavaScript`, `/Launch`, `/OpenAction`, `/EmbeddedFile`), sanitasi HTML whitelist sisi server, serta penolakan eksplisit field KTP/KK/perbankan pada `validateApplicationInput`.
- **Konsekuensi:** Dependensi `package.json` tetap ramping, dan seluruh kontrol keamanan inti dapat diuji langsung secara unit test sebelum rute API dan database ditambahkan.

## ADR-006: Master Wilayah Kemendagri & Referensi Upah Terverifikasi (Task 2.1 / Tahap 3)
- **Konteks:** Filter wilayah dan pembanding gaji membutuhkan kode wilayah yang konsisten serta angka UMP/UMK yang bersumber dari keputusan pemerintah, bukan estimasi atau angka yang belum diverifikasi.
- **Keputusan:** Data wilayah Indonesia disimpan lokal dengan kode Kemendagri. Pembanding gaji menggunakan snapshot 2026 yang menyimpan kode kota/provinsi, jenis upah, nominal bulanan, nomor keputusan, dan tautan sumber pemerintah. UMK kota diprioritaskan; UMP provinsi hanya dipakai jika data UMK kota tidak tersedia. Perbandingan dibatasi pada gaji bulanan full-time/kontrak; pekerjaan harian, paruh waktu, magang, atau tanpa gaji bulanan tidak dibandingkan.
- **Konsekuensi:** Snapshot upah hanya mencakup wilayah yang sudah memiliki referensi terverifikasi; data yang belum tersedia tidak diestimasi dan antarmuka menyatakannya secara eksplisit. Hasil pembanding adalah informasi, bukan penilaian kepatuhan hukum.

## ADR-007: Lapisan Agregasi Adapter Pattern & Deduplikasi Berbasis Trust (Task 2.2)
- **Konteks:** Lowongan dari SIAPkerja/Kemnaker, portal karier BUMN, dan Disnaker/UMKM memiliki skema JSON berbeda, berpotensi duplikat, dan berisiko mengandung markup HTML tidak tepercaya maupun URL tidak aman.
- **Keputusan:** Menerapkan `JobConnectorAdapter` dengan `buildNormalizedJobListing` terpusat (`sanitizePlainText`, `sanitizeJobHtml`, `sanitizeExternalUrl`, dan validasi kode wilayah Kemendagri), `aggregateJobsFromConnectors` berbasis `Promise.allSettled` untuk isolasi kegagalan per sumber, serta `deduplicateJobListings` yang memprioritaskan tier verifikasi lebih tinggi (`GOVERNMENT` > `VERIFIED_PT` > `VERIFIED_UMKM` > `UNVERIFIED`).
- **Konsekuensi:** Gangguan satu API mitra tidak melumpuhkan portal, deskripsi eksternal selalu aman dari XSS, dan lowongan duplikat otomatis tersaring menuju sumber yang paling terverifikasi.

## ADR-008: CSP Berbasis Nonce via `src/proxy.ts` (penyempurnaan ADR-004)
- **Konteks:** CSP statis di `next.config.ts` yang memblokir inline script akan merusak hidrasi App Router (Next.js menyisipkan inline script untuk payload RSC). Panduan resmi Next.js 16 hanya menyediakan dua jalur: `'unsafe-inline'` atau nonce per-request.
- **Keputusan:** `Content-Security-Policy` dibuat per-request di `src/proxy.ts` dengan `nonce` + `'strict-dynamic'` (script), sedangkan header lain tetap di `next.config.ts`. Root layout memanggil `await connection()` agar seluruh halaman dirender dinamis. `style-src` memakai `'unsafe-inline'` (risiko lebih rendah daripada script).
- **Konsekuensi:** Inline script tanpa nonce terblokir di produksi. Halaman tidak bisa di-prerender statis (tidak kompatibel dengan PPR); caching dilakukan di level data/CDN. Terverifikasi: header dan nonce muncul pada `next start`.

## Catatan Task 1.1–1.3 (build ulang dari nol)
- `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"` dapat membuat proses abort pada versi Node yang terdampak bug teardown worker-thread (lihat dokumentasi Next.js). Gunakan hanya bila `childProcesses` bermasalah (EACCES di Windows + Node v24.14.0).
- Pengujian: `npm test` (node:test, 7 test) mencakup enkripsi PII, signed token CV, validasi PDF, sanitasi HTML/URL, validator lamaran, dan audit log.

## ADR-009: Landing Page Editorial InfoLoker.id (Task 3.1)
- **Konteks:** Fondasi Next.js, keamanan, data wilayah, adapter lowongan, dan komponen dasar sudah tersedia, tetapi beranda masih berupa halaman penjelasan sementara.
- **Keputusan:** Membangun landing page publik sebagai Server Component statis dengan header, pencarian loker, ringkasan perlindungan pelamar, lowongan unggulan, daftar bidang kerja, ajakan bagi pemberi kerja, dan footer. Semua navigasi internal menggunakan anchor/rute Next.js yang akan terhubung pada tahap eksplorasi berikutnya. Komponen ikon dibuat inline tanpa menambah library UI eksternal.
- **Konsekuensi:** Landing page dapat dipotong menjadi komponen layout dan akan menjadi entry point konsisten untuk fitur pencarian, detail lowongan, autentikasi, dan dashboard pada task berikutnya. Data lowongan unggulan saat ini masih representatif dan harus diganti dari connector/database sebelum produksi.
- **Status implementasi:** Selesai pada `2026-12-10`; divalidasi dengan `npm run lint`, `npm run typecheck`, dan `npm run build`.

## ADR-010: Data Dummy Terstruktur untuk Eksplorasi Lowongan (Task 3.2)
- **Konteks:** Tahap pencarian perlu diimplementasikan sebelum kredensial API dan data provider resmi tersedia.
- **Keputusan:** Menyediakan data lowongan dummy berkontrak sebagai `DummyJob`, dengan label provinsi, industri, tipe kerja, mode kerja, gaji, status verifikasi, sumber, dan lokasi. Route `/loker` memfilter data berdasarkan `searchParams` dan mempertahankan seluruh pilihan pada URL untuk dapat dibagikan dan ditinjau ulang.
- **Konsekuensi:** Fitur pencarian dapat diuji end-to-end tanpa dependensi database atau API. Data dummy wajib diganti oleh hasil connector normalisasi sebelum rilis produksi dan tidak boleh ditampilkan seolah berasal dari sumber real-time.
- **Status implementasi:** Selesai pada `2026-12-10`; pencarian mencakup kata kunci, lokasi, provinsi, industri, gaji minimum, tipe kerja, dan mode kerja.

## ADR-011: Detail Lowongan dengan Konteks Transparansi (Task 3.3)
- **Konteks:** Hasil pencarian memerlukan halaman yang menjelaskan lowongan dan memberi konteks verifikasi tanpa membuka alur lamaran atau penyimpanan PII lebih awal.
- **Keputusan:** Menambahkan route dinamis `/loker/[slug]` dari data dummy terstruktur, dengan ringkasan gaji, tipe dan mode kerja, kualifikasi, fasilitas, status verifikasi, sumber informasi, placeholder tautan resmi, serta peringatan anti-pungutan dan pelaporan.
- **Konsekuensi:** Struktur siap dipakai detail real setelah connector/database tersedia. Tombol lamaran dan pelaporan sengaja masih merupakan prototipe UI sampai autentikasi, authorization, dan endpoint keamanan diimplementasikan.
- **Status implementasi:** Selesai pada `2026-12-10`.

## ADR-012: Supabase Auth dan PostgreSQL untuk Tahap Pelamar (Task 4.1)
- **Konteks:** Tahap pelamar memerlukan autentikasi dan penyimpanan persisten yang aman, sedangkan proyek belum memiliki database atau session provider.
- **Keputusan:** Menggunakan Supabase Auth dan PostgreSQL; Next.js SSR memakai `@supabase/ssr` dengan cookie. Tabel profil menerapkan RLS berbasis `auth.uid()`. Konfigurasi URL dan anon key disediakan melalui environment; aplikasi tidak memakai service-role key untuk alur ini.
- **Alasan:** Menyediakan auth/email confirmation dan PostgreSQL terkelola tanpa membuat sistem password dan session sendiri. RLS menjaga batas kepemilikan data jika query dilakukan melalui klien anon yang dibatasi.
- **Konsekuensi:** Fitur persisten memerlukan proyek Supabase, konfigurasi redirect/email, serta penerapan migrasi SQL. Kredensial project tidak disimpan di repository. File CV pada tahap berikutnya wajib berada di private storage dan hanya diakses melalui server yang memverifikasi kepemilikan.
- **Status implementasi:** Registrasi, login, callback verifikasi email, dan refresh sesi SSR diimplementasikan pada `2026-12-10`. Profil dan RLS schema diterapkan pada bagian implementasi terpisah.

## ADR-013: Profil Pelamar dengan RLS dan PII Terenkripsi (Task 4.2)
- **Konteks:** Setelah autentikasi tersedia, pelamar memerlukan profil dasar tanpa meminta data identitas sensitif yang tidak diperlukan pada tahap awal.
- **Keputusan:** Menyimpan nama, kota/provinsi, headline, ringkasan, dan daftar keahlian pada `applicant_profiles`; nomor WhatsApp dienkripsi dengan AES-256-GCM dan AAD user ID sebelum disimpan. Mengaktifkan RLS dengan kebijakan baca/tulis berbasis `auth.uid()`. Lokasi saat ini berupa nama bebas karena katalog kode wilayah belum tersedia sebagai modul runtime.
- **Konsekuensi:** Profil hanya dapat dikelola akun pemilik melalui Server Action dan Supabase RLS. Migrasi SQL harus diterapkan di proyek Supabase; nomor WhatsApp memerlukan `PII_ENCRYPTION_KEY` 32-byte. Perlu migrasi lokasi terstruktur ketika master wilayah terverifikasi siap.
- **Status implementasi:** Selesai pada `2026-12-10`; implementasi CV Vault dan lamaran tetap bagian selanjutnya.

## ADR-014: Brankas CV Private dan Karantina Wajib (Task 4.3)
- **Konteks:** Pelamar membutuhkan penyimpanan CV privat, namun aplikasi belum memiliki layanan pemindaian malware yang terpasang.
- **Keputusan:** Menerima PDF saja, maksimal 5 MB dan tiga dokumen per akun. Objek disimpan pada bucket Supabase `cv-vault` private, nama asli dienkripsi, metadata dilindungi RLS, serta setiap dokumen baru berstatus `PENDING_SCAN`. Akses unduh hanya untuk pemilik dan status `CLEAN`, melalui endpoint server yang mencatat audit dan mengalirkan file tanpa membocorkan URL storage. Batas Server Actions diatur ke 6 MB agar muat PDF 5 MB beserta multipart overhead.
- **Konsekuensi:** Pemilik tidak dapat menaikkan status scan melalui publishable key/RLS. Worker Docker internal menunggu healthcheck ClamAV, memerlukan service-role key hanya pada runtime scanner, dan memeriksa file dengan ClamAV tanpa mengirim dokumen ke layanan scan pihak ketiga. Jika worker atau engine gagal, status tetap `PENDING_SCAN`. Kredensial service-role tidak pernah boleh masuk browser atau repository.
- **Status implementasi:** Worker polling, validasi file/checksum, protokol ClamAV, Docker Compose, dan status database terverifikasi. Migrasi `supabase/migrations/20261210231500_create_cv_vault.sql` dan konfigurasi `.env.scanner` tetap prasyarat.

## ADR-015: Lamaran Demo Aman dengan Snapshot Lowongan dan RLS
- **Konteks:** Lowongan belum berasal dari tabel/connector produksi, tetapi pelamar memerlukan jalur lamaran dan tracker yang dapat diuji.
- **Keputusan:** Menyimpan lamaran Supabase dengan snapshot slug, judul, dan perusahaan dari data dummy; melarang duplikat per lowongan/pelamar; memakai hanya CV berstatus `CLEAN`; mengenkripsi catatan dan nomor telepon dengan AES-256-GCM; serta memperlihatkan riwayat hanya kepada pemilik melalui RLS.
- **Konsekuensi:** Lamaran yang dibuat di tahap ini jelas berlabel demo dan tidak boleh dipresentasikan sebagai lamaran real. Migrasi aplikasi harus diterapkan sebelum fitur aktif. Modul HRD dan perusahaan real harus diperkenalkan setelah tabel lowongan nyata tersedia.
- **Status implementasi:** Implementasi aplikasi, pencegahan duplikat, dan riwayat pelamar dibuat pada `2026-12-11`; pengujian Supabase terhadap migrasi menyusul penerapan SQL.

## ADR-016: Registrasi Pemberi Kerja dengan Verifikasi Manual (Task 5.1)
- **Konteks:** Pemberi kerja memerlukan identitas perusahaan sebelum manajemen lowongan dan review pelamar dapat dijalankan, tetapi status verifikasi tidak boleh ditentukan sendiri oleh pemilik akun.
- **Keputusan:** Menyimpan satu profil perusahaan per pemilik dengan `UNVERIFIED` sebagai status awal. Nama, jenis badan usaha, industri, kota/provinsi, situs resmi, alamat, dan hash NIB/NPWP disimpan melalui Server Action. RLS membatasi pembacaan dan perubahan profil kepada pemilik; policy insert/update mencegah pemilik menyetel status terverifikasi atau tanggal verifikasi.
- **Konsekuensi:** Migrasi `companies` dan verifikasi dokumen manual menjadi prasyarat sebelum lowongan real dipublikasikan. Data legalitas asli tidak disimpan; hanya SHA-256 digit NIB/NPWP yang tersimpan. Tabel `companies` belum mencakup bucket dokumen legalitas atau workflow moderator pada tahap ini.
- **Status implementasi:** Registrasi dan dashboard perusahaan dasar dibuat pada `2026-12-11`; migrasi SQL dan pengujian Supabase menyusul penerapan.

## ADR-017: Dokumen Verifikasi Perusahaan dalam Private Quarantine (Task 5.2)
- **Konteks:** Perusahaan memerlukan upload dokumen legalitas sebelum status verifikasi dapat ditinjau, tetapi pemilik tidak boleh mengendalikan hasil moderasi.
- **Keputusan:** Menyimpan dokumen PDF sampai 5 MB pada bucket private `company-verification`, dengan metadata nama terenkripsi, checksum, jenis dokumen, dan status `PENDING`/`APPROVED`/`REJECTED`. RLS owner hanya mengizinkan pembacaan dan penghapusan dokumen yang masih pending.
- **Konsekuensi:** Pemilik dapat mengunggah bukti legalitas tetapi tidak dapat menyetujui dokumen atau mengubah status perusahaan sendiri. Tinjauan dan akses admin memerlukan worker/service-role terotorisasi yang terpisah; belum ada dashboard admin pada tahap ini.
- **Status implementasi:** UI dan migrasi antrean dokumen dibuat pada `2026-12-11`; penerapan migrasi dan pengujian storage menyusul.

## ADR-018: Moderasi Verifikasi Perusahaan dengan Daftar Admin Terpusat (Task 5.3)
- **Konteks:** Status verifikasi perusahaan tidak boleh ditetapkan pemilik melalui publishable API, tetapi perlu workflow keputusan yang konsisten dan terdokumentasi.
- **Keputusan:** Menambahkan tabel `app_admins`, helper SQL `is_app_admin()`, dan RPC `review_company_verification` dengan `SECURITY DEFINER` yang memvalidasi admin, status pending, keputusan, dan panjang catatan dalam satu transaksi. Persetujuan menetapkan tier berdasarkan entitas; penolakan mengembalikan perusahaan ke `UNVERIFIED`.
- **Konsekuensi:** Akun moderator harus didaftarkan manual oleh operator tepercaya. RPC mencatat keputusan dokumen dan status perusahaan atomik, sementara audit aksi pencatatan tetap dilakukan oleh Server Action. Dokumen belum memiliki unduhan privat khusus moderator pada tahap ini.
- **Status implementasi:** Migrasi moderation dan halaman `/admin/verifikasi` dibuat pada `2026-12-11`; penerapan SQL dan bootstrap admin menyusul.

## ADR-019: Draft dan Moderasi Lowongan Pemberi Kerja (Task 5.4)
- **Konteks:** Perusahaan memerlukan manajemen lowongan real sebelum modul pencarian dan lamaran dapat terhubung ke data produksi.
- **Keputusan:** Membuat lowongan pada tabel PostgreSQL dengan status `DRAFT` atau `PENDING_REVIEW`; memperbolehkan pemilik perusahaan terverifikasi membuat/mengubah lowongan miliknya; melarang publikasi langsung dan mengirim pengajuan ke antrean moderasi. Deskripsi disanitasi sisi server dan URL eksternal divalidasi.
- **Konsekuensi:** Migrasi harus diterapkan sebelum UI aktif. Perusahaan belum terverifikasi mendapat penolakan oleh RLS maupun UX. Tidak ada pencarian publik real atau jurnal keputusan moderator lowongan sampai fase administrasi dilanjutkan.
- **Status implementasi:** UI dan migrasi manajemen lowongan dibuat pada `2026-12-11`; penerapan dan pengujian RLS menyusul.

## ADR-020: Satu Akun dengan Dua Mode Pelamar dan Pemberi Kerja
- **Konteks:** Pengguna mungkin membutuhkan mencari kerja terlebih dahulu, lalu membuka UMKM/perusahaan menggunakan identitas Supabase yang sama.
- **Keputusan:** Tidak membuat role global atau akun terpisah saat registrasi. Profil pelamar tetap berada di `applicant_profiles`; profil perusahaan berada di `companies` dan ditautkan ke pemilik `auth.uid()`. UI menampilkan mode pelamar/perusahaan sebagai navigasi, bukan pindah identitas autentikasi.
- **Konsekuensi:** Satu akun dapat memiliki kedua profil; perusahaan hanya aktif setelah `companies.owner_user_id` terisi. Kepemilikan, status verifikasi, dan dashboard employer dipisahkan melalui RLS serta pemeriksaan server. User dapat berpindah mode tanpa login ulang.
- **Status implementasi:** Penautan mode pelamar/perusahaan ditambahkan pada `2026-12-11`.

## ADR-021: Review Lamaran Employer Berbasis Perusahaan dan Status Terbatas
- **Konteks:** Employer memerlukan antrean kandidat dan perubahan status tanpa melihat lamaran perusahaan lain atau mengakses CV tanpa hubungan lamaran.
- **Keputusan:** Menambahkan tautan optional `company_id` dan `employer_job_id` pada lamaran; membuat policy RLS review untuk pemilik perusahaan terverifikasi; menyediakan RPC pembaruan status terbatas; dan memverifikasi lamaran serta kepemilikan perusahaan sebelum mengalirkan CV Clean.
- **Konsekuensi:** Lamaran dummy tidak memiliki perusahaan real sehingga tidak masuk antrean employer produksi. Lamaran real hanya bisa dikirim dan ditautkan setelah lowongan nyata tersedia melalui migration/connector. Audit pemilik CV mencatat unduh oleh pelamar; akses employer mencatat `VIEW_CV`.
- **Status implementasi:** UI review, RPC status, and CV access guard dibuat pada `2026-12-11`; migrasi dan pengujian Supabase menyusul penerapan SQL.

## ADR-022: Moderasi Lowongan dengan RPC dan Transisi Status Terbatas
- **Konteks:** Lowongan perusahaan harus ditinjau sebelum publikasi; pemilik tidak boleh menulis status moderasi langsung atau mengubah isi setelah pengajuan tanpa tinjauan ulang.
- **Keputusan:** Menambahkan antrean admin, RPC `review_job_moderation`, catatan penolakan, serta RPC terotorisasi bagi employer untuk mengajukan/menutup lowongan. Hak UPDATE tabel dibatasi ke kolom konten draft/ditolak, dan status publikasi hanya dapat berubah melalui alur moderasi.
- **Konsekuensi:** Moderator harus terdaftar pada `app_admins`; migrasi `20261211060000_moderate_employer_jobs.sql` wajib diterapkan setelah tabel lowongan tersedia. Penolakan memerlukan alasan dan employer dapat memperbaiki konten lalu mengajukan ulang.
- **Status implementasi:** Antrean admin, aksi server, RPC, RLS/grant, dan UX pengajuan ulang dibuat pada `2026-12-11`; penerapan migrasi dan uji Supabase runtime menyusul.

## Log Perubahan Dependensi
- `2026-12-10`: Inisialisasi proyek dengan Next.js `16.5.1`, React `19.3.1`, Tailwind CSS `4.3.3`, TypeScript `^5`.
- `2026-12-10`: Tambah devDependency `@tailwindcss/turbopack@4.3.5` (loader Tailwind untuk Turbopack, sesuai dokumentasi Next.js 16), `eslint@^9`, `eslint-config-next@16.5.1`, `@types/*`. Tanpa dependensi runtime tambahan.
- `2026-12-10`: Tambah `@supabase/ssr` dan `@supabase/supabase-js` untuk Supabase Auth SSR dengan cookie dan PostgreSQL melalui publishable key serta RLS.
