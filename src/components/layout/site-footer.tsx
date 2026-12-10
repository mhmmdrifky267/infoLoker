import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <div>
          <Link className="brand brand--footer" href="/" aria-label="InfoLoker.id, beranda">
            <span className="brand__mark" aria-hidden="true">IL</span>
            <span className="brand__text">
              <strong>InfoLoker</strong><b>.id</b>
            </span>
          </Link>
          <p>Portal lowongan kerja nasional yang mengutamakan asal-usul dan keamanan.</p>
        </div>
        <nav className="footer-nav" aria-label="Navigasi footer">
          <Link href="#tentang">Tentang</Link>
          <Link href="#keamanan">Keamanan</Link>
          <Link href="#laporkan">Laporkan Loker</Link>
          <Link href="#privasi">Privasi</Link>
        </nav>
      </div>
      <div className="shell site-footer__base">
        <span>&copy; {new Date().getFullYear()} InfoLoker.id</span>
        <span>Bangkit bersama kerja yang layak</span>
      </div>
    </footer>
  );
}
