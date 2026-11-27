import { clsx } from "@/lib/clsx";

interface Props {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
  className?: string;
  /** Ambang kelulusan; di atas ambang cincin pakai warna "lolos". */
  threshold: number;
  /** Tampilkan skala "/100" kecil di bawah angka. */
  showScale?: boolean;
}

/**
 * Cincin skor SVG.
 *
 * Netral di bawah ambang, warna "lolos" di atasnya — jadi sumber daya
 * dipakai hanya di tempat yang berarti, bukan sebagai dekorasi.
 */
export function ScoreRing({
  score,
  size = 64,
  stroke = 6,
  label,
  className,
  threshold,
  showScale = false,
}: Props) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  const passed = clamped >= threshold;

  // Sudut mulai jam 12 dan berputar searah jarum jam.
  const rotation = -90;
  const fontSize = Math.round(size * 0.3);

  return (
    <div className={clsx("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={passed ? "text-pass" : "text-muted"}
          strokeDasharray={`${dash} ${c - dash}`}
          transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dasharray 400ms var(--easing-standard)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={clsx(
            "font-mono leading-none font-medium tabular-nums",
            passed ? "text-pass" : "text-fg",
          )}
          style={{ fontSize }}
        >
          {Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}
        </span>
        {showScale && (
          <span className="mt-0.5 text-[9px] leading-none text-faint tabular-nums">/100</span>
        )}
        {label && <span className="mt-0.5 text-[9px] leading-none text-faint">{label}</span>}
      </div>
    </div>
  );
}
