"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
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

/** Trip lengths the "Help me choose" slider offers: every day up to 30, then longer steps up to the longest plan. */
function tripStops(longest: number): number[] {
  const stops = Array.from({ length: Math.min(30, longest) }, (_, i) => i + 1);
  for (const d of [45, 60, 90, 120, 180, 270, 365])
    if (d <= longest) stops.push(d);
  if (longest > stops[stops.length - 1]) stops.push(longest);
  return stops;
}

/** Percentage position of slider step i out of n steps, for the track fill and labels. */
const pct = (i: number, n: number) => (n <= 1 ? 0 : (i / (n - 1)) * 100);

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

  // ---- "Help me choose": sliders for trip length and data needed ----
  // Daily plans are priced per day, so the helper compares plans for the whole trip only.
  const tripPlans = useMemo(() => plans.filter((p) => !p.daily), [plans]);
  const dataSteps = useMemo(
    () => [...new Set(tripPlans.map((p) => p.dataMb))].sort((a, b) => a - b),
    [tripPlans],
  );
  const daySteps = useMemo(
    () => tripStops(Math.max(1, ...tripPlans.map((p) => p.days))),
    [tripPlans],
  );
  const canHelp =
    tripPlans.length >= 3 &&
    (dataSteps.length > 1 || new Set(tripPlans.map((p) => p.days)).size > 1);
  const [helping, setHelping] = useState(false);
  const [dayIdx, setDayIdx] = useState(() => Math.max(0, daySteps.indexOf(7)));
  const [dataIdx, setDataIdx] = useState(() => {
    const i = dataSteps.findIndex((mb) => mb >= 3072);
    return i >= 0 ? i : Math.floor((dataSteps.length - 1) / 2);
  });
  const helpButton = useRef<HTMLButtonElement>(null);
  const firstSlider = useRef<HTMLInputElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (helping) firstSlider.current?.focus();
    else if (opened.current) helpButton.current?.focus();
    opened.current = helping;
  }, [helping]);
  const tripDays = daySteps[Math.min(dayIdx, daySteps.length - 1)];
  const needMb = dataSteps[Math.min(dataIdx, dataSteps.length - 1)] ?? 0;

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

  const shown = useMemo(() => {
    if (helping) {
      // Plans that cover the whole trip with at least the data chosen, cheapest first.
      return tripPlans
        .filter(
          (p) =>
            p.days >= tripDays &&
            p.dataMb >= needMb &&
            (ip === "any" || p.ipRoute === ip),
        )
        .sort((a, b) =>
          sort === "price"
            ? a.priceCents - b.priceCents || a.days - b.days
            : b.dataMb - a.dataMb || a.priceCents - b.priceCents,
        );
    }
    return byDuration
      .filter(dataFilter.test)
      .sort((a, b) =>
        sort === "price"
          ? a.priceCents - b.priceCents
          : b.dataMb - a.dataMb || a.priceCents - b.priceCents,
      );
  }, [helping, tripPlans, tripDays, needMb, ip, byDuration, dataFilter, sort]);

  // The best match is the cheapest plan that fits, whatever the sort order.
  const bestCode = helping
    ? shown.reduce<Plan | undefined>(
        (m, p) => (!m || p.priceCents < m.priceCents ? p : m),
        undefined,
      )?.code
    : undefined;

  /** How a plan fits the trip, e.g. "5 spare days · 2 GB extra". */
  const fitNote = (p: Plan) => {
    const spare = p.days - tripDays;
    const extra = p.dataMb - needMb;
    return [
      spare > 0
        ? `${spare} spare ${spare === 1 ? "day" : "days"}`
        : "Exactly your trip length",
      extra > 0 ? `${formatData(extra)} extra` : "exactly the data you chose",
    ].join(" · ");
  };

  const chip = (selected: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition ${
      selected
        ? "border-ink bg-ink text-white"
        : "border-line bg-card text-muted hover:text-ink"
    }`;

  const dayTicks = [1, 7, 14, 30, daySteps[daySteps.length - 1]]
    .filter((d, i, a) => daySteps.includes(d) && a.indexOf(d) === i)
    .map((d) => ({
      i: daySteps.indexOf(d),
      label: d === 7 ? "1 week" : d === 14 ? "2 weeks" : formatDays(d),
      minor: d === 7,
    }));
  const dataMid = Math.floor((dataSteps.length - 1) / 2);

  const visible =
    initialLimit && !expanded ? shown.slice(0, initialLimit) : shown;

  return (
    <div>
      {/* A fixed toolbar: "Help me choose" on the left, Sort always on the right. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {canHelp ? (
          <button
            ref={helpButton}
            type="button"
            onClick={() => setHelping((h) => !h)}
            aria-expanded={helping}
            aria-controls={`${id}-helper`}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full border-[1.5px] border-brand px-4 py-2 text-[15px] font-semibold transition ${
              helping
                ? "bg-brand text-white hover:bg-brand-hover"
                : "bg-brand-soft text-brand hover:bg-brand/15"
            }`}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
            Help me choose
          </button>
        ) : (
          <span />
        )}
        <label className="ml-auto flex shrink-0 items-center gap-2 text-sm text-muted">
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

      {helping && (
        <div
          id={`${id}-helper`}
          className="relative mb-5 rounded-2xl border-2 border-brand bg-card px-5 pt-4 pb-2 sm:px-6"
        >
          <button
            type="button"
            onClick={() => setHelping(false)}
            aria-label="Close and go back to the filters"
            className="absolute top-2.5 right-2.5 rounded-lg px-2.5 py-1 text-2xl leading-none text-muted hover:bg-paper hover:text-ink"
          >
            ×
          </button>
          <h3 className="pr-10 font-semibold">Tell us about your trip</h3>
          <p className="text-sm text-muted">
            We&apos;ll show the plans that cover the whole trip.
          </p>

          <div className="grid items-center gap-x-5 gap-y-1 py-3 sm:grid-cols-[150px_1fr]">
            <div>
              <p className="text-[15px] font-semibold" id={`${id}-trip`}>
                Trip length
              </p>
              <p className="text-2xl font-semibold text-brand">
                {formatDays(tripDays)}
              </p>
            </div>
            <input
              ref={firstSlider}
              type="range"
              className="range"
              min={0}
              max={daySteps.length - 1}
              step={1}
              value={Math.min(dayIdx, daySteps.length - 1)}
              onChange={(e) => setDayIdx(Number(e.target.value))}
              aria-labelledby={`${id}-trip`}
              aria-valuetext={formatDays(tripDays)}
              style={
                {
                  "--fill": `${pct(dayIdx, daySteps.length)}%`,
                } as React.CSSProperties
              }
            />
            <SliderLabels
              className="sm:col-start-2"
              items={dayTicks.map((t) => ({
                at: pct(t.i, daySteps.length),
                label: t.label,
                minor: t.minor,
              }))}
            />
            <p className="text-[13px] text-muted sm:col-start-2">
              Plans valid for at least this long.
            </p>
          </div>

          {dataSteps.length > 1 && (
            <div className="grid items-center gap-x-5 gap-y-1 border-t border-line py-3 sm:grid-cols-[150px_1fr]">
              <div>
                <p className="text-[15px] font-semibold" id={`${id}-need`}>
                  Data you need
                </p>
                <p className="text-2xl font-semibold text-brand">
                  {formatData(needMb)}
                </p>
              </div>
              <input
                type="range"
                className="range"
                min={0}
                max={dataSteps.length - 1}
                step={1}
                value={Math.min(dataIdx, dataSteps.length - 1)}
                onChange={(e) => setDataIdx(Number(e.target.value))}
                aria-labelledby={`${id}-need`}
                aria-valuetext={formatData(needMb)}
                style={
                  {
                    "--fill": `${pct(dataIdx, dataSteps.length)}%`,
                  } as React.CSSProperties
                }
              />
              <SliderLabels
                className="sm:col-start-2"
                items={dataSteps.map((mb, i) => ({
                  at: pct(i, dataSteps.length),
                  label: formatData(mb),
                  minor: i !== 0 && i !== dataSteps.length - 1 && i !== dataMid,
                }))}
              />
              <p className="text-[13px] text-muted sm:col-start-2">
                Total for the trip. Rough guide: 1 GB covers about a week of
                maps and messaging.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2.5">
          {!helping && (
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
          )}
          {!helping && dataFilters.length > 2 && (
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
      </div>

      {helping && (
        <p className="mb-4 text-[15px] text-muted" aria-live="polite">
          {shown.length > 0 ? (
            <>
              <strong className="font-semibold text-ink">
                {shown.length} {shown.length === 1 ? "plan fits" : "plans fit"}
              </strong>{" "}
              a {tripDays}-day trip with at least {formatData(needMb)}.
            </>
          ) : null}
        </p>
      )}

      {helping && shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-card p-6 text-center text-muted">
          No single plan covers {formatDays(tripDays)} with {formatData(needMb)}
          . Try less data or a shorter trip
          {plans.some((p) => p.daily)
            ? ", or close this and look at the daily plans"
            : ""}
          .
        </p>
      ) : (
        <div className="grid gap-4 pt-1 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <PlanCard
              key={p.code}
              plan={p}
              showCoverage={showCoverage}
              best={p.code === bestCode}
              note={helping ? fitNote(p) : undefined}
            />
          ))}
        </div>
      )}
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

/** Labels placed exactly under slider positions. "minor" labels are hidden on phones to avoid crowding. */
function SliderLabels({
  items,
  className = "",
}: {
  items: { at: number; label: string; minor?: boolean }[];
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={`relative mx-[13px] -mt-1 h-[18px] text-xs text-muted ${className}`}
    >
      {items.map((t, i) => (
        <span
          key={t.label}
          className={`absolute whitespace-nowrap ${t.minor ? "hidden sm:inline" : ""} ${
            i === 0
              ? ""
              : i === items.length - 1
                ? "-translate-x-full"
                : "-translate-x-1/2"
          }`}
          style={{ left: `${t.at}%` }}
        >
          {t.label}
        </span>
      ))}
    </div>
  );
}
