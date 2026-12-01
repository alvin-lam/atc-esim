"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { flagEmoji, formatPrice } from "@/lib/format";

export type SearchEntry = { href: string; label: string; code?: string; fromCents: number; hint?: string };

export function DestinationSearch({ entries }: { entries: SearchEntry[] }) {
  const [q, setQ] = useState("");
  const id = useId();

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return entries
      .filter((e) => e.label.toLowerCase().includes(term) || e.code?.toLowerCase() === term)
      .sort((a, b) => Number(!a.label.toLowerCase().startsWith(term)) - Number(!b.label.toLowerCase().startsWith(term)))
      .slice(0, 8);
  }, [q, entries]);

  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={id} className="sr-only">
        Where are you going?
      </label>
      <input
        id={id}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Where are you going? Try Japan, Europe…"
        autoComplete="off"
        className="w-full rounded-2xl border border-line bg-card px-5 py-4 text-base shadow-sm outline-none placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/10"
      />
      {q.trim() && (
        <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-card shadow-lg">
          {results.length === 0 && <li className="px-5 py-4 text-sm text-muted">No destinations match “{q}”.</li>}
          {results.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="flex items-center gap-3 px-5 py-3 hover:bg-paper">
                <span className="flag text-xl">{r.code ? flagEmoji(r.code) : "🌐"}</span>
                <span className="flex-1">
                  <span className="font-medium">{r.label}</span>
                  {r.hint && <span className="ml-2 text-sm text-muted">{r.hint}</span>}
                </span>
                <span className="text-sm text-muted">from {formatPrice(r.fromCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
