import Link from "next/link";

type DashboardSection = "overview" | "profile" | "cv" | "applications";

const links: { href: string; label: string; section: DashboardSection }[] = [
  { href: "/dashboard/pelamar", label: "Ringkasan", section: "overview" },
  { href: "/dashboard/pelamar/profil", label: "Profil Saya", section: "profile" },
  { href: "/dashboard/pelamar/cv", label: "Brankas CV", section: "cv" },
  { href: "/dashboard/pelamar/lamaran", label: "Riwayat Lamaran", section: "applications" },
];

export function ApplicantDashboardNav({ active }: { active: DashboardSection }) {
  return (
    <nav aria-label="Navigasi dashboard pelamar" className="applicant-dashboard-nav">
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
    </nav>
  );
}
