import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { ApplicantDashboardNav } from "@/components/layout/applicant-dashboard-nav";
import { decryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteCv, uploadCv } from "@/app/dashboard/pelamar/cv/actions";
import { CV_MAX_BYTES, CV_MAX_FILES } from "@/types/applicant";

export const metadata: Metadata = { title: "Brankas CV" };

type SearchParams = Promise<{
  error?: string;
  uploaded?: string;
  deleted?: string;
}>;

const errorMessages: Record<string, string> = {
  "invalid-file": "Pilih file PDF valid. File yang berisi aksi aktif atau format lain ditolak.",
  "too-large": "Ukuran file melebihi batas 5 MB.",
  "security-config": "PII_ENCRYPTION_KEY belum dikonfigurasi dengan benar.",
  "storage-not-ready": "Brankas CV belum siap. Pastikan migrasi storage sudah diterapkan.",
  "upload-failed": "File gagal diunggah ke penyimpanan private.",
  "limit-reached": `Maksimal ${CV_MAX_FILES} CV dapat disimpan.`,
  "delete-failed": "File gagal dihapus. Silakan coba lagi.",
  "not-found": "Dokumen tidak ditemukan atau bukan milik akun ini.",
  "upload-audit-failed": "CV sudah tersimpan di karantina, tetapi pencatatan audit gagal. Hubungi pengelola.",
  "delete-audit-failed": "CV sudah dihapus, tetapi pencatatan audit gagal. Hubungi pengelola.",
};

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function statusLabel(status: string): string {
  if (status === "CLEAN") return "Lolos pemindaian";
  if (status === "INFECTED") return "Ditolak";
  return "Menunggu pemindaian";
}

export default async function CvVaultPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    redirect("/masuk");
  }

  const { data: documents, error } = await supabase
    .from("cv_documents")
    .select("id, original_filename_encrypted, file_size, virus_scan_status, created_at")
    .eq("applicant_id", userId)
    .order("created_at", { ascending: false });

  const migrationMissing = error?.code === "42P01" || error?.code === "PGRST205";
  if (error && !migrationMissing) {
    console.error("CV vault query failed.", { code: error.code });
    throw new Error("Daftar CV gagal dimuat.");
  }

  const cvDocuments = documents ?? [];
  const piiKey = cvDocuments.length > 0 ? loadPiiKey() : null;
  const errorMessage = params.error ? errorMessages[params.error] : undefined;

  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="cv-page">
        <div className="shell cv-page__inner">
          <ApplicantDashboardNav active="cv" />
          <div className="cv-breadcrumb">
            <Link href="/dashboard/pelamar">Profil pelamar</Link>
            <span>/</span>
            <span>Brankas CV</span>
          </div>
          <header className="cv-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Dokumen pribadi</p>
              <h1>Brankas CV</h1>
              <p>Simpan maksimal {CV_MAX_FILES} CV PDF. Dokumen disimpan di bucket private.</p>
            </div>
            <span className="cv-count">{cvDocuments.length} / {CV_MAX_FILES} dokumen</span>
          </header>

          {migrationMissing && (
            <p className="auth-message auth-message--error" role="status">
              Brankas CV belum aktif. Pengelola perlu menerapkan migrasi
              <code>20261210231500_create_cv_vault.sql</code> di Supabase.
            </p>
          )}
          {errorMessage && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
          {params.uploaded === "1" && (
            <p className="auth-message auth-message--success" role="status">
              CV masuk ke karantina. File belum dapat diunduh atau digunakan melamar sampai pemindaian internal selesai.
            </p>
          )}
          {params.deleted === "1" && (
            <p className="auth-message auth-message--success" role="status">Dokumen CV berhasil dihapus.</p>
          )}

          {!migrationMissing && <div className="cv-layout">
            <section className="cv-list">
              <div className="cv-list__heading">
                <h2>Dokumen tersimpan</h2>
                <span>PDF, maksimal {formatBytes(CV_MAX_BYTES)} per file</span>
              </div>
              {cvDocuments.length === 0 ? (
                <div className="cv-empty">
                  <span aria-hidden="true">PDF</span>
                  <h3>Belum ada CV tersimpan</h3>
                  <p>Unggah CV PDF untuk menambahkannya ke brankas pribadi Anda.</p>
                </div>
              ) : (
                <div className="cv-document-list">
                  {cvDocuments.map((document) => {
                    if (!piiKey) {
                      throw new Error("Kunci PII tidak tersedia untuk membuka nama file CV.");
                    }
                    const filename = decryptPii(
                      document.original_filename_encrypted,
                      piiKey,
                      userId,
                    );

                    return (
                      <article className="cv-document" key={document.id}>
                        <span className="cv-document__icon" aria-hidden="true">PDF</span>
                        <div className="cv-document__details">
                          <strong>{filename}</strong>
                          <span>{formatBytes(document.file_size)} · {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(document.created_at))}</span>
                        </div>
                        <span className={`cv-status cv-status--${document.virus_scan_status.toLowerCase()}`}>
                          {statusLabel(document.virus_scan_status)}
                        </span>
                        <form action={deleteCv}>
                          <input name="id" type="hidden" value={document.id} />
                          <button aria-label={`Hapus ${filename}`} className="cv-document__delete" type="submit">Hapus</button>
                        </form>
                        {document.virus_scan_status === "CLEAN" && (
                          <a className="cv-document__download" href={`/api/files/cv/${document.id}`}>Unduh</a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <aside className="cv-upload-panel">
              <h2>Tambah CV</h2>
              <p>Hanya PDF yang diperiksa formatnya sebelum masuk ke penyimpanan private.</p>
              <form action={uploadCv} className="cv-upload-form">
                <label htmlFor="cv-file">Pilih file PDF</label>
                <input
                  accept="application/pdf,.pdf"
                  disabled={cvDocuments.length >= CV_MAX_FILES}
                  id="cv-file"
                  name="cv"
                  required
                  type="file"
                />
                <small>Maksimal {formatBytes(CV_MAX_BYTES)}. Maksimal {CV_MAX_FILES} dokumen.</small>
                <button className="button button--accent" disabled={cvDocuments.length >= CV_MAX_FILES} type="submit">
                  Unggah ke Karantina
                </button>
              </form>
              <div className="cv-scan-notice">
                <strong>Pemindaian wajib</strong>
                <p>File berstatus menunggu pemeriksaan tidak dapat diunduh atau dilampirkan ke lamaran.</p>
              </div>
              <Link className="cv-back-link" href="/dashboard/pelamar">Kembali ke dashboard <span>→</span></Link>
            </aside>
          </div>}
        </div>
      </main>
    </>
  );
}
