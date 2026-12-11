import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { reviewCompanyDocument } from "./actions";

export const metadata: Metadata = { title: "Moderasi verifikasi perusahaan" };

type SearchParams = Promise<{ error?: string; reviewed?: string }>;

const errors: Record<string, string> = {
  "invalid-document": "Dokumen verifikasi tidak valid.",
  "invalid-decision": "Keputusan moderasi tidak dikenal.",
  "document-not-found": "Dokumen sudah ditinjau atau tidak ditemukan.",
  "review-failed": "Keputusan verifikasi gagal diproses.",
  "audit-failed": "Keputusan tersimpan, tetapi pencatatan audit gagal.",
};

export default async function CompanyVerificationModerationPage({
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

  const { data: documents, error: documentsError } = await supabase
    .from("company_verification_documents")
    .select("id, company_id, document_type, original_filename_encrypted, file_size, review_status, review_note, created_at")
    .order("created_at", { ascending: true });

  if (documentsError?.code === "42P01" || documentsError?.code === "PGRST205") {
    return (
      <>
        <SiteHeader variant="applicant" />
        <main className="admin-verification-page">
          <div className="shell company-shell">
            <p className="auth-message auth-message--error" role="alert">
              Migrasi moderation belum diterapkan.
            </p>
          </div>
        </main>
      </>
    );
  }
  if (documentsError) {
    throw new Error("Antrean verifikasi gagal dimuat.");
  }

  const companyIds = [...new Set(documents.map((document) => document.company_id))];
  const { data: companies } = await supabase
    .from("companies")
    .select("id, name, entity_type, city_name, province_name, verification_tier")
    .in("id", companyIds);
  const companyMap = new Map(companies?.map((company) => [company.id, company]) ?? []);
  const pendingDocuments = documents.filter((document) => document.review_status === "PENDING");
  const resolvedDocuments = documents.filter((document) => document.review_status !== "PENDING");
  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="admin-verification-page">
        <div className="shell company-shell">
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/dashboard/perusahaan">Dashboard perusahaan</Link>
            <span>/</span>
            <span>Moderasi</span>
          </nav>
          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Administrator</p>
              <h1>Moderasi verifikasi</h1>
              <p>Tinjau dokumen legalitas, lalu setujui atau tolak dengan catatan audit.</p>
            </div>
            <div>
              <Link className="button button--outline" href="/admin/lowongan">Moderasi lowongan</Link>
              <span className="company-tier">{pendingDocuments.length} menunggu</span>
            </div>
          </header>

          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errors[query.error] ?? "Moderasi gagal diproses."}
            </p>
          )}
          {query.reviewed === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Keputusan verifikasi berhasil diproses.
            </p>
          )}

          <section className="moderation-list">
            <header>
              <h2>Antrean dokumen</h2>
              <span>{pendingDocuments.length} pending</span>
            </header>
            {pendingDocuments.length === 0 ? (
              <div className="verification-empty">
                <span aria-hidden="true">OK</span>
                <h3>Antrean kosong</h3>
                <p>Tidak ada dokumen perusahaan yang menunggu tinjauan.</p>
              </div>
            ) : (
              pendingDocuments.map((document) => {
                const company = companyMap.get(document.company_id);
                return (
                  <article className="moderation-document" key={document.id}>
                    <div className="moderation-document__meta">
                      <span>{document.document_type}</span>
                      <h3>{company?.name ?? "Perusahaan tidak dikenal"}</h3>
                      <p>{company?.entity_type} · {company?.city_name}, {company?.province_name}</p>
                      <strong>Dokumen legalitas {document.document_type}</strong>
                      <small>{(document.file_size / 1024 / 1024).toFixed(2)} MB · terdaftar {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(document.created_at))}</small>
                    </div>
                    <form action={reviewCompanyDocument} className="moderation-review">
                      <input name="documentId" type="hidden" value={document.id} />
                      <label>
                        <span>Catatan moderasi <small>(opsional)</small></span>
                        <textarea maxLength={1000} name="note" placeholder="Catatan untuk pemilik atau audit internal" rows={3} />
                      </label>
                      <div>
                        <button name="decision" value="APPROVED" className="button button--accent" type="submit">Setujui</button>
                        <button name="decision" value="REJECTED" className="button button--outline" type="submit">Tolak</button>
                      </div>
                    </form>
                  </article>
                );
              })
            )}
          </section>

          {resolvedDocuments.length > 0 && (
            <section className="moderation-history">
              <h2>Keputusan terakhir</h2>
              {resolvedDocuments.slice(-8).reverse().map((document) => (
                <article key={document.id}>
                  <span>{document.document_type}</span>
                  <strong>{companyMap.get(document.company_id)?.name ?? "Perusahaan"}</strong>
                  <b className={`verification-status verification-status--${document.review_status.toLowerCase()}`}>
                    {document.review_status === "APPROVED" ? "Disetujui" : "Ditolak"}
                  </b>
                  {document.review_note && <p>{document.review_note}</p>}
                </article>
              ))}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
