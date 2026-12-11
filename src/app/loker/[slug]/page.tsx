import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import {
  dummyJobs,
  employmentLabels,
  workModeLabels,
} from "@/lib/data/dummy-jobs";
import { compareMonthlySalaryToMinimumWage } from "@/lib/data/minimum-wages";

type PageProps = {
  params: Promise<{ slug: string }>;
};

function formatSalary(job: (typeof dummyJobs)[number]) {
  if (!job.salaryMin || !job.salaryMax) {
    return "Gaji dapat dinegosiasikan";
  }

  if (job.salaryMin < 1000000) {
    return `Rp ${job.salaryMin.toLocaleString("id-ID")} - Rp ${job.salaryMax.toLocaleString("id-ID")} / hari`;
  }

  const format = (amount: number) =>
    `Rp ${(amount / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} juta`;

  return `${format(job.salaryMin)} - ${format(job.salaryMax)} / bulan`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = dummyJobs.find((item) => item.slug === slug);

  if (!job) {
    return { title: "Lowongan tidak ditemukan" };
  }

  return {
    title: `${job.title} di ${job.companyName}`,
    description: `${job.title} di ${job.locationLabel}. Informasi gaji, tipe kerja, sumber, dan status verifikasi pemberi kerja.`,
  };
}

export function generateStaticParams() {
  return dummyJobs.map((job) => ({ slug: job.slug }));
}

export default async function JobDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const job = dummyJobs.find((item) => item.slug === slug);

  if (!job) {
    notFound();
  }

  const isOfficialSource = job.sourceType === "EXTERNAL_API";
  const isClosed = job.status === "CLOSED";
  const salaryComparison = compareMonthlySalaryToMinimumWage({
    employmentType: job.employmentType,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    cityCode: job.cityCode,
    provinceCode: job.provinceCode,
  });

  return (
    <>
      <SiteHeader />
      <main className="job-detail-page">
        <div className="shell job-detail-breadcrumb">
          <Link href="/loker">Cari Lowongan</Link>
          <span>/</span>
          <span>{job.title}</span>
        </div>

        <section className="job-detail-hero">
          <div className="shell job-detail-hero__grid">
            <div className="job-detail-hero__main">
              <div className="detail-company-mark">{job.companyInitials}</div>
              <div>
                <p className="detail-industry">{job.industryLabel}</p>
                <h1>{job.title}</h1>
                <p className="detail-company-name">{job.companyName}</p>
                <p className="detail-location">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                  {job.locationLabel}
                </p>
              </div>
            </div>
            <div className="job-detail-hero__action">
              {isClosed ? (
                <button className="button button--disabled" type="button" disabled>Rekrutmen Berakhir</button>
              ) : (
                <Link className="button button--accent" href={`/loker/${job.slug}/lamar`}>Lamar Sekarang</Link>
              )}
              <button className="save-job-button" type="button" aria-label="Simpan lowongan">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
                Simpan
              </button>
            </div>
          </div>
        </section>

        <div className="shell job-detail-layout">
          <article className="job-detail-content">
            {isClosed && (
              <section className="detail-section detail-recruitment-ended" role="status">
                <strong>Rekrutmen telah berakhir</strong>
                <p>
                  Lowongan ini tidak lagi menerima lamaran
                  {job.expiresAt
                    ? ` sejak ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(job.expiresAt))}.`
                    : "."}
                </p>
              </section>
            )}
            <section className="detail-section detail-summary">
              <dl>
                <div>
                  <dt>Tipe kerja</dt>
                  <dd>{employmentLabels[job.employmentType]}</dd>
                </div>
                <div>
                  <dt>Mode kerja</dt>
                  <dd>{workModeLabels[job.workMode]}</dd>
                </div>
                <div>
                  <dt>Gaji</dt>
                  <dd className="detail-salary">{formatSalary(job)}</dd>
                </div>
                <div>
                  <dt>Diperbarui</dt>
                  <dd>{job.postedLabel}</dd>
                </div>
              </dl>
            </section>

            <section className="detail-section detail-wage-benchmark" aria-labelledby="wage-benchmark-title">
              <h2 id="wage-benchmark-title">Pembanding upah minimum daerah</h2>
              {salaryComparison.status === "NOT_COMPARABLE" ? (
                <p>
                  Pembanding tidak ditampilkan untuk tipe kerja ini karena periode gajinya
                  tidak dapat disamakan secara andal dengan upah bulanan.
                </p>
              ) : salaryComparison.status === "NO_SALARY" ? (
                <p>Informasi gaji bulanan tidak tersedia untuk dibandingkan.</p>
              ) : salaryComparison.status === "NO_REFERENCE" ? (
                <p>Referensi UMK/UMP 2026 terverifikasi belum tersedia untuk wilayah ini.</p>
              ) : (
                <>
                  <p className={`wage-benchmark__result wage-benchmark__result--${salaryComparison.status.toLowerCase()}`}>
                    {salaryComparison.status === "BELOW"
                      ? "Rentang gaji yang dicantumkan berada di bawah"
                      : salaryComparison.status === "AT_OR_ABOVE"
                        ? "Rentang gaji yang dicantumkan setidaknya setara dengan"
                        : "Rentang gaji yang dicantumkan mencakup nilai di bawah dan di atas"}{" "}
                    referensi {salaryComparison.reference.type} {salaryComparison.reference.year} sebesar{" "}
                    <strong>
                      Rp {salaryComparison.reference.monthlyAmount.toLocaleString("id-ID")} / bulan
                    </strong>
                    .
                  </p>
                  <p className="wage-benchmark__source">
                    Dasar: {salaryComparison.reference.decree}.{" "}
                    <a href={salaryComparison.reference.sourceUrl} rel="noopener noreferrer" target="_blank">
                      Lihat sumber resmi
                    </a>
                  </p>
                  <p className="wage-benchmark__disclaimer">
                    Ini hanya pembanding berdasarkan gaji yang dicantumkan, bukan penilaian
                    kepatuhan hukum atau jaminan besaran upah yang diterima.
                  </p>
                </>
              )}
            </section>

            <section className="detail-section">
              <h2>Tentang lowongan</h2>
              <p>{job.descriptionSanitized}</p>
              <p>
                Peran ini membutuhkan tanggung jawab yang jelas, koordinasi dengan tim internal,
                serta kepatuhan terhadap standar operasional yang ditetapkan pemberi kerja.
              </p>
            </section>

            <section className="detail-section">
              <h2>Kualifikasi</h2>
              <ul className="detail-list">
                <li>Pendidikan dan pengalaman sesuai kebutuhan peran.</li>
                <li>Mampu berkomunikasi dan bekerja secara terstruktur.</li>
                <li>Bersedia mengikuti proses seleksi dan verifikasi pemberi kerja.</li>
                <li>Melampirkan dokumen yang relevan tanpa mengirim foto KTP atau KK pada tahap awal.</li>
              </ul>
            </section>

            <section className="detail-section">
              <h2>Tunjangan dan fasilitas</h2>
              <div className="benefit-list">
                <span>BPJS Kesehatan</span>
                <span>BPJS Ketenagakerjaan</span>
                <span>Tunjangan transportasi</span>
                <span>THR sesuai kebijakan</span>
              </div>
            </section>
          </article>

          <aside className="job-detail-sidebar">
            <section className="detail-verification">
              <div className="detail-verification__head">
                <span>Verifikasi pemberi kerja</span>
                <b>Aktif</b>
              </div>
              <div className="detail-verification__body">
                <span className="verification-seal" aria-hidden="true">✓</span>
                <div>
                  <strong>{job.verificationLabel}</strong>
                  <p>Identitas perusahaan telah diberi status verifikasi pada platform.</p>
                </div>
              </div>
            </section>

            <section className="detail-source">
              <p>Asal informasi</p>
              <strong>{job.sourceName}</strong>
              <span>{isOfficialSource ? "Sumber agregasi resmi" : "Diposting langsung oleh perusahaan"}</span>
              {job.externalUrl ? (
                <a href={job.externalUrl} rel="noopener noreferrer" target="_blank">
                  Buka sumber resmi <span>↗</span>
                </a>
              ) : (
                <span className="detail-source__note">Sumber dan tautan resmi akan ditampilkan saat tersedia.</span>
              )}
            </section>

            <section className="detail-safety">
              <span aria-hidden="true">!</span>
              <p>
                <strong>InfoLoker.id tidak memungut biaya</strong>
                dalam proses rekrutmen. Laporkan jika ada permintaan pembayaran.
              </p>
              <button type="button">Laporkan lowongan mencurigakan</button>
            </section>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
