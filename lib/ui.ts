import { clsx, type ClassValue } from "./clsx";

export { clsx };
export type { ClassValue };

/** Format angka gaya Indonesia. */
export function nf(n: number, digits = 0): string {
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function rupiah(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) {
    const jt = n / 1_000_000;
    return `Rp ${jt.toFixed(jt % 1 === 0 ? 0 : 1)} jt`;
  }
  return `Rp ${nf(n)}`;
}

/** "2 hari lalu" dari tanggal ISO. */
export function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return iso;
  const diff = Date.now() - t;
  const day = 86_400_000;
  if (diff < 0) {
    const future = Math.abs(diff);
    if (future < day) return "hari ini";
    return `dalam ${Math.round(future / day)} hari`;
  }
  if (diff < 3600_000) return `${Math.max(1, Math.round(diff / 60_000))} menit lalu`;
  if (diff < day) return `${Math.round(diff / 3600_000)} jam lalu`;
  if (diff < 30 * day) return `${Math.round(diff / day)} hari lalu`;
  return `${Math.round(diff / (30 * day))} bulan lalu`;
}

/**
 * Status kecocokan sebuah lowongan.
 *
 * Token warna dipakai lewat opacity modifier Tailwind v4 supaya warnanya
 * ikut berubah saat tema gelap/terang ditukar.
 */
export const VERDICT_META: Record<
  string,
  { label: string; text: string; bg: string; dot: string }
> = {
  strong: {
    label: "Sangat cocok",
    text: "text-pass",
    bg: "bg-pass-wash",
    dot: "bg-pass",
  },
  good: {
    label: "Cocok",
    text: "text-pass",
    bg: "bg-pass-wash",
    dot: "bg-pass",
  },
  borderline: {
    label: "Layak dicoba",
    text: "text-warn",
    bg: "bg-warn-wash",
    dot: "bg-warn",
  },
  weak: {
    label: "Kurang cocok",
    text: "text-faint",
    bg: "bg-sunken",
    dot: "bg-faint",
  },
};

/**
 * Empat komponen skor.
 *
 * Bar komponen sengaja monokrom — warna tidak lagi jadi dekorasi, yang
 * membedakan adalah panjang bar dan angkanya. `color` dipakai hanya untuk
 * label teks di halaman detail.
 */
export const COMPONENT_META: Record<
  string,
  { label: string; short: string; hint: string; color: string }
> = {
  skills: {
    label: "Skills Overlap",
    short: "Skills",
    hint: "Kecocokan skill teknis — hal pertama yang dicek hiring manager",
    color: "text-fg",
  },
  seniority: {
    label: "Seniority Fit",
    short: "Seniority",
    hint: "Level & tahun pengalaman — menjaga kamu dari penolakan satu baris",
    color: "text-fg",
  },
  domain: {
    label: "Domain Fit",
    short: "Domain",
    hint: "Kecocokan industri — judul sama di industri berbeda bukan pekerjaan yang sama",
    color: "text-fg",
  },
  practical: {
    label: "Practical Fit",
    short: "Praktis",
    hint: "Lokasi, remote, dan gaji — hal yang membunuh tawaran setelah empat interview",
    color: "text-fg",
  },
};

/** Sumber lowongan. Label saja; warna brand portal dibuang demi monoton. */
export const SOURCE_META: Record<string, { label: string }> = {
  linkedin: { label: "LinkedIn" },
  jobstreet: { label: "JobStreet" },
  glints: { label: "Glints" },
  kitalulus: { label: "KitaLulus" },
  manual: { label: "Manual" },
};

export function sourceLabel(source: string): string {
  return SOURCE_META[source]?.label ?? source;
}
