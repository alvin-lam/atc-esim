"use client";

import Link from "next/link";
import { useRef } from "react";
import type { Region } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export type ContinentGroup = { name: string; icon: string; regions: Region[] };

/**
 * One box per continent. Clicking a box opens a pop-up (a modal <dialog>) with
 * that continent's regional plans. The dialogs stay in the page while closed,
 * so search engines still see every region link.
 */
export function ContinentBoxes({ groups }: { groups: ContinentGroup[] }) {
  return (
    <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {groups.map((g) => (
        <ContinentBox key={g.name} group={g} />
      ))}
    </ul>
  );
}

function ContinentBox({ group }: { group: ContinentGroup }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const from = Math.min(...group.regions.map((r) => r.fromCents));
  const count = group.regions.length;
  const id = `continent-${group.name.toLowerCase().replace(/\W+/g, "-")}`;

  return (
    <li>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        className="flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-line bg-card p-4 text-left transition hover:border-ink/25 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
      >
        <span
          className="grid size-12 place-items-center rounded-xl bg-brand-soft text-2xl"
          aria-hidden
        >
          {group.icon}
        </span>
        <span>
          <span className="block font-semibold">{group.name}</span>
          <span className="block text-sm text-muted">
            {count} {count === 1 ? "region" : "regions"} · from{" "}
            {formatPrice(from)}
          </span>
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={id}
        // A click on the backdrop lands on the dialog itself; close it then.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="mx-0 mt-auto mb-0 max-h-[85vh] w-full max-w-none rounded-t-3xl bg-paper p-5 text-ink shadow-xl backdrop:bg-black/40 sm:m-auto sm:max-w-3xl sm:rounded-3xl sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-xl bg-brand-soft text-xl"
              aria-hidden
            >
              {group.icon}
            </span>
            <div>
              <h3 id={id} className="text-lg font-semibold">
                {group.name}
              </h3>
              <p className="text-sm text-muted">
                {count} {count === 1 ? "region" : "regions"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="grid size-9 place-items-center rounded-full border border-line bg-card text-lg hover:border-ink/25"
          >
            ×
          </button>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {group.regions.map((r) => (
            <li key={r.slug}>
              <Link
                href={`/region/${r.slug}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4 transition hover:border-ink/25 hover:shadow-sm"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{r.name}</span>
                  <span className="text-sm text-muted">
                    {r.countryCount} countries · {r.planCount}{" "}
                    {r.planCount === 1 ? "plan" : "plans"}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-muted">
                  from {formatPrice(r.fromCents)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </li>
  );
}
