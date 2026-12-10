import Link from "next/link";
import { signOut } from "@/app/auth/actions";

export function SiteHeader({ variant = "public" }: { variant?: "public" | "applicant" }) {
  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <Link className="brand" href="/" aria-label="InfoLoker.id, beranda">
          <span className="brand__mark" aria-hidden="true">IL</span>
          <span className="brand__text">
            <strong>InfoLoker</strong><b>.id</b>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Navigasi utama">
          {variant === "applicant" ? (
            <Link href="/loker">Cari Lowongan</Link>
          ) : (
            <>
              <Link href="/loker">Cari Lowongan</Link>
              <Link href="#bidang">Bidang Kerja</Link>
              <Link href="#perusahaan">Untuk Perusahaan</Link>
            </>
          )}
        </nav>

        {variant === "applicant" ? (
          <div className="header-actions">
            <form action={signOut}>
              <button className="button button--small button--outline" type="submit">Keluar</button>
            </form>
          </div>
        ) : (
          <div className="header-actions">
            <Link className="text-link" href="/masuk">Masuk</Link>
            <Link className="button button--small button--accent" href="/daftar">
              Buat Akun
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
