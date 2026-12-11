import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { EmployerDashboardNav } from "@/components/layout/employer-dashboard-nav";
import { decryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  deleteCompanyDocument,
  uploadCompanyDocument,
} from "./actions";

export const metadata: Metadata = { title: "Verifikasi perusahaan" };

type SearchParams = Promise<{
  error?: string;
  uploaded?: string;
  deleted?: string;
}>;

const labels: Record<string, string> = {
  NIB: "NIB",
  NPWP: "NPWP",
  AKTA: "Akta pendirian",
  DOMISILI: "Surat domisili",
  OTHER: "Dokumen lain",
};

const errors: Record<string, string> = {
  "invalid-input": "Pilih jenis dokumen dan file PDF yang valid.",
  "too-large": "Ukuran dokumen melebihi 5 MB.",
  "security-config": "PII_ENCRYPTION_KEY belum dikonfigurasi.",
  "invalid-pdf": "File bukan PDF valid atau mengandung aksi berbahaya.",
  "migration-required": "Migrasi verifikasi perusahaan belum diterapkan.",
  "submit-failed": "Dokumen belum berhasil dicatat.",
  "upload-failed": "Dokumen gagal diunggah.",
  "audit-failed": "Dokumen tersimpan, tetapi pencatatan audit gagal.",
  "not-found": "Dokumen tidak ditemukan atau sudah masuk tinjauan.",
  "delete-failed": "Dokumen belum berhasil dihapus.",
};

export default async function CompanyVerificationPage({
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
        <main className="company-verification-page">
          <div className="shell company-shell">
            <p className="auth-message auth-message--error" role="alert">
              Migrasi perusahaan belum diterapkan.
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

  const { data: documents, error: documentsError } = await supabase
    .from("company_verification_documents")
    .select("id, document_type, original_filename_encrypted, file_size, review_status, review_note, created_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false });

  const migrationMissing =
    documentsError?.code === "42P01" ||
    documentsError?.code === "PGRST205";
  if (documentsError && !migrationMissing) {
    throw new Error("Dokumen verifikasi gagal dimuat.");
  }

  const documentRows = documents ?? [];
  const piiKey = documentRows.length > 0 ? loadPiiKey() : null;

  return (
    <>
      <SiteHeader variant="employer" />
      <main className="company-verification-page">
        <div className="shell company-shell">
          <EmployerDashboardNav active="verification" />
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/dashboard/perusahaan">Dashboard perusahaan</Link>
            <span>/</span>
            <span>Verifikasi</span>
          </nav>
          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Legalitas & moderasi</p>
              <h1>Verifikasi {company.name}</h1>
              <p>Unggah dokumen PDF untuk ditinjau oleh pengelola. Status perusahaan tidak berubah otomatis.</p>
            </div>
            <span className={`company-tier company-tier--${company.verification_tier.toLowerCase()}`}>
              {company.verification_tier}
            </span>
          </header>

          {migrationMissing && (
            <p className="auth-message auth-message--error" role="alert">
              Migrasi dokumen verifikasi belum diterapkan di Supabase.
            </p>
          )}
          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errors[query.error] ?? "Permintaan dokumen gagal."}
            </p>
          )}
          {query.uploaded === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Dokumen masuk antrean verifikasi dan menunggu tinjauan pengelola.
            </p>
          )}
          {query.deleted === "1" && (
            <p className="auth-message auth-message--success" role="status">
              Dokumen pending berhasil dihapus.
            </p>
          )}

          {!migrationMissing && (
            <div className="verification-layout">
              <section className="verification-list">
                <header>
                  <h2>Dokumen terdaftar</h2>
                  <span>{documentRows.length} dokumen</span>
                </header>
                {documentRows.length === 0 ? (
                  <div className="verification-empty">
                    <span aria-hidden="true">PDF</span>
                    <h3>Belum ada dokumen</h3>
                    <p>Unggah NIB, NPWP, akta, domisili, atau dokumen pendukung dalam format PDF.</p>
                  </div>
                ) : (
                  documentRows.map((document) => {
                    const filename = piiKey
                      ? decryptPii(document.original_filename_encrypted, piiKey, ownerUserId)
                      : "Dokumen verifikasi";
                    return (
                      <article className="verification-document" key={document.id}>
                        <span className="verification-document__mark">PDF</span>
                        <div>
                          <strong>{filename}</strong>
                          <span>{labels[document.document_type] ?? document.document_type} · {(document.file_size / 1024 / 1024).toFixed(2)} MB</span>
                          {document.review_note && <p>Catatan: {document.review_note}</p>}
                        </div>
                        <span className={`verification-status verification-status--${document.review_status.toLowerCase()}`}>
                          {document.review_status === "APPROVED" ? "Disetujui" : document.review_status === "REJECTED" ? "Ditolak" : "Menunggu"}
                        </span>
                        {document.review_status === "PENDING" && (
                          <form action={deleteCompanyDocument}>
                            <input name="id" type="hidden" value={document.id} />
                            <button type="submit">Hapus</button>
                          </form>
                        )}
                      </article>
                    );
                  })
                )}
              </section>

              <aside className="verification-upload">
                <h2>Unggah dokumen</h2>
                <p>PDF hingga 5 MB. Dokumen belum dapat dilihat publik dan tidak mengubah status perusahaan.</p>
                <form action={uploadCompanyDocument}>
                  <label>
                    <span>Jenis dokumen</span>
                    <select name="documentType" required>
                      <option value="NIB">NIB</option>
                      <option value="NPWP">NPWP</option>
                      <option value="AKTA">Akta pendirian</option>
                      <option value="DOMISILI">Surat domisili</option>
                      <option value="OTHER">Dokumen lain</option>
                    </select>
                  </label>
                  <label>
                    <span>File PDF</span>
                    <input accept="application/pdf,.pdf" name="document" required type="file" />
                  </label>
                  <button className="button button--accent" type="submit">Unggah untuk Ditinjau</button>
                </form>
                <div className="verification-notice">
                  <strong>Prinsip verifikasi</strong>
                  <p>Status per perusahaan hanya boleh diubah oleh moderator/administrasi tepercaya setelah pemeriksaan manual.</p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
