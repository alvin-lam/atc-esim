"use client";

import { useId, useMemo, useState } from "react";
import type { Plan } from "@/lib/catalog";
import {
  formatData,
  formatDays,
  IP_ROUTE_LABEL,
  type IpRoute,
} from "@/lib/format";
import { PlanCard } from "./plan-card";

type Filter = { key: string; label: string; test: (p: Plan) => boolean };

/** Identifies a data amount, keeping daily allowances apart from totals. */
const dataKeyOf = (p: Plan) => `${p.daily ? "day" : "total"}-${p.dataMb}`;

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
  const id = useId();
  const filters = useMemo<Filter[]>(() => {
    const out: Filter[] = [{ key: "all", label: "All", test: () => true }];
    if (plans.some((p) => p.daily))
      out.push({ key: "daily", label: "Daily", test: (p) => p.daily });
    const days = [
      ...new Set(plans.filter((p) => !p.daily).map((p) => p.days)),
    ].sort((a, b) => a - b);
    for (const d of days)
      out.push({
        key: `d${d}`,
        label: formatDays(d),
        test: (p) => !p.daily && p.days === d,
      });
    return out;
  }, [plans]);

  const [active, setActive] = useState("all");
  const [dataKey, setDataKey] = useState("any");
  const [ip, setIp] = useState<IpRoute | "any">("any");
  // Only countries sold in both versions have Hong Kong IP and Local IP plans.
  const ipChoices = useMemo(
    () =>
      (["hk", "local"] as IpRoute[]).filter((r) =>
        plans.some((p) => p.ipRoute === r),
      ),
    [plans],
  );
  const [sort, setSort] = useState<"price" | "data">("price");

  const byDuration = useMemo(() => {
    const f = filters.find((x) => x.key === active) ?? filters[0];
    return plans.filter((p) => f.test(p) && (ip === "any" || p.ipRoute === ip));
  }, [plans, filters, active, ip]);

  // Data amounts offered by the plans of the chosen duration. A daily plan's
  // amount is per day ("1 GB/day"), so it is a separate choice from "1 GB".
  const dataFilters = useMemo<Filter[]>(() => {
    const seen = new Map<string, Plan>();
    for (const p of byDuration)
      seen.set(dataKeyOf(p), seen.get(dataKeyOf(p)) ?? p);
    const amounts = [...seen.values()].sort(
      (a, b) => Number(a.daily) - Number(b.daily) || a.dataMb - b.dataMb,
    );
    return [
      { key: "any", label: "Any", test: () => true },
      ...amounts.map((p) => ({
        key: dataKeyOf(p),
        label: formatData(p.dataMb, p.daily),
        test: (q: Plan) => dataKeyOf(q) === dataKeyOf(p),
      })),
    ];
  }, [byDuration]);

  // If the chosen amount isn't offered for the new duration, go back to "Any".
  const dataFilter =
    dataFilters.find((x) => x.key === dataKey) ?? dataFilters[0];

  const shown = useMemo(
    () =>
      byDuration
        .filter(dataFilter.test)
        .sort((a, b) =>
          sort === "price"
            ? a.priceCents - b.priceCents
            : b.dataMb - a.dataMb || a.priceCents - b.priceCents,
        ),
    [byDuration, dataFilter, sort],
  );

  const chip = (selected: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition ${
      selected
        ? "border-ink bg-ink text-white"
        : "border-line bg-card text-muted hover:text-ink"
    }`;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="w-14 shrink-0 text-sm text-muted"
              id={`${id}-days`}
            >
              Days
            </span>
            <div
              role="group"
              aria-labelledby={`${id}-days`}
              className="flex flex-wrap gap-1.5"
            >
              {filters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setActive(f.key)}
                  aria-pressed={active === f.key}
                  className={chip(active === f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {dataFilters.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="w-14 shrink-0 text-sm text-muted"
                id={`${id}-data`}
              >
                Data
              </span>
              <div
                role="group"
                aria-labelledby={`${id}-data`}
                className="flex flex-wrap gap-1.5"
              >
                {dataFilters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setDataKey(f.key)}
                    aria-pressed={dataFilter.key === f.key}
                    className={chip(dataFilter.key === f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {ipChoices.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="w-14 shrink-0 text-sm text-muted"
                id={`${id}-ip`}
              >
                IP
              </span>
              <div
                role="group"
                aria-labelledby={`${id}-ip`}
                className="flex flex-wrap gap-1.5"
              >
                {(["any", ...ipChoices] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setIp(r)}
                    aria-pressed={ip === r}
                    className={chip(ip === r)}
                  >
                    {r === "any" ? "Any" : IP_ROUTE_LABEL[r]}
                  </button>
                ))}
              </div>
            </div>
          )}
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
        {(initialLimit && !expanded ? shown.slice(0, initialLimit) : shown).map(
          (p) => (
            <PlanCard key={p.code} plan={p} showCoverage={showCoverage} />
          ),
        )}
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
