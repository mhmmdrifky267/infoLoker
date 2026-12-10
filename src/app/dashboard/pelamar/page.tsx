import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { SiteHeader } from "@/components/layout/site-header";
import { decryptPii, loadPiiKey } from "@/lib/security/pii-crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ApplicantProfileRow } from "@/lib/supabase/database.types";
import { saveApplicantProfile } from "@/app/dashboard/pelamar/actions";

export const metadata: Metadata = { title: "Profil pelamar" };

type SearchParams = Promise<{ error?: string; saved?: string }>;

const errorMessages: Record<string, string> = {
  "invalid-profile": "Periksa kembali nama, domisili, nomor WhatsApp, dan keahlian.",
  "security-config": "Nomor WhatsApp belum disimpan. Pengelola perlu mengatur PII_ENCRYPTION_KEY.",
  "save-failed": "Profil belum berhasil disimpan. Periksa koneksi dan coba lagi.",
};

function text(value: string | null | undefined): string {
  return value ?? "";
}

export default async function ApplicantProfilePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || typeof userId !== "string") {
    redirect("/masuk");
  }

  const { data, error } = await supabase
    .from("applicant_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Profil pelamar gagal dimuat.");
  }

  const profile: ApplicantProfileRow | null = data;
  const phone = profile?.phone_encrypted
    ? decryptPii(profile.phone_encrypted, loadPiiKey(), userId)
    : "";
  const errorMessage = params.error ? errorMessages[params.error] : undefined;

  return (
    <>
      <SiteHeader />
      <main className="profile-page">
        <div className="shell profile-layout">
          <header className="profile-heading">
            <div>
              <p className="eyebrow eyebrow--plain">Dashboard pelamar</p>
              <h1>Profil saya</h1>
              <p>Lengkapi informasi profesional yang relevan untuk proses melamar.</p>
            </div>
            <form action={signOut}>
              <button className="button button--outline" type="submit">Keluar</button>
            </form>
          </header>

          {errorMessage && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
          {params.saved === "1" && (
            <p className="auth-message auth-message--success" role="status">Profil berhasil disimpan.</p>
          )}

          <div className="profile-grid">
            <form action={saveApplicantProfile} className="profile-form">
              <section className="profile-form__section">
                <h2>Informasi dasar</h2>
                <p>Informasi ini hanya digunakan untuk membantu menyiapkan profil pelamar.</p>
                <label>
                  <span>Nama lengkap</span>
                  <input
                    autoComplete="name"
                    defaultValue={text(profile?.full_name)}
                    maxLength={120}
                    name="fullName"
                    required
                  />
                </label>
                <label>
                  <span>Nomor WhatsApp <small>(opsional)</small></span>
                  <input
                    autoComplete="tel"
                    defaultValue={phone}
                    inputMode="tel"
                    maxLength={24}
                    name="phone"
                    placeholder="08xx atau +62"
                    type="tel"
                  />
                  <small>Nomor akan dienkripsi sebelum disimpan.</small>
                </label>
                <div className="profile-form__row">
                  <label>
                    <span>Kota/Kabupaten</span>
                    <input
                      autoComplete="address-level2"
                      defaultValue={text(profile?.city_name)}
                      maxLength={100}
                      name="cityName"
                      required
                    />
                  </label>
                  <label>
                    <span>Provinsi</span>
                    <input
                      autoComplete="address-level1"
                      defaultValue={text(profile?.province_name)}
                      maxLength={100}
                      name="provinceName"
                      required
                    />
                  </label>
                </div>
              </section>

              <section className="profile-form__section">
                <h2>Profil profesional</h2>
                <label>
                  <span>Headline <small>(opsional)</small></span>
                  <input
                    defaultValue={text(profile?.headline)}
                    maxLength={120}
                    name="headline"
                    placeholder="Contoh: Staf administrasi dengan pengalaman 2 tahun"
                  />
                </label>
                <label>
                  <span>Ringkasan diri <small>(opsional)</small></span>
                  <textarea
                    defaultValue={text(profile?.summary)}
                    maxLength={1000}
                    name="summary"
                    rows={5}
                  />
                </label>
                <label>
                  <span>Keahlian <small>(pisahkan dengan koma, maksimal 15)</small></span>
                  <input
                    defaultValue={profile?.skills.join(", ") ?? ""}
                    name="skills"
                    placeholder="Contoh: Komunikasi, Microsoft Excel"
                  />
                </label>
              </section>

              <button className="button button--accent" type="submit">Simpan Profil</button>
            </form>

            <aside className="profile-notice">
              <span className="profile-notice__mark" aria-hidden="true">i</span>
              <h2>Data pribadi tetap terkendali</h2>
              <p>Nomor WhatsApp dienkripsi. Profil hanya dapat dibaca dan diubah oleh akun Anda.</p>
              <ul>
                <li>Kami tidak meminta foto KTP atau KK.</li>
                <li>Jangan mencantumkan data perbankan di ringkasan profil.</li>
                <li>CV PDF disimpan di brankas private dan menunggu pemindaian sebelum bisa diakses.</li>
              </ul>
              <Link href="/dashboard/pelamar/cv">Kelola Brankas CV <span>→</span></Link>
              <br />
              <Link href="/loker">Jelajahi lowongan <span>→</span></Link>
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}
