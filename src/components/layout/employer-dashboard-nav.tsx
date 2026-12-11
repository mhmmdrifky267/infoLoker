import Link from "next/link";

type EmployerSection = "overview" | "company" | "verification" | "jobs";

const links: { href: string; label: string; section: EmployerSection }[] = [
  { href: "/dashboard/perusahaan", label: "Ringkasan", section: "overview" },
  { href: "/perusahaan/daftar", label: "Profil Perusahaan", section: "company" },
  { href: "/dashboard/perusahaan/verifikasi", label: "Verifikasi", section: "verification" },
  { href: "/dashboard/perusahaan/lowongan", label: "Lowongan", section: "jobs" },
];

export function EmployerDashboardNav({ active }: { active: EmployerSection }) {
  return (
    <nav aria-label="Navigasi dashboard perusahaan" className="employer-dashboard-nav">
      {links.map((link) => (
        <Link
          aria-current={link.section === active ? "page" : undefined}
          className={link.section === active ? "is-active" : undefined}
          href={link.href}
          key={link.section}
        >
          {link.label}
        </Link>
      ))}
      <Link href="/dashboard/pelamar">Mode Pelamar</Link>
    </nav>
  );
}
