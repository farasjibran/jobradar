"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[JobRadar]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="text-sm font-medium text-danger">Terjadi kesalahan</h1>
      <p className="mt-2 max-w-sm text-xs leading-relaxed break-words text-muted">
        {error.message}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 h-8 rounded-md bg-fg px-3.5 text-xs font-medium text-bg transition-opacity hover:opacity-90"
      >
        Coba lagi
      </button>
    </div>
  );
}
