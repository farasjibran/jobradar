/**
 * Orkestrasi crawling: jalankan semua query dari profile.yaml ke semua
 * sumber, normalisasi, filter role, nilai, lalu simpan.
 *
 * Dipakai oleh dua entry point:
 *  - scripts/crawl.ts  (CLI, untuk cron)
 *  - app/api/crawl/route.ts (tombol di UI)
 */

import { join } from "node:path";
import {
  finishCrawlRun,
  startCrawlRun,
  updateCrawlRunProgress,
  deleteJobsOlderThan,
  upsertScoredJobs,
} from "../db";
import { matchRole, scoreJob } from "../scoring";
import type { CandidateProfile, RawJob, ScoredJob } from "../types";
import { RateLimiter } from "./http";
import { crawlJobStreet } from "./jobstreet";
import { crawlGlints } from "./glints";
import { crawlKitaLulus } from "./kitalulus";
import { crawlLinkedIn } from "./linkedin";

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
  topJobs: ScoredJob[];
  errors: string[];
  durationMs: number;
  dryRun: boolean;
}

export interface CrawlOptions {
  /** Hanya ambil, jangan tulis ke database. */
  dryRun?: boolean;
  /** Batasi jumlah query (untuk uji cepat). */
  limitQueries?: number;
  /** Timpa sumber dari profile.yaml. */
  sources?: string[];
  /** Paksa refresh (abaikan cache). */
  noCache?: boolean;
  /**
   * Dicek di antara query/sumber. Kalau true, crawl berhenti mengambil data
   * baru lalu langsung menyimpan apa yang sudah didapat.
   */
  shouldStop?: () => boolean;
  onProgress?: (msg: string) => void;
}

function cutoffTime(days: number): number {
  return Date.now() - days * 86_400_000;
}

/** Tanpa / tidak valid tanggal: tetap dianggap valid (sama seperti sebelumnya). */
function isWithin(postedAt: string | null, cutoffMs: number): boolean {
  if (!postedAt) return true;
  const t = Date.parse(postedAt);
  return Number.isNaN(t) || t >= cutoffMs;
}

/** Jalan-jalan kecil supaya tidak mengirim burst ke host yang sama. */
function dedupeJobs(jobs: RawJob[]): RawJob[] {
  const seen = new Map<string, RawJob>();
  for (const j of jobs) {
    const key = `${j.source}:${j.externalId}`;
    const prev = seen.get(key);
    // Simpan versi dengan deskripsi paling lengkap.
    if (!prev || j.description.length > prev.description.length) {
      seen.set(key, prev ? { ...j, salaryText: j.salaryText ?? prev.salaryText } : j);
    }
  }
  return [...seen.values()];
}

export async function runCrawl(
  profile: CandidateProfile,
  opts: CrawlOptions = {},
): Promise<CrawlSummary> {
  const startedMs = Date.now();
  const progress = opts.onProgress ?? (() => {});
  const cfg = profile.crawl;
  const sources = opts.sources ?? cfg.sources;

  const queries = cfg.queries.slice(0, opts.limitQueries ?? cfg.queries.length);
  const limiter = new RateLimiter(cfg.delay_ms.min, cfg.delay_ms.max);
  const cacheDir = join(process.cwd(), "data", "cache");
  const cacheTtlMs = opts.noCache ? 0 : cfg.cache_ttl_hours * 3600_000;

  const runId = opts.dryRun ? -1 : startCrawlRun(sources, queries.length);
  const errors: string[] = [];
  const bySource: Record<string, number> = {};
  const raw: RawJob[] = [];

  // Counter hidup: crawler memanggil onFetched() tiap kali satu lowongan
  // didapat, dan hasilnya ditulis ke DB maks. sekali per 700 ms supaya UI
  // bisa menampilkan hitungan berjalan tanpa menunggu crawl selesai.
  let lastProgressMs = 0;
  let liveFetched = 0;
  const log = progress;
  const trackProgress = (): void => {
    if (runId <= 0 || Date.now() - lastProgressMs < 700) return;
    lastProgressMs = Date.now();
    updateCrawlRunProgress(runId, liveFetched);
  };
  const onJobFetched = (): void => {
    liveFetched++;
    trackProgress();
  };

  // ---- Gate awal: buang lowongan yang judulnya jelas di luar role ----
  // Ini menghemat banyak request detail.
  const shouldFetchDetail = (job: RawJob): boolean => {
    if (!cfg.require_role_match) return true;
    return matchRole(job.title, profile).family !== null;
  };

  let fetched = 0;

  // KitaLulus: pindai halaman lokasi sekali (tidak per query).
  if (sources.includes("kitalulus")) {
    try {
      const jobs = await crawlKitaLulus({
        limiter,
        cacheDir,
        cacheTtlMs,
        timeoutMs: cfg.request_timeout_ms,
        retries: cfg.max_retries,
        fetchDetails: cfg.fetch_details,
        shouldFetchDetail,
        shouldStop: opts.shouldStop,
        onFetched: onJobFetched,
        onProgress: log,
      });
      raw.push(...jobs);
      // Tidak dihitung ke max_jobs_per_run: jumlahnya dibatasi oleh
      // jumlah halaman lokasi (KITALULUS_LOCATIONS), bukan query.
      bySource.kitalulus = jobs.length;
    } catch (e) {
      const msg = `kitalulus: ${(e as Error).message}`;
      errors.push(msg);
      log(`  ERROR ${msg}`);
    }
  }

  for (const q of queries) {
    if (opts.shouldStop?.()) {
      log("Dihentikan lebih awal — menyimpan lowongan yang sudah didapat.");
      break;
    }
    if (fetched >= cfg.max_jobs_per_run) {
      log(`Batas ${cfg.max_jobs_per_run} lowongan tercapai — berhenti mengambil.`);
      break;
    }

    for (const source of sources) {
      if (opts.shouldStop?.()) break;
      if (source === "kitalulus") continue; // sudah dipindai di atas
      try {
        if (source === "linkedin") {
          const jobs = await crawlLinkedIn(
            { keywords: q.keywords, location: q.location },
            {
              limiter,
              cacheDir,
              cacheTtlMs,
              timeoutMs: cfg.request_timeout_ms,
              retries: cfg.max_retries,
              cookie: process.env.LINKEDIN_COOKIE,
              fetchDetails: cfg.fetch_details,
              pageSize: cfg.page_size,
              maxPages: cfg.max_pages,
              maxAgeDays: cfg.max_age_days,
              shouldFetchDetail,
              shouldStop: opts.shouldStop,
              onFetched: onJobFetched,
              onProgress: log,
            },
          );
          raw.push(...jobs);
          bySource.linkedin = (bySource.linkedin ?? 0) + jobs.length;
          fetched += jobs.length;
        } else if (source === "glints") {
          const jobs = await crawlGlints(
            { keywords: q.keywords, location: q.location },
            {
              limiter,
              delayMin: cfg.delay_ms.min,
              delayMax: cfg.delay_ms.max,
              fetchDetails: cfg.fetch_details,
              shouldFetchDetail,
              shouldStop: opts.shouldStop,
              onFetched: onJobFetched,
              onProgress: log,
            },
          );
          raw.push(...jobs);
          bySource.glints = (bySource.glints ?? 0) + jobs.length;
          fetched += jobs.length;
        } else if (source === "jobstreet") {
          const jobs = await crawlJobStreet(
            { keywords: q.keywords, location: q.location },
            {
              limiter,
              cacheDir,
              cacheTtlMs,
              timeoutMs: cfg.request_timeout_ms,
              retries: cfg.max_retries,
              cookie: process.env.JOBSTREET_COOKIE,
              fetchDetails: cfg.fetch_details,
              pageSize: cfg.page_size,
              maxPages: cfg.max_pages,
              shouldFetchDetail,
              shouldStop: opts.shouldStop,
              onFetched: onJobFetched,
              onProgress: log,
            },
          );
          raw.push(...jobs);
          bySource.jobstreet = (bySource.jobstreet ?? 0) + jobs.length;
          fetched += jobs.length;
        }
      } catch (e) {
        const msg = `${source} / "${q.keywords}" @${q.location}: ${(e as Error).message}`;
        errors.push(msg);
        log(`  ERROR ${msg}`);
      }
    }
  }

  const unique = dedupeJobs(raw);
  log(`\nTotal unik: ${unique.length} lowongan dari ${raw.length} hasil mentah.`);

  // ---- Batasi N hari ke belakang dari hari ini ----
  const cutoffMs = cutoffTime(cfg.max_age_days);
  const recent = unique.filter((j) => isWithin(j.postedAt, cutoffMs));
  log(
    `Disaring ke ${cfg.max_age_days} hari terakhir: ${recent.length} tersisa (${unique.length - recent.length} dibuang karena terlalu lama).`,
  );

  // ---- Nilai semua lowongan ----
  const scored: ScoredJob[] = [];
  let rejectedByRole = 0;
  for (const job of recent) {
    if (cfg.require_role_match && !matchRole(job.title, profile).family) {
      rejectedByRole++;
      continue;
    }
    scored.push(scoreJob(job, profile));
  }
  log(
    `Dibuang karena judul di luar role: ${rejectedByRole}. Dinilai: ${scored.length}.`,
  );

  const passedJobs = scored.filter((s) => s.passed);
  passedJobs.sort((a, b) => b.total - a.total);

  log(
    `Lolos ambang ${profile.scoring.threshold}: ${passedJobs.length} dari ${scored.length}.`,
  );

  let inserted = 0;
  let updated = 0;
  if (!opts.dryRun && scored.length) {
    const res = upsertScoredJobs(scored);
    inserted = res.inserted;
    updated = res.updated;
    log(`Database: ${inserted} baru, ${updated} diperbarui.`);
  }

  // ---- Bersihkan DB: hapus lowongan yang sudah di luar window ----
  if (!opts.dryRun) {
    const removed = deleteJobsOlderThan(cutoffMs);
    if (removed) log(`Database: ${removed} lowongan lama dihapus.`);
  }

  const durationMs = Date.now() - startedMs;
  const discardedOld = unique.length - recent.length;
  const rejected = scored.length - passedJobs.length;
  const saved = opts.dryRun ? 0 : inserted + updated;
  const notSaved = unique.length - scored.length;
  if (!opts.dryRun && runId > 0) {
    finishCrawlRun(runId, {
      fetched: unique.length,
      newJobs: inserted,
      updatedJobs: updated,
      passedJobs: passedJobs.length,
      rejected,
      rawTotal: raw.length,
      uniqueJobs: unique.length,
      discardedOld,
      discardedRole: rejectedByRole,
      scoredJobs: scored.length,
      savedJobs: saved,
      notSaved,
      bySource,
      errors,
      startedAtMs: startedMs,
    });
  }

  return {
    runId,
    fetched: unique.length,
    inserted,
    updated,
    passed: passedJobs.length,
    rejected,
    rawTotal: raw.length,
    unique: unique.length,
    discardedOld,
    discardedRole: rejectedByRole,
    scored: scored.length,
    saved,
    notSaved,
    bySource,
    topJobs: passedJobs.slice(0, 10),
    errors,
    durationMs,
    dryRun: !!opts.dryRun,
  };
}

export { dedupeJobs };
