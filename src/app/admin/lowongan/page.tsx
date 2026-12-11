import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { reviewJobModeration } from "./actions";

export const metadata: Metadata = { title: "Moderasi lowongan" };

type SearchParams = Promise<{ error?: string; reviewed?: string }>;

const errors: Record<string, string> = {
  "invalid-job": "Lowongan tidak valid.",
  "invalid-decision": "Keputusan moderasi tidak dikenal.",
  "missing-note": "Tambahkan catatan agar perusahaan mengetahui alasan penolakan.",
  "job-not-found": "Lowongan sudah ditinjau atau tidak ditemukan.",
  "review-failed": "Keputusan moderasi gagal diproses.",
  "audit-failed": "Keputusan tersimpan, tetapi pencatatan audit gagal.",
};

function formatSalary(minimum: number | null, maximum: number | null) {
  if (minimum === null || maximum === null) return "Gaji tidak dicantumkan";
  return `Rp ${minimum.toLocaleString("id-ID")} – Rp ${maximum.toLocaleString("id-ID")}`;
}

export default async function JobModerationPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const adminUserId = claimsData?.claims?.sub;

  if (claimsError || typeof adminUserId !== "string") {
    redirect("/masuk");
  }

  const { data: admin, error: adminError } = await supabase
    .from("app_admins")
    .select("user_id")
    .eq("user_id", adminUserId)
    .maybeSingle();

  if (adminError) {
    throw new Error("Status administrator gagal dimuat.");
  }
  if (!admin) {
    redirect("/");
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select("id, company_id, title, industry_code, city_name, province_name, work_mode, employment_type, salary_min, salary_max, description_sanitized, source_name, created_at")
    .eq("status", "PENDING_REVIEW")
    .order("created_at", { ascending: true });

  if (jobsError?.code === "42P01" || jobsError?.code === "PGRST205") {
    return (
      <>
        <SiteHeader variant="applicant" />
        <main className="admin-verification-page">
          <div className="shell company-shell">
            <p className="auth-message auth-message--error" role="alert">
              Migrasi moderasi lowongan belum diterapkan.
            </p>
          </div>
        </main>
      </>
    );
  }
  if (jobsError) {
    throw new Error("Antrean moderasi lowongan gagal dimuat.");
  }

  const companyIds = [...new Set((jobs ?? []).map((job) => job.company_id))];
  const { data: companies, error: companiesError } = companyIds.length
    ? await supabase
        .from("companies")
        .select("id, name, entity_type, city_name, province_name, verification_tier")
        .in("id", companyIds)
    : { data: [], error: null };

  if (companiesError) {
    throw new Error("Informasi perusahaan untuk moderasi gagal dimuat.");
  }

  const companyMap = new Map(companies.map((company) => [company.id, company]));

  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="admin-verification-page">
        <div className="shell company-shell">
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/admin/verifikasi">Moderasi perusahaan</Link>
            <span>/</span>
            <span>Lowongan</span>
          </nav>
          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Administrator</p>
              <h1>Moderasi lowongan</h1>
              <p>Tinjau isi, lokasi, gaji, dan status perusahaan sebelum lowongan ditayangkan.</p>
            </div>
            <span className="company-tier">{jobs.length} menunggu</span>
          </header>

          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errors[query.error] ?? "Moderasi gagal diproses."}
            </p>
          )}
          {query.reviewed === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Keputusan moderasi berhasil diproses.
            </p>
          )}

          <section className="moderation-list">
            <header>
              <h2>Antrean lowongan</h2>
              <span>{jobs.length} menunggu</span>
            </header>
            {jobs.length === 0 ? (
              <div className="verification-empty">
                <span aria-hidden="true">OK</span>
                <h3>Antrean kosong</h3>
                <p>Tidak ada lowongan yang menunggu tinjauan.</p>
              </div>
            ) : (
              jobs.map((job) => {
                const company = companyMap.get(job.company_id);
                return (
                  <article className="moderation-document" key={job.id}>
                    <div className="moderation-document__meta">
                      <span>{job.industry_code} · {company?.verification_tier ?? "STATUS TIDAK DIKETAHUI"}</span>
                      <h3>{job.title}</h3>
                      <p>
                        {company?.name ?? "Perusahaan tidak dikenal"} · {company?.entity_type ?? "—"}
                      </p>
                      <p>{job.city_name}, {job.province_name} · {job.work_mode} · {job.employment_type}</p>
                      <strong>{formatSalary(job.salary_min, job.salary_max)}</strong>
                      <p className="moderation-job-description">{job.description_sanitized}</p>
                      <small>
                        Sumber: {job.source_name} · diajukan{" "}
                        {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(job.created_at))}
                      </small>
                    </div>
                    <form action={reviewJobModeration} className="moderation-review">
                      <input name="jobId" type="hidden" value={job.id} />
                      <label>
                        <span>Catatan moderator <small>(wajib saat menolak)</small></span>
                        <textarea maxLength={1000} name="note" placeholder="Catatan untuk perusahaan" rows={4} />
                      </label>
                      <div>
                        <button name="decision" value="APPROVED" className="button button--accent" type="submit">
                          Setujui & tayangkan
                        </button>
                        <button name="decision" value="REJECTED" className="button button--outline" type="submit">
                          Tolak
                        </button>
                      </div>
                    </form>
                  </article>
                );
              })
            )}
          </section>
        </div>
      </main>
    </>
  );
}
