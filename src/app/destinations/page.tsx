import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { flagEmoji, formatPrice } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export const metadata: Metadata = pageMeta({
  title: "Travel eSIMs for 170+ countries and territories",
  description:
    "Browse travel eSIMs for 170+ countries and territories, A to Z. Compare data plans and prices, and get your QR code instantly after checkout.",
  path: "/destinations",
});

export default async function DestinationsPage() {
  const { destinations } = await getCatalog();
  // File accented names under their base letter (Åland Islands under A).
  const byLetter = Map.groupBy(destinations, (d) =>
    d.name.normalize("NFD")[0].toUpperCase(),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">All destinations</h1>
      <p className="mt-2 text-muted">{destinations.length} countries and territories, A to Z.</p>
      <nav aria-label="Jump to letter" className="mt-6 flex flex-wrap gap-1">
        {[...byLetter.keys()].map((l) => (
          <a key={l} href={`#${l}`} className="grid size-8 place-items-center rounded-md text-sm text-muted hover:bg-card hover:text-ink">
            {l}
          </a>
        ))}
      </nav>
      {[...byLetter].map(([letter, list]) => (
        <section key={letter} id={letter} className="scroll-mt-20 pt-8">
          <h2 className="mb-3 text-sm font-semibold text-muted">{letter}</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((d) => (
              <li key={d.code}>
                <Link
                  href={`/country/${d.code.toLowerCase()}`}
                  className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 hover:border-ink/25"
                >
                  <span className="flag text-2xl">{flagEmoji(d.code)}</span>
                  <span className="min-w-0 flex-1 leading-snug font-medium">{d.name}</span>
                  <span className="shrink-0 text-sm text-muted">from {formatPrice(d.fromCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
