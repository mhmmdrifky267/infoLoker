import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { EmployerDashboardNav } from "@/components/layout/employer-dashboard-nav";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { saveCompany } from "./actions";

export const metadata: Metadata = { title: "Daftarkan perusahaan" };

type SearchParams = Promise<{ error?: string }>;

const errorMessages: Record<string, string> = {
  "invalid-input": "Periksa nama perusahaan, jenis badan usaha, wilayah, alamat situs, NIB, dan NPWP.",
  "migration-required": "Migrasi perusahaan belum diterapkan di Supabase.",
  "duplicate-company": "Nama perusahaan atau akun sudah terdaftar.",
  "save-failed": "Profil perusahaan belum berhasil disimpan.",
};

export default async function RegisterCompanyPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    redirect("/masuk");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("owner_user_id", claimsData.claims.sub)
    .maybeSingle();

  return (
    <>
      <SiteHeader variant="employer" />
      <main className="company-page">
        <div className="shell company-shell">
          <EmployerDashboardNav active="company" />
          <nav className="company-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Beranda</Link>
            <span>/</span>
            <span>Daftarkan Perusahaan</span>
          </nav>
          {query.error && (
            <p className="auth-message auth-message--error" role="alert">
              {errorMessages[query.error] ?? "Pendaftaran perusahaan belum berhasil."}
            </p>
          )}
          <header className="company-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Pemberi kerja</p>
              <h1>{company ? "Profil perusahaan" : "Daftarkan perusahaan"}</h1>
              <p>Buat profil dasar dan kirim data untuk proses verifikasi tanpa memuat dokumen sensitif publik.</p>
            </div>
            <span className={`company-tier company-tier--${company?.verification_tier?.toLowerCase() ?? "unverified"}`}>
              {company ? "Belum terverifikasi" : "Belum didaftarkan"}
            </span>
          </header>

          <form action={saveCompany} className="company-form">
            <section>
              <h2>Identitas perusahaan</h2>
              <div className="company-form__row">
                <label>
                  <span>Nama perusahaan</span>
                  <input defaultValue={company?.name ?? ""} maxLength={160} name="name" required />
                </label>
                <label>
                  <span>Jenis badan usaha</span>
                  <select defaultValue={company?.entity_type ?? "PT"} name="entityType" required>
                    <option value="PT">PT</option>
                    <option value="CV">CV</option>
                    <option value="UMKM">UMKM</option>
                    <option value="GOV">Instansi pemerintah</option>
                    <option value="BUMN">BUMN</option>
                  </select>
                </label>
              </div>
              <div className="company-form__row">
                <label>
                  <span>Bidang industri</span>
                  <input defaultValue={company?.industry_code ?? ""} maxLength={100} name="industryCode" placeholder="Contoh: Teknologi" required />
                </label>
                <label>
                  <span>Situs resmi <small>(opsional)</small></span>
                  <input defaultValue={company?.website_url ?? ""} maxLength={2048} name="websiteUrl" placeholder="https://perusahaan.go.id" type="url" />
                </label>
              </div>
            </section>

            <section>
              <h2>Domisili dan legalitas</h2>
              <div className="company-form__row">
                <label>
                  <span>Kota/Kabupaten</span>
                  <input defaultValue={company?.city_name ?? ""} maxLength={100} name="cityName" required />
                </label>
                <label>
                  <span>Provinsi</span>
                  <input defaultValue={company?.province_name ?? ""} maxLength={100} name="provinceName" required />
                </label>
              </div>
              <label>
                <span>Alamat kantor <small>(opsional)</small></span>
                <textarea defaultValue={company?.address ?? ""} maxLength={500} name="address" rows={4} />
              </label>
              <div className="company-form__row">
                <label>
                  <span>NIB <small>(opsional, disimpan sebagai hash)</small></span>
                  <input inputMode="numeric" maxLength={15} name="nib" placeholder="13–15 digit" />
                </label>
                <label>
                  <span>NPWP <small>(opsional, disimpan sebagai hash)</small></span>
                  <input inputMode="numeric" maxLength={15} name="npwp" placeholder="15 digit" />
                </label>
              </div>
            </section>

            <div className="company-form__actions">
              <button className="button button--accent" type="submit">
                {company ? "Simpan Perubahan" : "Daftarkan Perusahaan"}
              </button>
              {company && (
                <Link className="button button--outline" href="/dashboard/perusahaan">Dashboard perusahaan</Link>
              )}
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
