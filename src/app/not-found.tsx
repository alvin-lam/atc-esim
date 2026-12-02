import type { Metadata } from "next";
import Link from "next/link";

// Next.js adds <meta name="robots" content="noindex"> to 404 responses itself.
export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-20 text-center sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-muted">The destination or plan may no longer be available.</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-hover">
        Browse destinations
      </Link>
    </div>
  );
}
