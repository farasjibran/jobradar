import Link from "next/link";
import { clsx } from "@/lib/clsx";
import type { JobRecord } from "@/lib/db";
import { SOURCE_META, timeAgo, VERDICT_META } from "@/lib/ui";
import { ScoreBar } from "./ScoreBar";
import { ScoreRing } from "./ScoreRing";

interface Props {
  job: JobRecord;
  rank?: number;
  /** Ambang kelulusan; menentukan warna cincin skor. */
  threshold: number;
}

export function JobCard({ job, rank, threshold }: Props) {
  const verdict = VERDICT_META[job.verdict] ?? VERDICT_META.weak;
  const source = SOURCE_META[job.source] ?? SOURCE_META.manual;
  const applied = job.applied === true;

  return (
    <article
      className={clsx(
        "jr-enter group relative border-b border-line px-1 py-4 transition-colors",
        applied ? "bg-sunken" : "hover:bg-sunken",
      )}
    >
      <div className="flex gap-5">
        {/* Kolom skor */}
        <div className="flex w-16 shrink-0 flex-col items-center gap-2">
          <ScoreRing score={job.totalScore} size={56} stroke={5} threshold={threshold} showScale />
          {rank != null && (
            <span className="font-mono text-[10px] text-faint tabular-nums">#{rank}</span>
          )}
        </div>

        {/* Isi */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-medium text-fg">
                <Link href={`/jobs/${encodeURIComponent(job.id)}`}>
                  {/* Link meluas supaya seluruh baris bisa diklik */}
                  <span className="absolute inset-0 z-0" aria-hidden />
                  {job.title}
                </Link>
              </h3>
              <p className="mt-0.5 truncate text-xs text-muted">
                {job.company || "—"}
                <span className="text-faint"> · {source.label}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {applied && (
                <span className="border border-pass/40 bg-pass-wash px-1.5 py-px font-mono text-[10px] tracking-wide text-pass uppercase">
                  Dilamar
                </span>
              )}
              <span className={clsx("text-[11px] font-medium", verdict.text)}>
                {verdict.label}
              </span>
            </div>
          </div>

          {/* Meta baris */}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
                <path d="M8 1.5a5 5 0 0 0-5 5c0 3.5 5 8 5 8s5-4.5 5-8a5 5 0 0 0-5-5Zm0 6.75A1.75 1.75 0 1 1 8 4.75a1.75 1.75 0 0 1 0 3.5Z" />
              </svg>
              {job.location || "Lokasi tidak disebut"}
            </span>
            {job.workMode && <span className="text-faint">{job.workMode}</span>}
            {job.salaryText ? (
              <span className="font-medium text-fg">{job.salaryText}</span>
            ) : (
              <span className="text-faint">Gaji tidak dicantumkan</span>
            )}
            {job.postedAt && <span className="text-faint">{timeAgo(job.postedAt)}</span>}
            {job.roleLabel && <span className="text-faint">{job.roleLabel}</span>}
          </div>

          {/* Breakdown 4 komponen */}
          <div className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
            {job.components.map((c) => (
              <ScoreBar key={c.key} component={c} compact />
            ))}
          </div>

          {/* Skill cocok / kurang */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
            {job.matchedSkills.slice(0, 8).map((s, i) => (
              <span key={s} className="text-pass">
                {i > 0 && <span className="mr-1.5 text-faint">·</span>}
                {s}
              </span>
            ))}
            {job.matchedSkills.length > 8 && (
              <span className="text-faint">+{job.matchedSkills.length - 8} skill lain</span>
            )}
            {job.missingSkills.length > 0 && (
              <span className="text-faint">
                <span className="mr-1.5 text-faint">·</span>
                <span className="line-through decoration-faint">
                  {job.missingSkills.slice(0, 4).join(", ")}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
