import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { EmployerDashboardNav } from "@/components/layout/employer-dashboard-nav";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { closeJob, publishJob, saveJob } from "./actions";

export const metadata: Metadata = { title: "Manajemen lowongan" };

type SearchParams = Promise<{
  error?: string;
  saved?: string;
  "submitted-review"?: string;
  closed?: string;
}>;

const errors: Record<string, string> = {
  "not-verified": "Perusahaan belum terverifikasi. Unggah dokumen dan tunggu persetujuan moderator.",
  "invalid-input": "Periksa judul, lokasi, tipe kerja, gaji, dan deskripsi lowongan.",
  "duplicate-job": "Judul/slug lowongan sama sudah digunakan untuk perusahaan ini.",
  "migration-required": "Migrasi lowongan belum diterapkan di Supabase.",
  "save-failed": "Lowongan belum berhasil disimpan.",
  "invalid-job": "Lowongan tidak valid.",
  "publish-failed": "Pengajuan publikasi gagal.",
  "close-failed": "Lowongan belum berhasil ditutup.",
};

const labels: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Menunggu moderasi",
  PUBLISHED: "Dipublikasikan",
  CLOSED: "Ditutup",
  FLAGGED: "Ditandai",
};

export default async function EmployerJobsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id, name, verification_tier")
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();

  if (companyError?.code === "42P01" || companyError?.code === "PGRST205") {
    return (
      <>
        <SiteHeader variant="employer" />
        <main className="employer-jobs-page">
          <div className="shell company-shell">
            <p className="auth-message auth-message--error" role="alert">
              Registrasi perusahaan belum diterapkan.
            </p>
          </div>
        </main>
      </>
    );
  }
  if (companyError) {
    throw new Error("Profil perusahaan gagal dimuat.");
  }
  if (!company) {
    redirect("/perusahaan/daftar");
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select("id, title, slug, city_name, province_name, status, work_mode, employment_type, salary_min, salary_max, created_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false });

  const migrationMissing =
    jobsError?.code === "42P01" ||
    jobsError?.code === "PGRST205";
  if (jobsError && !migrationMissing) {
    throw new Error("Lowongan perusahaan gagal dimuat.");
  }

  const jobRows = jobs ?? [];
  const isVerified = company.verification_tier.startsWith("VERIFIED_");

  return (
    <>
      <SiteHeader variant="employer" />
      <main className="employer-jobs-page">
        <div className="shell company-shell">
          <EmployerDashboardNav active="jobs" />
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/dashboard/perusahaan">Dashboard perusahaan</Link>
            <span>/</span>
            <span>Lowongan</span>
          </nav>

          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Manajemen perekrutan</p>
              <h1>Lowongan {company.name}</h1>
              <p>Buat draft, ajukan moderasi, dan tutup lowongan yang sudah tidak aktif.</p>
            </div>
            <span className={`company-tier company-tier--${company.verification_tier.toLowerCase()}`}>
              {company.verification_tier}
            </span>
          </header>

          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errors[query.error] ?? "Permintaan lowongan gagal."}
            </p>
          )}
          {query.saved === "1" && (
            <p className="auth-message auth-message--success" role="status">Draft lowongan berhasil disimpan.</p>
          )}
          {query["submitted-review"] === "1" && (
            <p className="auth-message auth-message--success" role="status">Lowongan diajukan untuk moderasi.</p>
          )}
          {query.closed === "1" && (
            <p className="auth-message auth-message--success" role="status">Lowongan berhasil ditutup.</p>
          )}

          <div className="employer-jobs-layout">
            <section className="employer-job-list">
              <header>
                <h2>Daftar lowongan</h2>
                <span>{jobRows.length} lowongan</span>
              </header>
              {migrationMissing ? (
                <div className="verification-empty">
                  <span aria-hidden="true">SQL</span>
                  <h3>Migration belum diterapkan</h3>
                  <p>Jalankan migrasi lowongan di Supabase sebelum membuat draft.</p>
                </div>
              ) : jobRows.length === 0 ? (
                <div className="verification-empty">
                  <span aria-hidden="true">00</span>
                  <h3>Belum ada lowongan</h3>
                  <p>Gunakan formulir untuk menyusun lowongan draft.</p>
                </div>
              ) : (
                jobRows.map((job) => (
                  <article className="employer-job-row" key={job.id}>
                    <div>
                      <span className={`employer-job-status employer-job-status--${job.status.toLowerCase()}`}>
                        {labels[job.status] ?? job.status}
                      </span>
                      <h3>{job.title}</h3>
                      <p>{job.city_name}, {job.province_name} · {job.work_mode} · {job.employment_type}</p>
                      {job.salary_min !== null && job.salary_max !== null && (
                        <small>
                          Rp {job.salary_min.toLocaleString("id-ID")} – Rp {job.salary_max.toLocaleString("id-ID")}
                        </small>
                      )}
                    </div>
                    <div className="employer-job-actions">
                      {job.status === "DRAFT" && isVerified && (
                        <form action={publishJob}>
                          <input name="jobId" type="hidden" value={job.id} />
                          <button type="submit">Ajukan Publikasi</button>
                        </form>
                      )}
                      {(job.status === "PUBLISHED" || job.status === "PENDING_REVIEW") && (
                        <form action={closeJob}>
                          <input name="jobId" type="hidden" value={job.id} />
                          <button type="submit">Tutup</button>
                        </form>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>

            <aside className="employer-job-form">
              <h2>Buat lowongan baru</h2>
              {!isVerified ? (
                <div className="apply-no-cv">
                  <p>Publikasi dan draft lowongan dibatasi sampai perusahaan terverifikasi.</p>
                  <Link href="/dashboard/perusahaan/verifikasi">Kelola verifikasi →</Link>
                </div>
              ) : migrationMissing ? (
                <p className="employer-job-note">Migrasi lowongan harus diterapkan dulu.</p>
              ) : (
                <form action={saveJob}>
                  <label>
                    <span>Judul posisi</span>
                    <input maxLength={160} name="title" minLength={5} required />
                  </label>
                  <label>
                    <span>Bidang industri</span>
                    <input maxLength={100} name="industryCode" required />
                  </label>
                  <div>
                    <label>
                      <span>Kota/Kabupaten</span>
                      <input maxLength={100} name="cityName" defaultValue={company.name ? "" : ""} required />
                    </label>
                    <label>
                      <span>Provinsi</span>
                      <input maxLength={100} name="provinceName" required />
                    </label>
                  </div>
                  <div>
                    <label>
                      <span>Mode kerja</span>
                      <select name="workMode" required>
                        <option value="ONSITE">Onsite</option>
                        <option value="HYBRID">Hybrid</option>
                        <option value="REMOTE">Remote</option>
                      </select>
                    </label>
                    <label>
                      <span>Tipe kerja</span>
                      <select name="employmentType" required>
                        <option value="FULL_TIME">Penuh waktu</option>
                        <option value="PART_TIME">Paruh waktu</option>
                        <option value="CONTRACT">Kontrak</option>
                        <option value="INTERNSHIP">Magang</option>
                        <option value="DAILY_FREELANCE">Harian/freelance</option>
                      </select>
                    </label>
                  </div>
                  <div>
                    <label>
                      <span>Gaji minimum</span>
                      <input inputMode="numeric" name="salaryMin" placeholder="Kosongkan bila dirahasiakan" />
                    </label>
                    <label>
                      <span>Gaji maksimum</span>
                      <input inputMode="numeric" name="salaryMax" placeholder="Kosongkan bila dirahasiakan" />
                    </label>
                  </div>
                  <label>
                    <span>Tampilan gaji</span>
                    <select name="salaryVisibility" required>
                      <option value="RANGE">Rentang</option>
                      <option value="EXACT">Angka tepat</option>
                      <option value="ESTIMATED_UMK">Estimasi UMK/UMP</option>
                    </select>
                  </label>
                  <label>
                    <span>Deskripsi</span>
                    <textarea maxLength={10000} minLength={20} name="description" rows={8} required />
                  </label>
                  <label>
                    <span>URL sumber <small>(opsional)</small></span>
                    <input maxLength={2048} name="externalUrl" placeholder="https://" type="url" />
                  </label>
                  <button className="button button--accent" type="submit">Simpan sebagai Draft</button>
                </form>
              )}
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}
