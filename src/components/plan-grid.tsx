"use client";

import { useMemo, useState } from "react";
import type { Plan } from "@/lib/catalog";
import { formatDays } from "@/lib/format";
import { PlanCard } from "./plan-card";

type Filter = { key: string; label: string; test: (p: Plan) => boolean };

export function PlanGrid({
  plans,
  showCoverage = false,
  initialLimit,
}: {
  plans: Plan[];
  showCoverage?: boolean;
  /** Show this many plans until the shopper asks for more. */
  initialLimit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const filters = useMemo<Filter[]>(() => {
    const out: Filter[] = [{ key: "all", label: "All", test: () => true }];
    if (plans.some((p) => p.daily)) out.push({ key: "daily", label: "Daily", test: (p) => p.daily });
    const days = [...new Set(plans.filter((p) => !p.daily).map((p) => p.days))].sort((a, b) => a - b);
    for (const d of days) out.push({ key: `d${d}`, label: formatDays(d), test: (p) => !p.daily && p.days === d });
    return out;
  }, [plans]);

  const [active, setActive] = useState("all");
  const [sort, setSort] = useState<"price" | "data">("price");

  const shown = useMemo(() => {
    const f = filters.find((x) => x.key === active) ?? filters[0];
    return plans
      .filter(f.test)
      .sort((a, b) => (sort === "price" ? a.priceCents - b.priceCents : b.dataMb - a.dataMb || a.priceCents - b.priceCents));
  }, [plans, filters, active, sort]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter by duration" className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActive(f.key)}
              aria-pressed={active === f.key}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                active === f.key ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "price" | "data")}
            className="rounded-lg border border-line bg-card px-2 py-1.5 text-ink"
          >
            <option value="price">Lowest price</option>
            <option value="data">Most data</option>
          </select>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(initialLimit && !expanded ? shown.slice(0, initialLimit) : shown).map((p) => (
          <PlanCard key={p.code} plan={p} showCoverage={showCoverage} />
        ))}
      </div>
      {initialLimit && !expanded && shown.length > initialLimit && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-5 w-full rounded-xl border border-line bg-card py-3 text-sm font-medium hover:border-ink/30"
        >
          Show all {shown.length} plans
        </button>
      )}
    </div>
  );
}
