import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicantDashboardNav } from "@/components/layout/applicant-dashboard-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard pelamar" };

export default async function ApplicantDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    redirect("/masuk");
  }

  const { data: profile, error } = await supabase
    .from("applicant_profiles")
    .select("full_name, headline, city_name, province_name, skills")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Ringkasan profil gagal dimuat.");
  }

  const profileSaved = profile !== null;

  const { count: applicationCount, error: applicationCountError } = await supabase
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("applicant_id", userId);
  const applicationTotal =
    applicationCountError?.code === "42P01" ||
    applicationCountError?.code === "PGRST205"
      ? 0
      : (applicationCount ?? 0);

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, verification_tier")
    .eq("owner_user_id", userId)
    .maybeSingle();
  const employerHref = company
    ? "/dashboard/perusahaan"
    : "/perusahaan/daftar";

  return (
    <>
      <SiteHeader variant="applicant" />
      <main className="applicant-dashboard">
        <div className="shell applicant-dashboard__inner">
          <ApplicantDashboardNav active="overview" />
          <header className="applicant-dashboard__heading">
            <div>
              <p className="eyebrow eyebrow--plain">Ruang pelamar</p>
              <h1>Selamat datang{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
              <p>Kelola informasi diri, dokumen, dan pantau proses lamaran dari satu tempat.</p>
            </div>
            <span className={`dashboard-profile-state${profileSaved ? " is-complete" : ""}`}>
              {profileSaved ? "Profil tersimpan" : "Profil belum dilengkapi"}
            </span>
          </header>

          <section aria-label="Ringkasan akun" className="applicant-dashboard__grid">
            <article className="dashboard-card dashboard-card--profile">
              <div className="dashboard-card__topline">
                <span className="dashboard-card__index">01 / PROFIL</span>
                <span className="dashboard-card__mark" aria-hidden="true">ID</span>
              </div>
              <h2>{profileSaved ? "Profil profesional" : "Lengkapi profil Anda"}</h2>
              <p>
                {profile?.headline ||
                  "Isi domisili, keahlian, dan ringkasan agar informasi siap digunakan saat melamar."}
              </p>
              {profileSaved && (
                <div className="dashboard-profile-summary">
                  <span>{profile.city_name}, {profile.province_name}</span>
                  {profile.skills.length > 0 && (
                    <span>{profile.skills.slice(0, 4).join(" · ")}</span>
                  )}
                </div>
              )}
              <Link className="dashboard-card__link" href="/dashboard/pelamar/profil">
                {profileSaved ? "Edit profil" : "Buat profil"} <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="dashboard-card dashboard-card--cv">
              <div className="dashboard-card__topline">
                <span className="dashboard-card__index">02 / DOKUMEN</span>
                <span className="dashboard-card__mark" aria-hidden="true">PDF</span>
              </div>
              <h2>Brankas CV</h2>
              <p>Kelola CV PDF di penyimpanan private. File baru menunggu pemeriksaan keamanan.</p>
              <Link className="dashboard-card__link" href="/dashboard/pelamar/cv">
                Buka Brankas CV <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="dashboard-card dashboard-card--applications">
              <div className="dashboard-card__topline">
                <span className="dashboard-card__index">03 / PERJALANAN</span>
                <span className="dashboard-card__mark" aria-hidden="true">
                  {String(applicationTotal).padStart(2, "0")}
                </span>
              </div>
              <h2>Riwayat lamaran</h2>
              <p>
                {applicationTotal === 0
                  ? "Belum ada lamaran tersimpan. Riwayat dan status akan muncul setelah Anda mengirim lamaran."
                  : `${applicationTotal} lamaran tersimpan pada riwayat Anda.`}
              </p>
              <Link className="dashboard-card__link" href="/dashboard/pelamar/lamaran">
                Lihat riwayat <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="dashboard-card dashboard-card--letter">
              <div className="dashboard-card__topline">
                <span className="dashboard-card__index">04 / PEMBERI KERJA</span>
                <span className="dashboard-card__mark" aria-hidden="true">PT</span>
              </div>
              <h2>{company ? "Mode perusahaan" : "Buka mode pemberi kerja"}</h2>
              <p>
                {company
                  ? `${company.name} · ${company.verification_tier}`
                  : "Gunakan akun yang sama untuk mendaftarkan UMKM, PT, CV, BUMN, atau instansi."}
              </p>
              <Link className="dashboard-card__link" href={employerHref}>
                {company ? "Kelola perusahaan" : "Daftarkan perusahaan"} <span aria-hidden="true">→</span>
              </Link>
            </article>
          </section>

          <footer className="applicant-dashboard__footer">
            <p>Temukan peluang yang sesuai dengan profil dan keahlian Anda.</p>
            <Link className="button button--accent" href="/loker">Jelajahi lowongan</Link>
          </footer>
        </div>
      </main>
    </>
  );
}
