"use client";

import Link from "next/link";

/** Shown when a page can't load, for example while the plan catalog is briefly unavailable. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-20 text-center sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">This page didn&apos;t load</h1>
      <p className="mt-2 text-muted">Our plan list is briefly unavailable. Please try again in a moment.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={retry}
          className="rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-hover"
        >
          Try again
        </button>
        <Link href="/" className="rounded-xl border border-line px-5 py-3 font-semibold hover:border-ink/40">
          Home
        </Link>
      </div>
    </div>
  );
}
