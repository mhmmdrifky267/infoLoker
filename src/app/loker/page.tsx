import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import {
  dummyJobs,
  employmentLabels,
  workModeLabels,
} from "@/lib/data/dummy-jobs";
import { LiveJobFilters, type JobFilterValues } from "@/components/jobs/live-job-filters";
import {
  getRegencyName,
  indonesiaProvinces,
  indonesiaRegencies,
} from "@/lib/data/indonesia-regions";
import { normalizeSearchText } from "@/lib/data/search-suggestions";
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
  const regencyCode = getFirst(params.kabupaten);
  const regencyText = regencyCode
    ? getRegencyName(regencyCode) ?? ""
    : getFirst(params.kabupaten_q).trim();
  const districtCode = getFirst(params.kecamatan);
  const districtText = getFirst(params.kecamatan_q).trim();
  const industry = getFirst(params.industri);
  const employment = getFirst(params.tipe) as EmploymentType | "";
  const workMode = getFirst(params.mode) as WorkMode | "";
  const requestedMinimumSalary = Number(getFirst(params.gaji_min) || 0);
  const minimumSalary = Number.isFinite(requestedMinimumSalary) ? requestedMinimumSalary : 0;
  const normalizedLocation = normalizeSearchText(location);
  const locationProvince = indonesiaProvinces.find(
    (item) => normalizeSearchText(item.name) === normalizedLocation,
  );
  const locationRegency = indonesiaRegencies.find(
    (item) => normalizeSearchText(item.name) === normalizedLocation,
  );
  const initialValues: JobFilterValues = {
    query,
    location,
    provinceCode: province,
    regencyCode,
    regencyText,
    districtCode,
    districtText,
    industry,
    employment,
    workMode,
    minimumSalary: minimumSalary > 0 ? String(minimumSalary) : "",
  };

  const filteredJobs = dummyJobs.filter((job) => {
    const searchable = normalizeSearchText(
      `${job.title} ${job.companyName} ${job.industryLabel} ${job.locationLabel}`,
    );
    const normalizedQuery = normalizeSearchText(query);
    const normalizedRegencyText = normalizeSearchText(regencyText);
    const normalizedDistrictText = normalizeSearchText(districtText);
    const matchesQuery = !normalizedQuery || searchable.includes(normalizedQuery);
    const matchesLocation = !normalizedLocation ||
      (locationProvince
        ? job.provinceCode === locationProvince.id
        : locationRegency
          ? job.cityCode === locationRegency.id
          : normalizeSearchText(job.locationLabel).includes(normalizedLocation));
    const matchesProvince = !province || job.provinceCode === province;
    const matchesRegency = !regencyCode || job.cityCode === regencyCode;
    const jobRegencyName = getRegencyName(job.cityCode) ?? "";
    const matchesRegencyText = !normalizedRegencyText ||
      normalizeSearchText(`${jobRegencyName} ${job.locationLabel}`).includes(normalizedRegencyText);
    const matchesDistrict = !districtCode || job.districtCode === districtCode;
    const matchesDistrictText = !normalizedDistrictText ||
      normalizeSearchText(`${job.districtName ?? ""} ${job.locationLabel}`).includes(normalizedDistrictText);
    const matchesIndustry = !industry || job.industryLabel === industry;
    const matchesEmployment = !employment || job.employmentType === employment;
    const matchesWorkMode = !workMode || job.workMode === workMode;
    const matchesSalary = minimumSalary <= 0 || (job.salaryMin ?? 0) >= minimumSalary;

    return matchesQuery && matchesLocation && matchesProvince && matchesRegency &&
      matchesRegencyText && matchesDistrict && matchesDistrictText && matchesIndustry &&
      matchesEmployment && matchesWorkMode && matchesSalary;
  });

  const hasFilters = Boolean(
    query || location || province || regencyCode || regencyText || districtCode ||
    districtText || industry || employment || workMode || minimumSalary,
  );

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
            <LiveJobFilters initialValues={initialValues} />
          </aside>

          <section className="jobs-results" aria-live="polite">
            <div className="results-heading">
              <p><strong>{filteredJobs.length}</strong> lowongan ditemukan</p>
              <span>{indonesiaRegencies.length} kabupaten/kota tercakup</span>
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
                  <article className={`result-card${job.status === "CLOSED" ? " result-card--closed" : ""}`} key={job.id}>
                    <div className="result-card__company">
                      {job.companyInitials}
                    </div>
                    <div className="result-card__body">
                      <div className="result-card__top">
                        <span className="verified-badge"><b>✓</b>{job.verificationLabel}</span>
                        {job.status === "CLOSED" ? (
                          <span className="result-card__closed">Rekrutmen berakhir</span>
                        ) : (
                          <time>{job.postedLabel}</time>
                        )}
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
