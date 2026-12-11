import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { EmployerDashboardNav } from "@/components/layout/employer-dashboard-nav";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard perusahaan" };

export default async function CompanyDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const ownerUserId = claimsData?.claims?.sub;

  if (claimsError || typeof ownerUserId !== "string") {
    redirect("/masuk");
  }

  const { data: company, error } = await supabase
    .from("companies")
    .select("*")
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();

  if (error?.code === "42P01" || error?.code === "PGRST205") {
    return (
      <>
        <SiteHeader variant="employer" />
        <main className="company-dashboard">
          <div className="shell company-shell">
            <p className="auth-message auth-message--error" role="alert">
              Migrasi perusahaan belum diterapkan di Supabase.
            </p>
          </div>
        </main>
      </>
    );
  }
  if (error) {
    throw new Error("Dashboard perusahaan gagal dimuat.");
  }

  return (
    <>
      <SiteHeader variant="employer" />
      <main className="company-dashboard">
        <div className="shell company-shell">
          <EmployerDashboardNav active="overview" />
          <header className="company-dashboard-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Ruang pemberi kerja</p>
              <h1>{company?.name ?? "Perusahaan belum didaftarkan"}</h1>
              <p>Kelola profil, verifikasi, lowongan, dan lamaran dari satu area terpisah dari pelamar.</p>
            </div>
            <span className={`company-tier company-tier--${company?.verification_tier?.toLowerCase() ?? "unverified"}`}>
              {company ? "Status: belum terverifikasi" : "Belum terdaftar"}
            </span>
          </header>

          {!company ? (
            <section className="company-empty">
              <span aria-hidden="true">01</span>
              <h2>Mulai daftar perusahaan</h2>
              <p>Isi identitas dasar dan tunggu status verifikasi sebelum membuat lowongan.</p>
              <Link className="button button--accent" href="/perusahaan/daftar">Daftarkan Perusahaan</Link>
            </section>
          ) : (
            <div className="company-dashboard-grid">
              <article>
                <span>01 / PROFIL</span>
                <h2>Identitas perusahaan</h2>
                <p>{company.entity_type} · {company.industry_code}</p>
                <p>{company.city_name}, {company.province_name}</p>
                <Link href="/perusahaan/daftar">Edit profil →</Link>
              </article>
              <article>
                <span>02 / VERIFIKASI</span>
                <h2>Menunggu tinjauan</h2>
                <p>Status awal selalu UNVERIFIED. Dokumen dan moderasi belum mengubah status secara otomatis.</p>
                <Link href="/dashboard/perusahaan/verifikasi">Unggah dokumen →</Link>
              </article>
              <article>
                <span>03 / LOWONGAN</span>
                <h2>Manajemen lowongan</h2>
                <p>Buat draft dan ajukan lowongan untuk moderasi setelah perusahaan terverifikasi.</p>
                <Link href="/dashboard/perusahaan/lowongan">Kelola lowongan →</Link>
              </article>
              <article>
                <span>04 / PELAMAR</span>
                <h2>Review lamaran</h2>
                <p>Akses CV hanya untuk lamaran milik lowongan perusahaan yang telah terverifikasi.</p>
                <Link href="/dashboard/perusahaan/lamaran">Lihat lamaran masuk →</Link>
              </article>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
