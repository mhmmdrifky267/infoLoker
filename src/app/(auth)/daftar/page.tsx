import type { Metadata } from "next";
import Link from "next/link";
import { resendSignupConfirmation, signUp } from "@/app/auth/actions";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Buat akun pencari kerja" };

type SearchParams = Promise<{ error?: string; notice?: string }>;

const errorMessages: Record<string, string> = {
  configuration: "Layanan pendaftaran belum dikonfigurasi. Silakan hubungi pengelola.",
  "invalid-input": "Periksa kembali email dan kata sandi. Kata sandi minimal 12 karakter.",
  "password-mismatch": "Konfirmasi kata sandi belum sama.",
  "signup-failed": "Pendaftaran belum berhasil. Periksa input dan coba lagi.",
  "verification-expired": "Tautan verifikasi kedaluwarsa atau sudah digunakan. Minta tautan baru di bawah dan buka email terbaru.",
  "verification-failed": "Verifikasi email gagal. Coba kirim ulang tautan verifikasi.",
  "resend-failed": "Email verifikasi belum dapat dikirim ulang. Periksa alamat email dan coba lagi beberapa saat.",
};

export default async function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const errorMessage = params.error ? errorMessages[params.error] : undefined;
  const showResendForm =
    params.notice === "check-email" ||
    params.error === "verification-expired" ||
    params.error === "verification-failed" ||
    params.error === "resend-failed";

  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow eyebrow--plain">Mulai perjalanan karier</p>
          <h1>Buat akun pencari kerja</h1>
          <p className="auth-card__intro">Buat akun untuk menyiapkan profil dan menyimpan lowongan yang menarik.</p>
          {errorMessage && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
          {params.notice === "check-email" && (
            <p className="auth-message auth-message--success" role="status">
              Jika akun masih menunggu verifikasi, cek email untuk tautan terbaru. Gunakan hanya tautan paling baru dan buka sekali.
            </p>
          )}
          <form action={signUp} className="auth-form">
            <label>
              <span>Email</span>
              <input autoComplete="email" name="email" required type="email" maxLength={320} />
            </label>
            <label>
              <span>Kata sandi</span>
              <input autoComplete="new-password" name="password" required type="password" minLength={12} maxLength={128} />
              <small>Gunakan minimal 12 karakter.</small>
            </label>
            <label>
              <span>Ulangi kata sandi</span>
              <input autoComplete="new-password" name="confirmPassword" required type="password" minLength={12} maxLength={128} />
            </label>
            <button className="button button--accent" type="submit">Buat Akun</button>
          </form>
          {showResendForm && (
            <form action={resendSignupConfirmation} className="auth-form auth-form--resend">
              <p className="auth-card__intro">
                Tautan kedaluwarsa atau belum menerima email? Minta tautan verifikasi baru.
              </p>
              <label>
                <span>Email akun</span>
                <input autoComplete="email" name="email" required type="email" maxLength={320} />
              </label>
              <button className="button button--outline" type="submit">Kirim Ulang Verifikasi</button>
            </form>
          )}
          <p className="auth-card__switch">Sudah punya akun? <Link href="/masuk">Masuk</Link></p>
          <p className="auth-card__privacy">Kami tidak meminta KTP, KK, atau data perbankan untuk membuat akun.</p>
        </section>
      </main>
    </>
  );
}
