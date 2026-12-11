import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmployerDashboardNav } from "@/components/layout/employer-dashboard-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from "@/types/applicant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateApplicationStatus } from "./actions";

export const metadata: Metadata = { title: "Lamaran masuk" };

type SearchParams = Promise<{ error?: string; updated?: string }>;

const errors: Record<string, string> = {
  "invalid-status": "Status lamaran tidak valid.",
  "not-found": "Lamaran tidak ditemukan.",
  "access-denied": "Anda tidak memiliki akses ke lamaran perusahaan ini.",
  "update-failed": "Status lamaran gagal diperbarui.",
};

export default async function EmployerApplicationsPage({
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

  if (companyError) {
    throw new Error("Profil perusahaan gagal dimuat.");
  }
  if (!company) {
    redirect("/perusahaan/daftar");
  }

  const verified = company.verification_tier.startsWith("VERIFIED_");
  const { data: applications, error: applicationsError } = await supabase
    .from("applications")
    .select("id, job_title, company_name, full_name, email, city_name, status, applied_at, company_id, cv_document_id")
    .eq("company_id", company.id)
    .order("applied_at", { ascending: false });

  const migrationMissing =
    applicationsError?.code === "42P01" ||
    applicationsError?.code === "PGRST205";
  if (applicationsError && !migrationMissing) {
    throw new Error("Lamaran perusahaan gagal dimuat.");
  }

  const applicationRows = applications ?? [];

  return (
    <>
      <SiteHeader variant="employer" />
      <main className="employer-applications-page">
        <div className="shell company-shell">
          <EmployerDashboardNav active="overview" />
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/dashboard/perusahaan">Dashboard perusahaan</Link>
            <span>/</span>
            <span>Lamaran masuk</span>
          </nav>
          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Review kandidat</p>
              <h1>Lamaran masuk {company.name}</h1>
              <p>Kelola status kandidat dan akses dokumen hanya untuk lamaran milik perusahaan Anda.</p>
            </div>
            <span className={`company-tier company-tier--${company.verification_tier.toLowerCase()}`}>
              {company.verification_tier}
            </span>
          </header>

          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errors[query.error] ?? "Permintaan lamaran gagal."}
            </p>
          )}
          {query.updated === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Status lamaran berhasil diperbarui.
            </p>
          )}

          {!verified ? (
            <section className="applications-empty">
              <span aria-hidden="true">!</span>
              <h2>Perusahaan belum terverifikasi</h2>
              <p>Lamaran hanya dapat ditinjau setelah status perusahaan menjadi VERIFIED_UMKM, VERIFIED_PT, atau VERIFIED_GOV.</p>
              <Link className="button button--accent" href="/dashboard/perusahaan/verifikasi">Kelola verifikasi</Link>
            </section>
          ) : migrationMissing ? (
            <section className="applications-empty">
              <span aria-hidden="true">SQL</span>
              <h2>Review lamaran belum aktif</h2>
              <p>Terapkan migrasi review lamaran dan pastikan kolom company_id/job ditautkan saat lamaran dibuat.</p>
            </section>
          ) : applicationRows.length === 0 ? (
            <section className="applications-empty">
              <span aria-hidden="true">00</span>
              <h2>Belum ada lamaran masuk</h2>
              <p>Lamaran milik lowongan perusahaan Anda akan tampil di sini.</p>
              <Link className="button button--accent" href="/dashboard/perusahaan/lowongan">Kelola lowongan</Link>
            </section>
          ) : (
            <section className="employer-applications-list" aria-label="Lamaran masuk">
              {applicationRows.map((application) => {
                const status = application.status as ApplicationStatus;
                return (
                  <article className="employer-application-row" key={application.id}>
                    <div className="employer-application-row__main">
                      <span className="employer-application-row__job">{application.job_title}</span>
                      <h2>{application.full_name}</h2>
                      <p>{application.city_name} · {application.email}</p>
                      <span className={`application-status application-status--${status.toLowerCase()}`}>
                        {APPLICATION_STATUS_LABELS[status] ?? application.status}
                      </span>
                    </div>
                    <div className="employer-application-row__actions">
                      <a
                        className="employer-cv-link"
                        href={`/api/files/cv/${application.cv_document_id}?applicationId=${application.id}`}
                      >
                        Buka CV
                      </a>
                      <form action={updateApplicationStatus}>
                        <input name="applicationId" type="hidden" value={application.id} />
                        <select aria-label={`Status ${application.full_name}`} name="status" defaultValue={status}>
                          <option value="VIEWED">Dilihat</option>
                          <option value="SHORTLISTED">Dipilih</option>
                          <option value="INTERVIEW">Wawancara</option>
                          <option value="OFFERED">Penawaran</option>
                          <option value="REJECTED">Ditolak</option>
                        </select>
                        <button type="submit">Perbarui</button>
                      </form>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
