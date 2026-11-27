"use client";

import { useEffect, useState } from "react";
import { clsx } from "@/lib/clsx";

type Theme = "light" | "dark";

const STORAGE_KEY = "jr-theme";

/**
 * Toggle tema gelap/terang.
 *
 * Tema awal dibaca dari atribut `data-theme` yang sudah dipasang script
 * inline di layout — supaya tidak ada kedipan saat halaman dimuat.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "light" ? "light" : "dark");
  }, []);

  function toggle() {
    const next: Theme = theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Mode privat / storage diblokir — tema tetap berlaku untuk sesi ini.
    }
    setTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "light" ? "Beralih ke tema gelap" : "Beralih ke tema terang"}
      title={theme === "light" ? "Tema gelap" : "Tema terang"}
      className={clsx(
        "inline-grid size-7 place-items-center rounded-md border border-line-strong text-muted transition-colors hover:border-fg hover:text-fg",
        className,
      )}
    >
      {theme === "light" ? (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M8 11.5A3.5 3.5 0 0 1 8 4.5V2a6 6 0 1 0 0 12V11.5Z" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M8 1v1.5M8 13.5V15M15 8h-1.5M2.5 8H1m11.95-4.95-1.06 1.06M4.11 11.89l-1.06 1.06m9.9 0-1.06-1.06M4.11 4.11 3.05 3.05" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="8" cy="8" r="3.2" />
        </svg>
      )}
    </button>
  );
}
