import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { dummyJobs } from "@/lib/data/dummy-jobs";
import { decryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { submitApplication } from "./actions";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = dummyJobs.find((item) => item.slug === slug);
  return { title: job ? `Lamar ${job.title}` : "Lamaran lowongan" };
}

const errorMessages: Record<string, string> = {
  "closed": "Rekrutmen untuk lowongan ini telah berakhir.",
  "invalid-input": "Periksa nama, email, nomor WhatsApp, kota, dan catatan lamaran.",
  "cv-unavailable": "CV belum dapat dimuat. Periksa migrasi atau koneksi, lalu coba lagi.",
  "cv-not-clean": "Pilih CV yang sudah berstatus lolos pemindaian.",
  "security-config": "Konfigurasi enkripsi belum siap.",
  "duplicate": "Anda sudah mengirim lamaran untuk lowongan ini.",
  "migration-required": "Migrasi tabel lamaran belum diterapkan di Supabase.",
  "submit-failed": "Lamaran belum berhasil dikirim.",
  "audit-failed": "Lamaran tersimpan, tetapi pencatatan audit gagal.",
};

export default async function ApplyJobPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const job = dummyJobs.find((item) => item.slug === slug);
  if (!job) notFound();

  if (job.status === "CLOSED") {
    return (
      <>
        <SiteHeader />
        <main className="apply-page">
          <div className="shell apply-shell">
            <nav className="apply-breadcrumb" aria-label="Breadcrumb">
              <Link href="/loker">Lowongan</Link>
              <span>/</span>
              <Link href={`/loker/${job.slug}`}>{job.title}</Link>
              <span>/</span>
              <span>Lamaran</span>
            </nav>
            <p className="auth-message auth-message--error" role="status">
              Rekrutmen untuk lowongan ini telah berakhir dan tidak menerima lamaran baru.
            </p>
            <Link className="button button--outline" href={`/loker/${job.slug}`}>
              Kembali ke detail lowongan
            </Link>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const applicantId = claimsData?.claims?.sub;
  if (claimsError || typeof applicantId !== "string") redirect("/masuk");

  const { data: profile } = await supabase
    .from("applicant_profiles")
    .select("full_name, phone_encrypted, city_name")
    .eq("user_id", applicantId)
    .maybeSingle();

  const { data: cleanCvs, error: cvError } = await supabase
    .from("cv_documents")
    .select("id, original_filename_encrypted, created_at")
    .eq("applicant_id", applicantId)
    .eq("virus_scan_status", "CLEAN")
    .order("created_at", { ascending: false });

  if (cvError?.code === "42P01" || cvError?.code === "PGRST205") {
    return (
      <>
        <SiteHeader variant="applicant" />
        <main className="apply-page">
          <div className="shell apply-shell">
            <p className="auth-message auth-message--error" role="alert">
              Fitur lamaran belum aktif karena tabel CV atau aplikasi belum tersedia.
            </p>
          </div>
        </main>
      </>
    );
  }
  if (cvError) {
    throw new Error("Daftar CV untuk lamaran gagal dimuat.");
  }

  const piiKey = loadPiiKey();
  const phone = profile?.phone_encrypted
    ? decryptPii(profile.phone_encrypted, piiKey, applicantId)
    : "";
  const claimantEmail =
    typeof claimsData?.claims?.email === "string"
      ? claimsData.claims.email
      : "";

  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="apply-page">
        <div className="shell apply-shell">
          <nav className="apply-breadcrumb" aria-label="Breadcrumb">
            <Link href="/loker">Lowongan</Link>
            <span>/</span>
            <Link href={`/loker/${job.slug}`}>{job.title}</Link>
            <span>/</span>
            <span>Lamaran</span>
          </nav>
          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errorMessages[query.error] ?? "Lamaran belum dapat dikirim."}
            </p>
          )}
          <div className="apply-layout">
            <form action={submitApplication} className="apply-form">
              <input name="jobSlug" type="hidden" value={job.slug} />
              <header>
                <p className="eyebrow eyebrow--plain">Lamaran lowongan</p>
                <h1>{job.title}</h1>
                <p>{job.companyName} · {job.locationLabel}</p>
                <span className="apply-demo-label">LOWONGAN CONTOH — bukan rekrutmen real</span>
              </header>

              <section>
                <h2>Data pelamar</h2>
                <div className="apply-form__row">
                  <label>
                    <span>Nama lengkap</span>
                    <input defaultValue={profile?.full_name ?? ""} maxLength={100} name="fullName" required />
                  </label>
                  <label>
                    <span>Email</span>
                    <input defaultValue={claimantEmail} maxLength={254} name="email" required type="email" />
                  </label>
                </div>
                <div className="apply-form__row">
                  <label>
                    <span>Nomor WhatsApp</span>
                    <input defaultValue={phone} maxLength={24} name="phone" required type="tel" />
                  </label>
                  <label>
                    <span>Kota/Kabupaten</span>
                    <input defaultValue={profile?.city_name ?? ""} maxLength={100} name="cityName" required />
                  </label>
                </div>
              </section>

              <section>
                <h2>Dokumen dan catatan</h2>
                {cleanCvs.length === 0 ? (
                  <div className="apply-no-cv">
                    <p>Belum ada CV berstatus `CLEAN`. Unggah CV dan tunggu pemindaian selesai.</p>
                    <Link href="/dashboard/pelamar/cv">Kelola Brankas CV →</Link>
                  </div>
                ) : (
                  <fieldset className="apply-cv-choice">
                    <legend>Pilih CV yang akan dilampirkan</legend>
                    {cleanCvs.map((cv) => {
                      const filename = decryptPii(cv.original_filename_encrypted, piiKey, applicantId);
                      return (
                        <label key={cv.id}>
                          <input name="cvDocumentId" required type="radio" value={cv.id} />
                          <span>
                            <strong>{filename}</strong>
                            <small>Lolos pemindaian · {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(cv.created_at))}</small>
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                )}
                <label>
                  <span>Surat lamaran / catatan <small>(opsional)</small></span>
                  <textarea maxLength={2000} name="coverNote" placeholder="Tulis alasan singkat Anda tertarik pada peran ini." rows={7} />
                </label>
              </section>

              <button className="button button--accent" disabled={cleanCvs.length === 0} type="submit">
                Kirim Lamaran
              </button>
            </form>

            <aside className="apply-summary">
              <h2>Ringkasan lowongan</h2>
              <dl>
                <div><dt>Peran</dt><dd>{job.title}</dd></div>
                <div><dt>Perusahaan</dt><dd>{job.companyName}</dd></div>
                <div><dt>Lokasi</dt><dd>{job.locationLabel}</dd></div>
              </dl>
              <p>Dengan mengirim lamaran, Anda menyatakan data yang dicantumkan benar dan relevan.</p>
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}
