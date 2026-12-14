import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <main className="text-white">
      <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-32 text-center">
        <p className="kicker">404</p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-4 text-zinc-400">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-[#f59e0b] transition-colors"
        >
          Back to Fena Daily
        </Link>
        <Link href="/search" className="mt-4 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">
          Search Fena Daily instead
        </Link>
      </div>
    </main>
  );
}
