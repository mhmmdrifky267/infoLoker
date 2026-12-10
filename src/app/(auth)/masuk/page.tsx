import type { Metadata } from "next";
import Link from "next/link";
import { signIn } from "@/app/auth/actions";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Masuk ke akun" };

type SearchParams = Promise<{ error?: string }>;

const errorMessages: Record<string, string> = {
  configuration: "Layanan masuk belum dikonfigurasi. Silakan hubungi pengelola.",
  "invalid-credentials": "Email atau kata sandi tidak cocok.",
  "callback-failed": "Verifikasi email tidak berhasil atau tautan sudah kedaluwarsa.",
  "signout-failed": "Sesi belum berhasil diakhiri. Silakan coba lagi.",
};

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const errorMessage = params.error ? errorMessages[params.error] : undefined;

  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow eyebrow--plain">Selamat datang kembali</p>
          <h1>Masuk ke akun</h1>
          <p className="auth-card__intro">Lanjutkan mencari peluang kerja yang sesuai.</p>
          {errorMessage && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
          <form action={signIn} className="auth-form">
            <label>
              <span>Email</span>
              <input autoComplete="email" name="email" required type="email" maxLength={320} />
            </label>
            <label>
              <span>Kata sandi</span>
              <input autoComplete="current-password" name="password" required type="password" maxLength={128} />
            </label>
            <button className="button button--accent" type="submit">Masuk</button>
          </form>
          <p className="auth-card__switch">Belum punya akun? <Link href="/daftar">Buat akun</Link></p>
          <p className="auth-card__privacy">Jangan gunakan kata sandi yang sama dengan akun penting lainnya.</p>
        </section>
      </main>
    </>
  );
}
