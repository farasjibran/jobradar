import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplyButton } from "@/components/ApplyButton";
import { ScoreBar } from "@/components/ScoreBar";
import { ScoreRing } from "@/components/ScoreRing";
import { getJob } from "@/lib/db";
import { loadProfile } from "@/lib/profile";
import { COMPONENT_META, rupiah, SOURCE_META, timeAgo, VERDICT_META } from "@/lib/ui";
import type { ComponentScore } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  try {
    const job = getJob(decodeURIComponent(id));
    if (job) return { title: `${job.title} — ${job.totalScore}/100 | JobRadar` };
  } catch {
    // Abaikan; pakai judul default.
  }
  return { title: "Detail lowongan | JobRadar" };
}

export default async function JobDetail({ params }: Props) {
  const { id } = await params;

  let job: ReturnType<typeof getJob> = null;
  try {
    job = getJob(decodeURIComponent(id));
  } catch {
    job = null;
  }
  if (!job) notFound();

  const profile = await loadProfile();
  const threshold = profile.scoring.threshold;
  const verdict = VERDICT_META[job.verdict] ?? VERDICT_META.weak;
  const source = SOURCE_META[job.source] ?? SOURCE_META.manual;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24">
      {/* ---------------- Kembali ---------------- */}
      <div className="pt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-fg"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M10.5 3.5 6 8l4.5 4.5" />
          </svg>
          Kembali ke daftar
        </Link>
      </div>

      {/* ---------------- Header ---------------- */}
      <header className="mt-5 flex flex-wrap items-start gap-6 border-b border-line pb-6">
        <ScoreRing score={job.totalScore} size={96} stroke={7} threshold={threshold} showScale />

        <div className="min-w-[240px] flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`text-[11px] font-medium ${verdict.text}`}>{verdict.label}</span>
            {job.applied && (
              <span className="font-mono text-[10px] tracking-wide text-pass uppercase">
                Sudah dilamar
              </span>
            )}
            <span className="text-[11px] text-faint">{source.label}</span>
            {job.roleLabel && <span className="text-[11px] text-faint">{job.roleLabel}</span>}
          </div>

          <h1 className="mt-2 text-xl leading-snug font-semibold text-fg">{job.title}</h1>
          <p className="mt-1 text-sm text-muted">{job.company || "—"}</p>

          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-3">
            <Meta label="Lokasi" value={job.location || "—"} />
            <Meta label="Sistem kerja" value={job.workMode || "—"} />
            <Meta label="Gaji" value={job.salaryText || "Tidak dicantumkan"} />
            <Meta label="Tipe" value={job.employmentType || "—"} />
            <Meta label="Diposting" value={timeAgo(job.postedAt)} />
            <Meta label="Ditemukan" value={timeAgo(job.firstSeenAt)} />
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-fg px-3 text-xs font-medium text-bg transition-opacity hover:opacity-90"
            >
              Buka lowongan asli
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M6 3h7v7M13 3 6.5 9.5" />
              </svg>
            </a>
            <ApplyButton id={job.id} initialApplied={job.applied} />
          </div>
        </div>
      </header>

      {/* ---------------- Rincian skor ---------------- */}
      <section className="mt-8">
        <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
          Rincian skor
        </h2>
        <div className="mt-3 rounded-lg border border-line bg-surface p-5">
          {job.components.map((c) => (
            <ScoreBar key={c.key} component={c} showReasons />
          ))}
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <span className="text-xs font-medium text-fg">Total</span>
            <span className="font-mono text-sm font-medium text-fg tabular-nums">
              {job.totalScore}
              <span className="text-faint">/100</span>
              <span className="ml-2 text-[10px] font-normal text-faint">
                ambang {threshold}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* ---------------- Penjelasan tiap komponen ---------------- */}
      <section className="mt-8">
        <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
          Kenapa skornya begitu
        </h2>
        <div className="mt-3 space-y-3">
          {job.components.map((c) => (
            <ComponentDetail key={c.key} component={c} />
          ))}
        </div>
      </section>

      {/* ---------------- Skill ---------------- */}
      {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
        <section className="mt-8">
          <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
            Skill
          </h2>
          <div className="mt-3 rounded-lg border border-line bg-surface p-5">
            {job.matchedSkills.length > 0 && (
              <>
                <div className="text-[10px] tracking-[0.06em] text-faint uppercase">
                  Cocok dengan profil kamu ({job.matchedSkills.length})
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1 text-xs">
                  {job.matchedSkills.map((s, i) => (
                    <span key={s} className="text-pass">
                      {i > 0 && <span className="mr-2 text-faint">·</span>}
                      {s}
                    </span>
                  ))}
                </div>
              </>
            )}
            {job.missingSkills.length > 0 && (
              <>
                <div className="mt-5 text-[10px] tracking-[0.06em] text-faint uppercase">
                  Diminta, belum ada di profil ({job.missingSkills.length})
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1 text-xs text-faint">
                  {job.missingSkills.map((s, i) => (
                    <span key={s} className="line-through decoration-faint">
                      {i > 0 && <span className="mr-2 no-underline">·</span>}
                      {s}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-faint">
                  Skill yang sering muncul di lowongan lolos filter bisa jadi prioritas belajar.
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {/* ---------------- Deskripsi asli ---------------- */}
      {job.description && (
        <section className="mt-8">
          <h2 className="text-[10px] font-medium tracking-[0.08em] text-faint uppercase">
            Deskripsi lowongan
          </h2>
          <div className="mt-3 max-h-[520px] overflow-y-auto rounded-lg border border-line bg-surface p-5">
            <pre className="font-sans text-xs leading-relaxed whitespace-pre-wrap text-muted">
              {job.description}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] tracking-[0.06em] text-faint uppercase">{label}</dt>
      <dd className="truncate text-fg">{value}</dd>
    </div>
  );
}

/** Kartu penjelasan satu komponen: rumus + angka mentah. */
function ComponentDetail({ component }: { component: ComponentScore }) {
  const meta = COMPONENT_META[component.key];
  const explanations = (component.detail.explanation as string[]) ?? [];

  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={`text-xs font-medium ${meta?.color ?? "text-fg"}`}>
          {component.label}
        </h3>
        <span className="font-mono text-xs tabular-nums">
          {component.assessed ? (
            <>
              <span className="text-fg">{component.score}</span>
              <span className="text-faint">/{component.max}</span>
            </>
          ) : (
            <span className="text-faint">tidak dinilai</span>
          )}
        </span>
      </div>
      {meta?.hint && <p className="mt-1 text-[11px] text-faint">{meta.hint}</p>}

      {!component.assessed ? (
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
          Lowongan ini tidak memberikan data untuk komponen tersebut, jadi bobotnya
          dialihkan ke komponen lain dan komponen ini tidak mempengaruhi skor.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-1">
          {explanations.map((e, i) => (
            <li key={i} className="flex gap-2 text-[11px] leading-relaxed text-muted">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-faint" />
              {e}
            </li>
          ))}
        </ul>
      )}

      <RawDetail component={component} />
    </div>
  );
}

/** Tabel angka mentah — untuk yang mau memverifikasi sendiri. */
function RawDetail({ component }: { component: ComponentScore }) {
  const rows: [string, string][] = [];

  const push = (label: string, value: unknown) => {
    if (value == null || value === "") return;
    if (Array.isArray(value)) {
      if (!value.length) return;
      rows.push([label, value.join(", ")]);
    } else {
      rows.push([label, String(value)]);
    }
  };

  const d = component.detail;
  switch (component.key) {
    case "skills":
      push("rasio", d.ratio);
      push("cakupan semua skill", d.coverage);
      push("cakupan skill wajib", d.required_coverage);
      break;
    case "seniority":
      push("level terdeteksi", d.detected_level);
      push("tahun diminta", d.required_years);
      push("tahun kamu", d.my_years);
      push("pengali tahun", d.years_penalty);
      push("tuntutan kepemimpinan", d.leadership_expected);
      break;
    case "domain":
      push("industri terdeteksi", d.detected);
      push("cocok", d.matched);
      push("bertetangga", d.adjacent);
      push("industri kamu", d.my_domains);
      break;
    case "practical":
      push("lokasi terbaca", d.location_detected);
      push("tingkat lokasi", d.location_tier);
      push("skor lokasi", d.location_score);
      push("sistem kerja", d.work_mode);
      push("skor sistem kerja", d.work_mode_score);
      push("gaji terbaca", d.salary_raw_text);
      push("gaji min (bulanan)", d.salary_min != null ? rupiah(Number(d.salary_min)) : null);
      push("gaji max (bulanan)", d.salary_max != null ? rupiah(Number(d.salary_max)) : null);
      push("dikonversi", d.salary_normalized);
      push("skor gaji", d.salary_score);
      break;
  }

  if (!rows.length) return null;

  return (
    <details className="group mt-4">
      <summary className="cursor-pointer list-none text-[10px] text-faint transition-colors select-none hover:text-muted">
        <span className="inline-flex items-center gap-1">
          <svg
            className="transition-transform group-open:rotate-90"
            width="8"
            height="8"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden
          >
            <path d="M5 3l6 5-6 5z" />
          </svg>
          angka mentah
        </span>
      </summary>
      <dl className="mt-2.5 space-y-1 font-mono text-[10px]">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(120px,auto)_1fr] gap-3">
            <dt className="text-faint">{k}</dt>
            <dd className="break-words text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
