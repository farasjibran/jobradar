import { clsx } from "@/lib/clsx";
import { COMPONENT_META } from "@/lib/ui";
import type { ComponentScore } from "@/lib/types";

interface Props {
  component: ComponentScore;
  /** Tampilkan alasan plus/minus. */
  showReasons?: boolean;
  compact?: boolean;
}

/** Satu baris komponen skor dengan bar proporsional. */
export function ScoreBar({ component, showReasons = false, compact = false }: Props) {
  const meta = COMPONENT_META[component.key];

  const pct = component.max > 0 ? (component.score / component.max) * 100 : 0;

  return (
    <div className={clsx(compact ? "py-1" : "py-2")}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className={clsx("text-xs font-medium", meta?.color ?? "text-fg")}>
            {compact ? (meta?.short ?? component.label) : (meta?.label ?? component.label)}
          </span>
          {!component.assessed && (
            <span
              className="rounded-xs border border-line px-1.5 py-px text-[9px] font-medium tracking-wide text-faint uppercase"
              title="Lowongan tidak memberi data untuk komponen ini, jadi bobotnya dialihkan ke komponen lain"
            >
              tidak dinilai
            </span>
          )}
        </div>
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
          {component.assessed ? (
            <>
              <span className="text-fg">{component.score}</span>
              <span className="text-faint">/{component.max}</span>
            </>
          ) : (
            <span className="text-faint">—</span>
          )}
        </span>
      </div>

      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
        <div
          className={clsx("h-full rounded-full", component.assessed ? "bg-fg" : "bg-line-strong")}
          style={{
            width: `${Math.max(pct, component.assessed ? 2 : 0)}%`,
            transition: "width 400ms var(--easing-standard)",
          }}
        />
      </div>

      {showReasons && component.reasons.length > 0 && (
        <ul className="mt-2 space-y-1">
          {component.reasons.map((r, i) => (
            <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed">
              <span
                className={clsx(
                  "mt-1.5 h-1 w-1 shrink-0 rounded-full",
                  r.kind === "plus" ? "bg-pass" : r.kind === "minus" ? "bg-danger" : "bg-faint",
                )}
              />
              <span
                className={clsx(
                  r.kind === "plus"
                    ? "text-muted"
                    : r.kind === "minus"
                      ? "text-muted"
                      : "text-faint",
                )}
              >
                {r.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
