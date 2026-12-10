# PRD.md — Spesifikasi Produk InfoLoker.id

## 1. Visi & Masalah yang Diselesaikan
Pencari kerja di Indonesia sering menghadapi tiga masalah utama:
1. **Informasi Terpecah:** Lowongan pemerintah, perusahaan besar (PT), dan UMKM tersebar di berbagai portal berbeda dan sering kali bias hanya ke kota-kota besar di Pulau Jawa.
2. **Risiko Penipuan Loker:** Banyak lowongan palsu berkedok rekrutmen BUMN/PT yang meminta biaya transportasi/akomodasi atau mencuri data KTP/CV pelamar.
3. **Kurangnya Transparansi:** Banyak lowongan tidak mencantumkan kisaran gaji, kualifikasi jelas, maupun status kejelasan badan usaha.

**InfoLoker.id** hadir sebagai portal terpadu lintas seluruh 514 kabupaten/kota di Indonesia dengan sistem kurasi, agregasi API resmi, verifikasi berlapis bagi pemberi kerja, dan brankas CV terenkripsi bagi pelamar.

## 2. Target Pengguna
1. **Pencari Kerja (Pelamar):** Lulusan SMA/SMK, Diploma, Sarjana, hingga tenaga profesional maupun pekerja informal/UMKM di seluruh daerah Indonesia.
2. **Pemberi Kerja (Employer):**
   - Instansi Pemerintah / BUMN / BUMD (via sinkronisasi API resmi atau akun terverifikasi).
   - Perusahaan Swasta (PT / CV / Firma).
   - Pelaku UMKM (warung, bengkel, toko retail, agensi lokal, klinik, dll.) dengan jalur verifikasi yang disesuaikan namun tetap ketat.
3. **Tim Kurator / Admin:** Memverifikasi dokumen legalitas perusahaan dan menindak laporan penipuan.

## 3. Fitur Utama (MVP & Pengembangan Bertahap)

### A. Eksplorasi & Pencarian Loker Nasional
- **Filter Wilayah Hierarkis:** Provinsi -> Kabupaten/Kota -> Kecamatan (opsional) + opsi **Remote / WFH / Hybrid**.
- **Filter Bidang Industri Lengkap:** Teknologi Informasi, Manufaktur & Pabrik, Retail & UMKM, Kesehatan & Farmasi, Pendidikan, Konstruksi & Properti, Keuangan & Perbankan, Logistik & Transportasi, Pertanian & Perikanan, Pariwisata & F&B, Pemerintahan & BUMN, Kreatif & Media, dll.
- **Filter Tipe Pemberi Kerja & Status Verifikasi:** Instansi Pemerintah, BUMN, PT/Swasta Terverifikasi, UMKM Terverifikasi.
- **Filter Kisaran Gaji & Tipe Kerja:** Full-time, Part-time, Kontrak, Magang, Harian/Freelance, serta filter minimum gaji & kepatuhan UMR/UMK daerah.

### B. Detail Lowongan Kerja Transparan
- **Header Terverifikasi:** Nama perusahaan, badge tingkat verifikasi, lokasi spesifik (kota & provinsi), dan sumber data (Direct Post atau Agregasi API Resmi).
- **Estimasi & Transparansi Gaji:**
  - Menampilkan rentang gaji (`Rp X – Rp Y / bulan`), indikator apakah gaji sudah dikonfirmasi perusahaan atau estimasi pasar/UMK daerah, serta tunjangan (BPJS, THR, makan, transportasi).
- **Kriteria Terstruktur:** Pendidikan minimal, pengalaman kerja, keahlian wajib vs nilai tambah, batas usia (dengan catatan non-diskriminatif bila relevan), dan tenggat waktu lamaran.
- **Indikator Keamanan Loker:** Peringatan otomatis *"InfoLoker.id tidak pernah memungut biaya apa pun dalam proses rekrutmen"* + tombol **Laporkan Lowongan Mencurigakan**.

### C. Sistem Pengunggahan CV & Form Lamaran Terpadu
- **CV Vault (Brankas CV Aman):** Pelamar dapat menyimpan hingga 3 versi CV (PDF/DOCX) yang dienkripsi saat penyimpanan (*encryption at rest*) dan dipindai keamanannya sebelum disimpan.
- **Form Pengisian Pelamar Terstruktur:**
  - Data inti (Nama lengkap, email terverifikasi, nomor WhatsApp aktif, domisili kota saat ini).
  - Ringkasan profil, pengalaman kerja relevan, pendidikan terakhir, dan tautan portofolio.
  - Pertanyaan skrining khusus dari pemberi kerja (*screening questions*).
  - **Prinsip Minimisasi Data:** Tidak meminta foto KTP, nomor KK, atau nama ibu kandung pada tahap melamar awal untuk mencegah pencurian identitas.
- **Pelacakan Status Lamaran (*Application Tracker*):** `Terkirim` -> `Dilihat HRD` -> `Tahap Seleksi / Wawancara` -> `Diterima` / `Belum Sesuai`.

### D. Verifikasi Pemberi Kerja (Anti-Penipuan)
- **Tier 1 — Instansi Pemerintah / BUMN:** Sinkronisasi langsung via API resmi / domain `.go.id` / `.co.id` terverifikasi.
- **Tier 2 — Perusahaan (PT/CV):** Wajib melampirkan NIB (Nomor Induk Berusaha), NPWP Badan, dan verifikasi email domain perusahaan atau surat tugas HRD.
- **Tier 3 — UMKM Terverifikasi:** Wajib melampirkan NIB/SKU (Surat Keterangan Usaha), foto lokasi usaha/tautan Google Maps bisnis aktif, dan verifikasi identitas pemilik via OTP & verifikasi manual kurator.
- **Escrow Reputasi & Pelaporan:** Lowongan baru dari akun yang belum terverifikasi penuh masuk antrean moderasi (*pending review*) sebelum tayang publik.

### E. Fitur Tambahan Bernilai Tinggi
- **Peringatan Loker Daerah (*Job Alert*):** Notifikasi email/in-app saat ada lowongan baru di kota pilihan pelamar.
- **Bandingkan Gaji & UMK Daerah:** Informasi referensi UMK kabupaten/kota terkait di halaman detail lowongan agar pelamar tahu kelayakan kompensasi.
- **Simpan Lowongan (*Bookmark*) & Riwayat Pencarian.**
- **Mode Hemat Kuota / Akses Cepat:** Halaman detail dan daftar loker tetap ringan dibuka di jaringan seluler daerah.

## 4. Batasan *Out of Scope* (Fase Awal)
- Fitur wawancara video (*live video call*) bawaan di dalam aplikasi (cukup integrasi tautan jadwal wawancara eksternal).
- Sistem *payroll* atau kontrak kerja digital pasca-rekrutmen.