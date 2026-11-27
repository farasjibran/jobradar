"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { clsx } from "@/lib/clsx";

interface Option {
  value: string;
  label: string;
  count?: number;
}

interface Props {
  sources: Option[];
  families: Option[];
  total: number;
  shown: number;
  /** Ambang skor profil — dipakai sebagai opsi "Skor N+" di dropdown. */
  threshold: number;
}

const CONTROL =
  "h-8 rounded-md border border-line-strong bg-surface px-2.5 text-xs text-fg transition-colors hover:border-fg focus-visible:border-fg";

/** Toolbar filter yang menulis ke query string (bisa dibagikan / di-bookmark). */
export function FilterBar({ sources, families, total, shown, threshold }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const [search, setSearch] = useState(params.get("search") ?? "");
  const [minScore, setMinScore] = useState(params.get("minScore") ?? "0");

  // Sinkronkan input kalau URL berubah dari luar (mis. tombol reset).
  useEffect(() => {
    setSearch(params.get("search") ?? "");
    setMinScore(params.get("minScore") ?? "0");
  }, [params]);

  const push = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      next.delete("offset");
      next.delete("page");
      startTransition(() => {
        router.push(`/?${next.toString()}`, { scroll: false });
      });
    },
    [params, router],
  );

  const source = params.get("source") ?? "";
  const family = params.get("roleFamily") ?? "";
  const sort = params.get("sort") ?? "recent";
  const onlyPassed = params.get("onlyPassed") === "1";
  const hideApplied = params.get("hideApplied") === "1";
  const appliedOnly = params.get("appliedOnly") === "1";

  const activeFilters = [source, family, params.get("search")].filter(Boolean).length;

  return (
    <div className="sticky top-0 z-20 -mx-4 border-y border-line bg-bg/90 px-4 py-2 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-2">
        {/* Pencarian */}
        <form
          className="relative min-w-[200px] flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            push({ search: search || null });
          }}
        >
          <svg
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden
          >
            <path d="M11.7 10.3a6 6 0 1 0-1.4 1.4l3 3a1 1 0 0 0 1.4-1.4l-3-3ZM2.5 6.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, perusahaan, lokasi…"
            aria-label="Cari lowongan"
            className={clsx(
              CONTROL,
              "w-full py-1.5 pr-2.5 pl-7 placeholder:text-faint",
            )}
          />
        </form>

        {/* Sumber */}
        <Select
          value={source}
          onChange={(v) => push({ source: v || null })}
          options={[{ value: "", label: "Semua sumber" }, ...sources]}
          label="Sumber"
        />

        {/* Role family */}
        <Select
          value={family}
          onChange={(v) => push({ roleFamily: v || null })}
          options={[{ value: "", label: "Semua role" }, ...families]}
          label="Role"
        />

        {/* Ambang skor */}
        <Select
          value={minScore}
          onChange={(v) => {
            setMinScore(v);
            push({ minScore: v });
          }}
          options={[
            { value: "90", label: "Skor 90+" },
            { value: "80", label: "Skor 80+" },
            { value: String(threshold), label: `Skor ${threshold}+` },
            { value: "0", label: "Semua skor" },
          ]}
          label="Ambang"
        />

        {/* Urutan */}
        <Select
          value={sort}
          onChange={(v) => push({ sort: v })}
          options={[
            { value: "recent", label: "Terbaru" },
            { value: "score", label: "Skor tertinggi" },
            { value: "company", label: "Perusahaan" },
          ]}
          label="Urutkan"
        />

        {/* Status lamaran: semua / sembunyikan sudah dilamar / hanya yang sudah dilamar */}
        <Toggle
          active={onlyPassed}
          onClick={() => push({ onlyPassed: onlyPassed ? "0" : null })}
          label="Lolos ambang"
          title="Hanya tampilkan lowongan yang lolos ambang skor"
        />
        <Toggle
          active={hideApplied}
          onClick={() => push({ hideApplied: hideApplied ? null : "1", appliedOnly: null })}
          label="Sembunyi dilamar"
          title="Sembunyikan lowongan yang sudah dilamar"
        />
        <Toggle
          active={appliedOnly}
          onClick={() => push({ appliedOnly: appliedOnly ? null : "1", hideApplied: null })}
          label="Sudah dilamar"
          title="Hanya tampilkan lowongan yang sudah dilamar"
        />

        {activeFilters > 0 && (
          <button
            type="button"
            onClick={() =>
              push({ source: null, roleFamily: null, search: null, verdict: null })
            }
            className={clsx(CONTROL, "text-muted hover:text-fg")}
          >
            Reset ({activeFilters})
          </button>
        )}

        <span
          className={clsx(
            "ml-auto font-mono text-[11px] tabular-nums transition-opacity",
            pending ? "opacity-40" : "opacity-100",
          )}
        >
          <span className="text-fg">{shown}</span>
          <span className="text-faint"> / {total} lowongan</span>
        </span>
      </div>
    </div>
  );
}

/** Tombol pintasan aktif/nonaktif. */
function Toggle({
  active,
  onClick,
  label,
  title,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={clsx(
        CONTROL,
        "font-medium",
        active ? "border-line-strong bg-fg text-bg" : "text-muted hover:text-fg",
      )}
    >
      {label}
    </button>
  );
}

function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  label: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={clsx(CONTROL, "cursor-pointer pr-6 text-muted hover:text-fg")}
      style={{
        appearance: "none",
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 16 16' fill='none' stroke='%238b8b95' stroke-width='1.4'><path d='M4.2 6.2 8 10l3.8-3.8'/></svg>\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 6px center",
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-surface text-fg">
          {o.label}
          {o.count != null ? ` (${o.count})` : ""}
        </option>
      ))}
    </select>
  );
}
