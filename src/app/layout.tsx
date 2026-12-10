import type { Metadata } from "next";
import { Newsreader, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "InfoLoker.id", template: "%s | InfoLoker.id" },
  description:
    "Lowongan kerja dari instansi pemerintah, BUMN, perusahaan, dan UMKM di seluruh kabupaten/kota Indonesia, dengan status verifikasi yang jelas.",
  robots: { index: true, follow: true },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Wajib dinamis agar nonce CSP dari proxy.ts dapat diterapkan Next.js saat SSR.
  await connection();
  return (
    <html lang="id" className={`${newsreader.variable} ${jakarta.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
