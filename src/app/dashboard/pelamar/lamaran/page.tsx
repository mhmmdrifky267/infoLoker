import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicantDashboardNav } from "@/components/layout/applicant-dashboard-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from "@/types/applicant";

export const metadata: Metadata = { title: "Riwayat lamaran" };

type SearchParams = Promise<{ submitted?: string }>;

export default async function ApplicantApplicationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || typeof data?.claims?.sub !== "string") {
    redirect("/masuk");
  }

  const applicantId = data.claims.sub;
  const { data: applications, error: applicationsError } = await supabase
    .from("applications")
    .select("id, job_slug, job_title, company_name, status, applied_at")
    .eq("applicant_id", applicantId)
    .order("applied_at", { ascending: false });

  const migrationMissing =
    applicationsError?.code === "42P01" ||
    applicationsError?.code === "PGRST205";
  if (applicationsError && !migrationMissing) {
    console.error("Application history query failed.", {
      code: applicationsError.code,
    });
    throw new Error("Riwayat lamaran gagal dimuat.");
  }

  const applicationRows = applications ?? [];

  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="applicant-dashboard">
        <div className="shell applicant-dashboard__inner">
          <ApplicantDashboardNav active="applications" />
          <header className="applicant-dashboard__heading">
            <div>
              <p className="eyebrow eyebrow--plain">Perjalanan karier</p>
              <h1>Riwayat lamaran</h1>
              <p>Status lamaran yang dikirim akan tercatat di bagian ini.</p>
            </div>
          </header>
          {query.submitted === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Lamaran contoh berhasil dikirim dan tercatat pada riwayat Anda.
            </p>
          )}
          {migrationMissing ? (
            <section className="applications-empty">
              <span aria-hidden="true">!</span>
              <h2>Tabel lamaran belum tersedia</h2>
              <p>Migrasi `20261211000000_create_applications.sql` perlu diterapkan di Supabase sebelum riwayat aktif.</p>
              <Link className="button button--accent" href="/loker">Lihat lowongan</Link>
            </section>
          ) : applicationRows.length === 0 ? (
            <section className="applications-empty">
              <span aria-hidden="true">00</span>
              <h2>Belum ada riwayat lamaran</h2>
              <p>Belum ada lamaran yang terkirim. Jelajahi lowongan dan kirim lamaran demo untuk menguji alurnya.</p>
              <Link className="button button--accent" href="/loker">Jelajahi lowongan</Link>
            </section>
          ) : (
            <section className="application-list" aria-label="Daftar lamaran">
              {applicationRows.map((application) => {
                const status = application.status as ApplicationStatus;
                return (
                  <article className="application-row" key={application.id}>
                    <div className="application-row__main">
                      <span className="application-row__demo">LAMARAN CONTOH</span>
                      <h2>{application.job_title}</h2>
                      <p>{application.company_name}</p>
                      <Link href={`/loker/${application.job_slug}`}>Lihat lowongan →</Link>
                    </div>
                    <div className="application-row__meta">
                      <span className={`application-status application-status--${status.toLowerCase()}`}>
                        {APPLICATION_STATUS_LABELS[status] ?? application.status}
                      </span>
                      <time dateTime={application.applied_at}>
                        {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(application.applied_at))}
                      </time>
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
