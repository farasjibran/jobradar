"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { clsx } from "@/lib/clsx";

interface Props {
  id: string;
  initialApplied: boolean;
}

/** Tombol tandai sudah / belum dilamar. PATCH ke /api/jobs/[id]/applied. */
export function ApplyButton({ id, initialApplied }: Props) {
  const router = useRouter();
  const [applied, setApplied] = useState(initialApplied);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    const next = !applied;
    setApplied(next);
    setFailed(false);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/jobs/${encodeURIComponent(id)}/applied`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ applied: next }),
        });
        if (!res.ok) throw new Error(await res.text());
        router.refresh();
      } catch {
        setApplied(!next);
        setFailed(true);
      }
    });
  };

  return (
    // Wrapper ini ikut flex row induknya — jangan tambah margin sendiri,
    // nanti tombolnya turun 8px dan tidak sejajar dengan "Buka lowongan asli".
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={applied}
        className={clsx(
          "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors disabled:opacity-50",
          applied
            ? "border-pass/40 bg-pass-wash text-pass hover:bg-pass-wash hover:border-pass/60"
            : "border-fg bg-fg text-bg hover:opacity-90",
        )}
      >
        {pending ? "Menyimpan…" : applied ? "Sudah dilamar — batalkan" : "Tandai sudah dilamar"}
      </button>
      {failed && <span className="text-[11px] text-danger">Gagal menyimpan. Coba lagi.</span>}
    </div>
  );
}
