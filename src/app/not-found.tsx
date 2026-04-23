import Link from "next/link";

export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg text-text">
      <h1 className="text-2xl font-semibold">404</h1>
      <p className="text-sm text-muted">We couldn&apos;t find that page.</p>
      <Link
        href="/"
        className="rounded-md bg-accent px-3 py-1.5 text-xs text-white hover:bg-accent-hover"
      >
        Back to editor
      </Link>
    </div>
  );
}
