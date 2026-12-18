import { sourceLabel } from "@/lib/ui";

export interface CrawlSummary {
  runId: number;
  fetched: number;
  inserted: number;
  updated: number;
  passed: number;
  rejected: number;
  rawTotal: number;
  unique: number;
  discardedOld: number;
  discardedRole: number;
  scored: number;
  saved: number;
  notSaved: number;
  bySource: Record<string, number>;
  durationMs: number;
  errors: string[];
}

/** Isi modal setelah crawl selesai: statistik funnel dan rincian per sumber. */
export function CrawlResult({
  summary,
  elapsedMs,
  onClose,
}: {
  summary: CrawlSummary;
  elapsedMs: number;
  onClose: () => void;
}) {
  return (
    <>
      <p className="text-sm font-medium text-fg">Crawl selesai</p>
      <p className="mt-1 text-xs text-muted">
        {(elapsedMs / 1000).toFixed(0)} detik — {summary.unique.toLocaleString("id-ID")}{" "}
        lowongan didapat
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-md border border-line bg-sunken px-3 py-2">
          <p className="text-[11px] text-muted">Baru</p>
          <p className="font-mono text-xl font-medium text-fg tabular-nums">
            {summary.inserted.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-md border border-line bg-sunken px-3 py-2">
          <p className="text-[11px] text-muted">Sesuai filter</p>
          <p className="font-mono text-xl font-medium text-pass tabular-nums">
            {summary.passed.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-md border border-line bg-sunken px-3 py-2">
          <p className="text-[11px] text-muted">Disimpan</p>
          <p className="font-mono text-xl font-medium text-fg tabular-nums">
            {summary.saved.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-md border border-line bg-sunken px-3 py-2">
          <p className="text-[11px] text-muted">Tidak disimpan</p>
          <p className="font-mono text-xl font-medium text-warn tabular-nums">
            {summary.notSaved.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      <dl className="mt-3 space-y-1 border-t border-line pt-3 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Diperbarui</dt>
          <dd className="font-mono text-fg tabular-nums">{summary.updated}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Dibuang (terlalu lama)</dt>
          <dd className="font-mono text-fg tabular-nums">{summary.discardedOld}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Dibuang (di luar role)</dt>
          <dd className="font-mono text-fg tabular-nums">{summary.discardedRole}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Tidak lolos ambang</dt>
          <dd className="font-mono text-fg tabular-nums">{summary.rejected}</dd>
        </div>
        {Object.entries(summary.bySource).map(([source, count]) => (
          <div key={source} className="flex justify-between gap-3">
            <dt className="text-muted">{sourceLabel(source)}</dt>
            <dd className="font-mono text-fg tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>

      {summary.errors.length > 0 && (
        <p className="mt-3 text-xs text-warn">
          {summary.errors.length} error (lihat data/crawl.log)
        </p>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-4 h-8 w-full rounded-md bg-fg text-xs font-medium text-bg hover:opacity-90"
      >
        Tutup
      </button>
    </>
  );
}
