import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import {
  dummyJobs,
  employmentLabels,
  jobIndustries,
  jobProvinces,
  workModeLabels,
} from "@/lib/data/dummy-jobs";
import type { EmploymentType, WorkMode } from "@/types/job";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function getFirst(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function formatSalary(job: (typeof dummyJobs)[number]) {
  const format = (amount: number) => `Rp ${(amount / 1000000).toLocaleString("id-ID", {
    maximumFractionDigits: 1,
  })} jt`;

  if (job.salaryMin && job.salaryMax) {
    if (job.salaryMin < 1000000) {
      return `Rp ${job.salaryMin.toLocaleString("id-ID")} - Rp ${job.salaryMax.toLocaleString("id-ID")}`;
    }
    return `${format(job.salaryMin)} - ${format(job.salaryMax)}`;
  }
  return "Gaji dapat dinegosiasikan";
}

export default async function JobsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = getFirst(params.q).trim();
  const location = getFirst(params.lokasi).trim();
  const province = getFirst(params.provinsi);
  const industry = getFirst(params.industri);
  const employment = getFirst(params.tipe) as EmploymentType | "";
  const workMode = getFirst(params.mode) as WorkMode | "";
  const minimumSalary = Number(getFirst(params.gaji_min) || 0);

  const filteredJobs = dummyJobs.filter((job) => {
    const searchable = `${job.title} ${job.companyName} ${job.locationLabel}`.toLowerCase();
    const matchesQuery = !query || searchable.includes(query.toLowerCase());
    const matchesLocation = !location || job.locationLabel.toLowerCase().includes(location.toLowerCase());
    const matchesProvince = !province || job.provinceCode === province;
    const matchesIndustry = !industry || job.industryLabel === industry;
    const matchesEmployment = !employment || job.employmentType === employment;
    const matchesWorkMode = !workMode || job.workMode === workMode;
    const matchesSalary = minimumSalary <= 0 || (job.salaryMin ?? 0) >= minimumSalary;

    return matchesQuery && matchesLocation && matchesProvince && matchesIndustry &&
      matchesEmployment && matchesWorkMode && matchesSalary;
  });

  const hasFilters = Boolean(query || location || province || industry || employment || workMode || minimumSalary);

  return (
    <>
      <SiteHeader />
      <main className="jobs-page">
        <header className="jobs-page__header">
          <div className="shell">
            <p className="eyebrow"><span />Eksplorasi nasional</p>
            <h1>Cari lowongan kerja</h1>
            <p>Temukan pekerjaan yang sesuai di seluruh wilayah Indonesia.</p>
          </div>
        </header>

        <div className="shell jobs-layout">
          <aside className="jobs-filter" aria-label="Filter pencarian">
            <div className="jobs-filter__title">
              <h2>Filter</h2>
              {hasFilters && <Link href="/loker">Reset</Link>}
            </div>
            <form action="/loker" method="get" className="filter-form">
              <label>
                <span>Posisi atau perusahaan</span>
                <input name="q" defaultValue={query} placeholder="Contoh: teknisi" />
              </label>
              <label>
                <span>Kota atau lokasi</span>
                <input name="lokasi" defaultValue={location} placeholder="Contoh: Bandung" />
              </label>
              <label>
                <span>Provinsi</span>
                <select name="provinsi" defaultValue={province}>
                  <option value="">Semua provinsi</option>
                  {jobProvinces.map(([code, name]) => (
                    <option value={code} key={code}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Bidang industri</span>
                <select name="industri" defaultValue={industry}>
                  <option value="">Semua bidang</option>
                  {jobIndustries.map((name) => (
                    <option value={name} key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Tipe kerja</span>
                <select name="tipe" defaultValue={employment}>
                  <option value="">Semua tipe</option>
                  {(Object.keys(employmentLabels) as EmploymentType[]).map((code) => (
                    <option value={code} key={code}>{employmentLabels[code]}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Mode kerja</span>
                <select name="mode" defaultValue={workMode}>
                  <option value="">Semua mode</option>
                  {(Object.keys(workModeLabels) as WorkMode[]).map((code) => (
                    <option value={code} key={code}>{workModeLabels[code]}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Gaji minimum per bulan</span>
                <select name="gaji_min" defaultValue={minimumSalary ? String(minimumSalary) : ""}>
                  <option value="">Tanpa batas</option>
                  <option value="3000000">Rp 3 juta</option>
                  <option value="5000000">Rp 5 juta</option>
                  <option value="7000000">Rp 7 juta</option>
                  <option value="9000000">Rp 9 juta</option>
                </select>
              </label>
              <button className="button button--accent filter-submit" type="submit">Terapkan Filter</button>
            </form>
          </aside>

          <section className="jobs-results" aria-live="polite">
            <div className="results-heading">
              <p><strong>{filteredJobs.length}</strong> lowongan ditemukan</p>
              <span>Urutan: Paling relevan</span>
            </div>

            {filteredJobs.length === 0 ? (
              <div className="empty-state">
                <span aria-hidden="true">0</span>
                <h2>Tidak ada lowongan yang cocok</h2>
                <p>Coba ubah kata kunci atau kurangi filter pencarian.</p>
                <Link className="button button--outline" href="/loker">Hapus semua filter</Link>
              </div>
            ) : (
              <div className="result-list">
                {filteredJobs.map((job) => (
                  <article className="result-card" key={job.id}>
                    <div className="result-card__company">
                      {job.companyInitials}
                    </div>
                    <div className="result-card__body">
                      <div className="result-card__top">
                        <span className="verified-badge"><b>✓</b>{job.verificationLabel}</span>
                        <time>{job.postedLabel}</time>
                      </div>
                      <h2>{job.title}</h2>
                      <p className="result-card__company-name">{job.companyName}</p>
                      <p className="result-card__location">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                        {job.locationLabel}
                      </p>
                      <div className="result-card__tags">
                        <span>{employmentLabels[job.employmentType]}</span>
                        <span>{workModeLabels[job.workMode]}</span>
                        <span>{job.industryLabel}</span>
                      </div>
                    </div>
                    <div className="result-card__aside">
                      <small>Estimasi gaji</small>
                      <strong>{formatSalary(job)}</strong>
                      <Link href={`/loker/${job.slug}`} aria-label={`Lihat detail ${job.title}`}>
                        Lihat detail <span>→</span>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
