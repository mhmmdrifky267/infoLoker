import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicantDashboardNav } from "@/components/layout/applicant-dashboard-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Riwayat lamaran" };

export default async function ApplicantApplicationsPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || typeof data?.claims?.sub !== "string") {
    redirect("/masuk");
  }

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
          <section className="applications-empty">
            <span aria-hidden="true">00</span>
            <h2>Belum ada riwayat lamaran</h2>
            <p>Fitur pengiriman lamaran belum tersedia. Kami tidak menampilkan status atau lamaran contoh seolah-olah sudah terkirim.</p>
            <Link className="button button--accent" href="/loker">Jelajahi lowongan</Link>
          </section>
        </div>
      </main>
    </>
  );
}
