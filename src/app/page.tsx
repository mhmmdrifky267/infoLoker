import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

const featuredJobs = [
  {
    title: "Analis Sistem Pemerintahan",
    company: "Dinas Komunikasi Kota Bandung",
    location: "Bandung, Jawa Barat",
    salary: "Rp 5,8 jt - Rp 7,2 jt",
    type: "Full-time",
    tier: "Instansi Pemerintah",
    accent: "GOV",
  },
  {
    title: "Supervisor Operasional Cabang",
    company: "PT Nusantara Sejahtera",
    location: "Surabaya, Jawa Timur",
    salary: "Rp 6,5 jt - Rp 8,5 jt",
    type: "Full-time",
    tier: "PT Terverifikasi",
    accent: "PT",
  },
  {
    title: "Teknisi Jaringan Fibernet",
    company: "UMKM Karya Jaringan",
    location: "Samarinda, Kalimantan Timur",
    salary: "Rp 4,2 jt - Rp 5,5 jt",
    type: "Kontrak",
    tier: "UMKM Terverifikasi",
    accent: "UMKM",
  },
];

const industries = [
  ["Teknologi", "1.284 lowongan"],
  ["Manufaktur", "986 lowongan"],
  ["Pemerintahan", "742 lowongan"],
  ["Kesehatan", "615 lowongan"],
  ["Retail & UMKM", "892 lowongan"],
  ["Konstruksi", "468 lowongan"],
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="shell hero__grid">
            <div className="hero__copy">
              <p className="eyebrow"><span />Lowongan lintas 514 kabupaten/kota</p>
              <h1>Temukan kerja.<br /><em>Kenali asalnya.</em></h1>
              <p className="hero__lead">
                Cari lowongan dari pemerintah, BUMN, perusahaan, dan UMKM
                dengan status verifikasi yang dapat diperiksa.
              </p>

              <form className="job-search" action="/loker" method="get" role="search">
                <label className="search-field">
                  <span className="search-field__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
                  </span>
                  <span className="sr-only">Posisi atau perusahaan</span>
                  <input name="q" placeholder="Posisi atau perusahaan" />
                </label>
                <label className="search-field search-field--location">
                  <span className="search-field__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                  </span>
                  <span className="sr-only">Lokasi</span>
                  <input name="lokasi" placeholder="Kota atau provinsi" />
                </label>
                <button className="button button--search" type="submit">
                  Cari Lowongan
                  <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5" /></svg>
                </button>
              </form>

              <div className="popular-searches" aria-label="Pencarian populer">
                <span>Pencarian populer:</span>
                <Link href="#lowongan">Admin</Link>
                <Link href="#lowongan">Teknisi</Link>
                <Link href="#lowongan">Fresh Graduate</Link>
              </div>
            </div>

            <aside className="trust-panel" aria-label="Ringkasan keamanan loker">
              <div className="trust-panel__top">
                <span className="trust-panel__label">Pelamar Terlindungi</span>
                <span className="trust-panel__status"><i /> Aktif</span>
              </div>
              <div className="trust-panel__main">
                <div className="shield" aria-hidden="true">
                  <svg viewBox="0 0 64 74">
                    <path d="M32 3 57 12v17c0 18-10 32-25 40C17 61 7 47 7 29V12L32 3Z" />
                    <path d="m21 36 7 7 15-17" />
                  </svg>
                </div>
                <div>
                  <strong>1.200+</strong>
                  <span>loker telah diperiksa</span>
                </div>
              </div>
              <div className="trust-panel__row">
                <span><b>98%</b> sumber resmi</span>
                <span><b>0</b> biaya lamaran</span>
              </div>
              <div className="trust-panel__warning">
                InfoLoker.id tidak pernah memungut biaya dalam proses rekrutmen.
              </div>
            </aside>
          </div>
        </section>

        <section className="trust-strip" aria-label="Jaminan platform">
          <div className="shell trust-strip__grid">
            <div><span className="trust-icon">✓</span><p><strong>Verifikasi Berlapis</strong><small>Status pemberi kerja jelas</small></p></div>
            <div><span className="trust-icon">G</span><p><strong>Sumber Resmi</strong><small>Disnaker, BUMN, dan mitra</small></p></div>
            <div><span className="trust-icon">锁</span><p><strong>Brankas CV Aman</strong><small>Data PII diproteksi</small></p></div>
            <div><span className="trust-icon">!</span><p><strong>Bebas Biaya</strong><small>Tidak ada pungutan lamaran</small></p></div>
          </div>
        </section>

        <section className="jobs-section" id="lowongan">
          <div className="shell">
            <div className="section-heading">
              <div>
                <p className="eyebrow eyebrow--plain">Dipilih untuk Anda</p>
                <h2>Lowongan terbaru</h2>
              </div>
              <Link className="section-link" href="/loker">Lihat semua lowongan <span>→</span></Link>
            </div>

            <div className="job-grid">
              {featuredJobs.map((job) => (
                <article className="job-card" key={job.title}>
                  <div className="job-card__head">
                    <span className={`company-mark company-mark--${job.accent.toLowerCase()}`}>
                      {job.company.split(" ").slice(0, 2).map((word) => word[0]).join("")}
                    </span>
                    <span className="verified-badge">
                      <b aria-hidden="true">✓</b> {job.tier}
                    </span>
                  </div>
                  <h3>{job.title}</h3>
                  <p className="job-card__company">{job.company}</p>
                  <p className="job-card__location">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                    {job.location}
                  </p>
                  <div className="job-card__meta">
                    <span>{job.type}</span>
                    <strong>{job.salary}</strong>
                  </div>
                  <Link className="job-card__link" href="/loker" aria-label={`Lihat lowongan serupa untuk ${job.title}`}>Lihat detail <span>→</span></Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="industries-section" id="bidang">
          <div className="shell industries-grid">
            <div className="industries-intro">
              <p className="eyebrow eyebrow--plain">Jelajahi kesempatan</p>
              <h2>Bidang kerja<br />di seluruh Indonesia</h2>
              <p>Dari industri nasional hingga usaha lokal, temukan peran yang sesuai dengan kualifikasi Anda.</p>
              <Link className="button button--outline" href="#semua-bidang">Lihat semua bidang <span>→</span></Link>
            </div>
            <div className="industry-list">
              {industries.map(([name, count], index) => (
                <Link className="industry-item" href="#bidang" key={name}>
                  <span className="industry-item__number">{String(index + 1).padStart(2, "0")}</span>
                  <strong>{name}</strong>
                  <small>{count}</small>
                  <span className="industry-item__arrow">→</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="employer-section" id="perusahaan">
          <div className="shell employer-card">
            <div>
              <p className="eyebrow eyebrow--light"><span />Untuk pemberi kerja</p>
              <h2>Cari kandidat tepercaya.<br />Tumbuhkan usaha dengan tepat.</h2>
            </div>
            <div className="employer-card__action">
              <p>Pasang lowongan dengan proses verifikasi dokumen dan moderasi yang transparan.</p>
              <Link className="button button--paper" href="/perusahaan/daftar">Daftarkan Perusahaan <span>→</span></Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
