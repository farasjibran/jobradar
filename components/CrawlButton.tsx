"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clsx } from "@/lib/clsx";

interface Summary {
  runId: number;
  fetched: number;
  inserted: number;
  updated: number;
  passed: number;
  rejected: number;
  bySource: Record<string, number>;
  durationMs: number;
  errors: string[];
}

const SOURCE_LABELS: Record<string, string> = {
  linkedin: "LinkedIn",
  jobstreet: "JobStreet",
  kitalulus: "KitaLulus",
  glints: "Glints",
};

function sourceLabel(s: string): string {
  return SOURCE_LABELS[s] ?? s;
}

/** Tombol untuk menjalankan crawl dari UI. */
export function CrawlButton({
  sources,
  className,
}: {
  sources: string[];
  className?: string;
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(sources);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [fetched, setFetched] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const allSelected = selected.length === sources.length;

  // Escape menutup modal; scroll halaman dikunci selama modal terbuka.
  const modalOpenAny = pickerOpen || modalOpen;
  useEffect(() => {
    if (!modalOpenAny) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPickerOpen(false);
        setModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [modalOpenAny]);

  // Jam berjalan selama crawl berlangsung.
  useEffect(() => {
    if (!startedAt || !running) return;
    const t = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(t);
  }, [startedAt, running]);

  /** Poll GET /api/crawl sampai crawl selesai, lalu isi summary. */
  async function watchCrawl() {
    const deadline = Date.now() + 25 * 60_000;
    for (;;) {
      await new Promise((r) => setTimeout(r, 3000));
      const st = await fetch("/api/crawl").then((r) => r.json()).catch(() => null);
      if (st?.lastRun) setFetched(st.lastRun.fetched ?? 0);
      if (st && st.running === false) {
        const lr = st.lastRun;
        if (lr) {
          setSummary({
            runId: lr.id,
            fetched: lr.fetched,
            inserted: lr.newJobs,
            updated: lr.updatedJobs,
            passed: lr.passedJobs,
            rejected: lr.rejected,
            bySource: {},
            durationMs: lr.durationMs ?? 0,
            errors: lr.errors ?? [],
          });
          if (lr.durationMs) setElapsed(lr.durationMs);
        }
        return;
      }
      if (Date.now() > deadline) throw new Error("Crawl terlalu lama — cek data/crawl.log");
    }
  }

  // Saat halaman dimuat (mis. setelah refresh), kalau ada crawl berjalan
  // di server, tampilkan lagi modal progresnya.
  useEffect(() => {
    fetch("/api/crawl")
      .then((r) => r.json())
      .then(async (st) => {
        if (st?.running) {
          setRunning(true);
          setModalOpen(true);
          const t0 = st.lastRun?.startedAt ? Date.parse(st.lastRun.startedAt) : Date.now();
          setStartedAt(t0);
          setElapsed(Date.now() - t0);
          setFetched(st.lastRun?.fetched ?? 0);
          try {
            await watchCrawl();
            router.refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Crawl gagal");
          } finally {
            setRunning(false);
          }
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleSource(s: string) {
    setSelected((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  /** Minta crawler berhenti; lowongan yang sudah didapat tetap disimpan. */
  async function stopCrawl() {
    setStopping(true);
    try {
      await fetch("/api/crawl", { method: "DELETE" });
    } catch {
      // Abaikan — polling di watchCrawl tetap memantau sampai prosesnya berhenti.
    }
  }

  async function run() {
    if (selected.length === 0) return;
    setPickerOpen(false);
    setRunning(true);
    setError(null);
    setSummary(null);
    setStartedAt(Date.now());
    setElapsed(0);
    setFetched(0);
    setStopping(false);
    setModalOpen(true);
    try {
      const res = await fetch("/api/crawl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: selected.join(","),
          // Batasi query supaya tombol ini tidak menggantung terlalu lama.
          // Crawl penuh sebaiknya lewat `bun run crawl` (cron).
          limit: 2,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      // Crawl berjalan di proses terpisah — poll status sampai selesai.
      await watchCrawl();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Crawl gagal");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className={clsx("flex flex-col items-end gap-2", className)}>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        disabled={running}
        className={clsx(
          "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
          running
            ? "cursor-wait border-line bg-sunken text-faint"
            : "border-fg bg-fg text-bg hover:opacity-90",
        )}
      >
        {running ? (
          <>
            <svg className="jr-spin" width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden>
              <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" opacity=".25" />
              <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Mengambil…
          </>
        ) : (
          <>
            <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <path d="M8 2a6 6 0 1 0 6 6h-2a4 4 0 1 1-1.2-2.8L9 7h5V2l-1.5 1.5A6 6 0 0 0 8 2Z" />
            </svg>
            Ambil lowongan
          </>
        )}
      </button>

      {/* Modal pilih portal */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="picker-title"
          onClick={() => setPickerOpen(false)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-lg border border-line bg-surface shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
              <div>
                <h2 id="picker-title" className="text-sm font-medium text-fg">
                  Ambil dari portal mana?
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Pilih satu atau lebih. Tiap portal menambah waktu crawl.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(allSelected ? [] : sources)}
                className="shrink-0 text-xs text-muted hover:text-fg"
              >
                {allSelected ? "Kosongkan" : "Pilih semua"}
              </button>
            </div>

            <ul className="py-1">
              {sources.map((s) => (
                <li key={s}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-4 py-2 text-sm text-fg hover:bg-sunken">
                    <input
                      type="checkbox"
                      checked={selected.includes(s)}
                      onChange={() => toggleSource(s)}
                      className="size-3.5 cursor-pointer accent-current"
                    />
                    {sourceLabel(s)}
                  </label>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="h-8 rounded-md border border-line px-3 text-xs text-muted hover:bg-sunken hover:text-fg"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={run}
                disabled={selected.length === 0}
                className="h-8 rounded-md bg-fg px-3 text-xs font-medium text-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Mulai ambil{selected.length ? ` (${selected.length})` : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal progres crawl */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-[320px] rounded-lg border border-line bg-surface px-6 py-5 shadow-xl">
            {running ? (
              <>
                <p className="text-sm font-medium text-fg">
                  {stopping ? "Menyelesaikan…" : "Mengambil lowongan…"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {stopping
                    ? "Berhenti mengambil data baru, menyimpan yang sudah didapat"
                    : `Berjalan ${Math.floor(elapsed / 1000)} detik — aman walau tab di-refresh`}
                </p>
                <p className="mt-4 font-mono text-3xl font-medium text-fg tabular-nums">
                  {fetched.toLocaleString("id-ID")}
                </p>
                <p className="text-xs text-muted">lowongan terkumpul</p>
                <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-line">
                  <div className="jr-sweep h-full w-1/3 rounded-full bg-fg" />
                </div>
                <button
                  type="button"
                  onClick={stopCrawl}
                  disabled={stopping}
                  className="mt-4 h-8 w-full rounded-md border border-line-strong text-xs font-medium text-fg transition-colors hover:bg-sunken disabled:cursor-wait disabled:opacity-50"
                >
                  {stopping ? "Menyelesaikan…" : "Selesaikan sekarang"}
                </button>
              </>
            ) : summary ? (
              <>
                <p className="text-sm font-medium text-fg">Crawl selesai</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {(elapsed / 1000).toFixed(0)} detik — diambil {summary.fetched}, baru{" "}
                  {summary.inserted}, diperbarui {summary.updated},{" "}
                  <span className="text-pass">lolos filter {summary.passed}</span>
                  {summary.errors.length > 0 && (
                    <span className="block text-warn">
                      {summary.errors.length} error (lihat data/crawl.log)
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="mt-4 h-8 w-full rounded-md bg-fg text-xs font-medium text-bg hover:opacity-90"
                >
                  Tutup
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-fg">Crawl gagal</p>
                <p className="mt-1 text-xs text-danger">{error}</p>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="mt-4 h-8 w-full rounded-md border border-line text-xs text-muted hover:bg-sunken hover:text-fg"
                >
                  Tutup
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
