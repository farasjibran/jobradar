import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-[11px] tracking-wide text-faint uppercase">404</p>
      <h1 className="mt-2 text-sm font-medium text-fg">Lowongan tidak ditemukan</h1>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        Lowongan ini mungkin sudah dihapus dari database, atau tautannya salah.
      </p>
      <Link
        href="/"
        className="mt-6 h-8 rounded-md bg-fg px-3.5 text-xs font-medium text-bg transition-opacity hover:opacity-90"
      >
        Kembali ke daftar
      </Link>
    </div>
  );
}
