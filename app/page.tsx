import { Suspense } from "react";
import { CrawlButton } from "@/components/CrawlButton";
import { FilterBar } from "@/components/FilterBar";
import { JobCard } from "@/components/JobCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getStats, listJobs, countJobs, type ListFilters } from "@/lib/db";
import { loadProfile } from "@/lib/profile";
import { nf, timeAgo } from "@/lib/ui";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function one(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v ?? undefined;
}

export default async function Home({ searchParams }: Props) {
  const sp = await searchParams;

  const profile = await loadProfile();
  const threshold = profile.scoring.threshold;

  const minScoreParam = one(sp.minScore);
  const minScore = minScoreParam != null && minScoreParam !== "" ? Number(minScoreParam) : 0;
  const onlyPassed = one(sp.onlyPassed) === "1";
  const hideApplied = one(sp.hideApplied) === "1";
  const appliedOnly = one(sp.appliedOnly) === "1";

  const page = Math.max(1, Number(one(sp.page)) || 1);
  const PAGE_SIZE = 10;

  const filters: ListFilters = {
    minScore: Number.isFinite(minScore) ? minScore : 0,
    onlyPassed,
    hideApplied,
    appliedOnly,
    source: one(sp.source),
    roleFamily: one(sp.roleFamily),
    verdict: one(sp.verdict),
    search: one(sp.search),
    sort: (one(sp.sort) as ListFilters["sort"]) ?? "recent",
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  };

  let jobs: Awaited<ReturnType<typeof listJobs>> = [];
  let stats: Awaited<ReturnType<typeof getStats>> | null = null;
  let filteredTotal = 0;
  let dbError: string | null = null;

  try {
    jobs = listJobs(filters);
    filteredTotal = countJobs(filters);
    stats = getStats(threshold);
  } catch (e) {
    dbError = e instanceof Error ? e.message : "Gagal membaca database";
  }
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));

  /** Link ke halaman lain, pertahankan filter aktif. */
  function pageHref(p: number): string {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (k === "page") continue;
      if (typeof v === "string") q.set(k, v);
      else if (Array.isArray(v) && v[0]) q.set(k, v[0]);
    }
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/?${s}` : "/";
  }

  const total = stats?.total ?? 0;
  const passed = stats?.passed ?? 0;
  const applied = stats?.applied ?? 0;

  const avgScore =
    stats && stats.bySource.length
      ? stats.bySource.reduce((s, x) => s + x.avg * x.count, 0) /
        Math.max(1, stats.bySource.reduce((s, x) => s + x.count, 0))
      : null;

  // Opsi filter dibangun dari data yang ada, bukan hardcode.
  const sourceOptions = (stats?.bySource ?? []).map((s) => ({
    value: s.source,
    label:
      s.source === "linkedin"
        ? "LinkedIn"
        : s.source === "jobstreet"
          ? "JobStreet"
          : s.source === "kitalulus"
            ? "KitaLulus"
            : s.source === "glints"
              ? "Glints"
              : s.source,
    count: s.count,
  }));
  const familyOptions = (stats?.byFamily ?? [])
    .filter((f) => f.family !== "lainnya")
    .map((f) => ({ value: f.family, label: f.label, count: f.count }));

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24">
      {/* ---------------- Masthead ---------------- */}
      <header className="flex flex-wrap items-start justify-between gap-4 pt-8 pb-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">JobRadar</h1>
          <p className="mt-1 text-xs text-muted">
            Lowongan dari LinkedIn &amp; JobStreet, dinilai 0–100.{" "}
            <span className="text-fg">
              Lolos ambang ≥ {threshold}: {passed}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <CrawlButton sources={profile.crawl.sources} />
        </div>
      </header>

      {/* ---------------- Ringkasan angka ---------------- */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
        <Stat label="Terkumpul" value={nf(total)} />
        <Stat label={`Lolos ≥ ${threshold}`} value={nf(passed)} accent />
        <Stat label="Sudah dilamar" value={nf(applied)} />
        <Stat
          label="Rata-rata skor"
          value={avgScore != null ? avgScore.toFixed(1) : "—"}
          note={stats?.lastRun ? `crawl ${timeAgo(stats.lastRun.startedAt)}` : "belum pernah crawl"}
        />
      </section>

      {/* ---------------- Distribusi skor ---------------- */}
      {stats && total > 0 && (
        <div className="mt-6">
          <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
            Distribusi skor
          </h2>
          <div className="mt-2 flex items-end gap-1.5">
            {stats.scoreBuckets.map((b) => {
              const max = Math.max(...stats!.scoreBuckets.map((x) => x.count), 1);
              const h = Math.max(2, (b.count / max) * 40);
              // Sorot hanya rentang yang benar-benar di atas ambang profil.
              const passing = b.lo >= threshold;
              return (
                <div key={b.range} className="group flex-1" title={`${b.range}: ${b.count} lowongan`}>
                  <div
                    className={
                      passing
                        ? "rounded-t-sm bg-pass transition-colors group-hover:bg-pass/75"
                        : "rounded-t-sm bg-line-strong transition-colors group-hover:bg-faint"
                    }
                    style={{ height: `${h}px` }}
                  />
                  <div className="mt-1.5 font-mono text-[9px] text-faint tabular-nums">
                    {b.range}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- Filter ---------------- */}
      <div className="mt-8">
        <Suspense fallback={<div className="h-12" />}>
          <FilterBar
            sources={sourceOptions}
            families={familyOptions}
            total={total}
            shown={filteredTotal}
            threshold={threshold}
          />
        </Suspense>
      </div>

      {/* ---------------- Hasil ---------------- */}
      <div className="mt-2">
        {dbError && (
          <Notice tone="error" title="Database belum siap">
            {dbError}
            <br />
            Jalankan <code className="text-fg">bun run crawl</code> dulu untuk mengisi data.
          </Notice>
        )}

        {!dbError && jobs.length === 0 && (
          <Notice tone="empty" title="Belum ada lowongan yang lolos filter">
            {total === 0 ? (
              <>
                Database masih kosong. Jalankan{" "}
                <code className="text-fg">bun run crawl</code> di terminal, atau klik
                &ldquo;Ambil lowongan&rdquo; di atas.
              </>
            ) : (
              <>
                {total} lowongan sudah terkumpul, tapi tidak ada yang memenuhi filter saat ini.
                Coba turunkan ambang skor atau reset filter.
              </>
            )}
          </Notice>
        )}

        {jobs.map((job, i) => (
          <JobCard key={job.id} job={job} rank={i + 1} threshold={threshold} />
        ))}
      </div>

      {jobs.length > 0 && (
        <div className="mt-10 flex flex-col items-center gap-3">
          <p className="text-[11px] text-faint">
            Halaman {page} dari {totalPages} — {nf(filteredTotal)} lowongan cocok, 10 per halaman.
          </p>
          {totalPages > 1 && (
            // Grid 3 kolom: slot kiri dan kanan selalu ada biar cluster
            // angka tetap di tengah - bahkan kalau "Sebelumnya" tidak ada
            // (halaman 1) atau "Berikutnya" tidak ada (halaman terakhir).
            <nav
              className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1"
              aria-label="Paginasi"
            >
              <div className="flex justify-start">
                {page > 1 && (
                  <a
                    href={pageHref(page - 1)}
                    className="inline-flex h-7 items-center justify-center rounded-md border border-line px-2.5 text-xs text-muted hover:border-line-strong hover:text-fg"
                  >
                    ← Sebelumnya
                  </a>
                )}
              </div>

              <div className="flex items-center justify-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .map((p, i, arr) => (
                    <span key={p} className="flex items-center gap-1">
                      {i > 0 && arr[i - 1] !== p - 1 && <span className="px-1 text-faint">…</span>}
                      <a
                        href={pageHref(p)}
                        aria-current={p === page ? "page" : undefined}
                        className={
                          p === page
                            ? "inline-flex h-7 items-center justify-center rounded-md bg-fg px-2.5 text-xs font-medium text-bg"
                            : "inline-flex h-7 items-center justify-center rounded-md border border-line px-2.5 text-xs text-muted hover:border-line-strong hover:text-fg"
                        }
                      >
                        {p}
                      </a>
                    </span>
                  ))}
              </div>

              <div className="flex justify-end">
                {page < totalPages && (
                  <a
                    href={pageHref(page + 1)}
                    className="inline-flex h-7 items-center justify-center rounded-md border border-line px-2.5 text-xs text-muted hover:border-line-strong hover:text-fg"
                  >
                    Berikutnya →
                  </a>
                )}
              </div>
            </nav>
          )}
        </div>
      )}

      {/* ---------------- Kaki: info bobot ---------------- */}
      <footer className="mt-14 border-t border-line pt-6">
        <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
          Cara skor dihitung
        </h2>
        <div className="mt-3 grid gap-2 text-[11px] text-muted sm:grid-cols-2">
          <Weight label="Skills overlap" value={profile.scoring.weights.skills} note="hal pertama yang dicek hiring manager" />
          <Weight label="Seniority fit" value={profile.scoring.weights.seniority} note="menjaga dari penolakan satu baris" />
          <Weight label="Domain fit" value={profile.scoring.weights.domain} note="judul sama, industri beda ≠ pekerjaan sama" />
          <Weight label="Practical fit" value={profile.scoring.weights.practical} note="lokasi, remote, gaji" />
        </div>
        <p className="mt-4 max-w-[68ch] text-[11px] leading-relaxed text-faint">
          Kalau lowongan tidak mencantumkan data untuk sebuah komponen (mis. gaji tidak
          disebutkan), komponen itu ditandai &ldquo;tidak dinilai&rdquo; dan bobotnya
          dialihkan ke komponen lain — supaya data yang hilang tidak dihitung sebagai
          nilai buruk.
        </p>
      </footer>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
  note,
}: {
  label: string;
  value: string;
  accent?: boolean;
  note?: string;
}) {
  return (
    <div className="bg-surface px-4 py-3">
      <div className="text-[10px] tracking-[0.06em] text-faint uppercase">{label}</div>
      <div
        className={`mt-1 font-mono text-xl font-medium tabular-nums ${
          accent ? "text-pass" : "text-fg"
        }`}
      >
        {value}
      </div>
      {note && <div className="mt-0.5 text-[10px] text-faint">{note}</div>}
    </div>
  );
}

function Weight({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-7 shrink-0 font-mono text-xs font-medium text-fg tabular-nums">{value}</span>
      <span className="text-fg">{label}</span>
      <span className="text-faint">— {note}</span>
    </div>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: "error" | "empty";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={
        tone === "error"
          ? "rounded-lg border border-danger/30 bg-danger-wash p-5"
          : "rounded-lg border border-line bg-surface p-10 text-center"
      }
    >
      <h3 className={tone === "error" ? "text-sm font-medium text-danger" : "text-sm font-medium text-fg"}>
        {title}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{children}</p>
    </div>
  );
}
