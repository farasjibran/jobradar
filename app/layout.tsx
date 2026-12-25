import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "JobRadar — pencari lowongan dengan skor",
  description:
    "Mengumpulkan lowongan dari LinkedIn, JobStreet & Glints, menilai kecocokan 0-100, dan hanya menampilkan yang di atas ambang profil.",
};

/**
 * Terapkan tema sebelum halaman digambar supaya tidak ada kedipan.
 * Nilai disimpan di localStorage; "system" ikut prefers-color-scheme.
 */
const THEME_SCRIPT = `
(function(){
  try {
    var stored = localStorage.getItem("jr-theme");
    var theme = stored === "light" || stored === "dark"
      ? stored
      : (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // `suppressHydrationWarning` wajib: script inline di <head> mengubah
    // data-theme sebelum React hydrate, jadi atribut DOM pasti beda dari
    // yang server render. React harus menerima DOM yang ada, bukan payload.
    // Lihat: docs/app/guides/preventing-flash-before-hydration
    <html
      lang="id"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
