"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Plan } from "@/lib/catalog";
import {
  centsPerGb,
  formatData,
  formatDays,
  IP_ROUTE_LABEL,
  type IpRoute,
} from "@/lib/format";
import { PlanCard, planGroup, type PlanGroup } from "./plan-card";

/** Identifies a duration, keeping daily plans apart from plans for a set number of days. */
const dayKeyOf = (p: Plan) => (p.daily ? "daily" : `d${p.days}`);
/** Identifies a data amount, keeping daily allowances apart from totals. */
const dataKeyOf = (p: Plan) => `${p.daily ? "day" : "total"}-${p.dataMb}`;

type Coverage = "all" | PlanGroup;
type Sort = "price" | "value" | "data";
const SORTS: Sort[] = ["price", "value", "data"];
const DEFAULTS = {
  coverage: "all" as Coverage,
  days: "all",
  data: "any",
  ip: "any" as IpRoute | "any",
};

/** Trip lengths the "Help me choose" slider offers: every day up to 30, then longer steps up to the longest plan. */
function tripStops(longest: number): number[] {
  const stops = Array.from({ length: Math.min(30, longest) }, (_, i) => i + 1);
  for (const d of [45, 60, 90, 120, 180, 270, 365])
    if (d <= longest) stops.push(d);
  if (longest > stops[stops.length - 1]) stops.push(longest);
  return stops;
}

/** sessionStorage key for the list's scroll position, saved when a plan is opened. */
const SCROLL_KEY = "plan-grid-scroll";

/** Percentage position of slider step i out of n steps, for the track fill and labels. */
const pct = (i: number, n: number) => (n <= 1 ? 0 : (i / (n - 1)) * 100);

const selectClass =
  "w-full cursor-pointer appearance-none rounded-[10px] border bg-white bg-[length:16px] bg-[right_10px_center] bg-no-repeat py-2 pr-9 pl-3 text-[15px] text-ink focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none";
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235d6470' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

/** One dropdown filter with its label; "changed" gives it a darker outline. */
function Menu({
  label,
  hint,
  value,
  onChange,
  options,
  changed,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  options: { key: string; label: string }[];
  changed: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-[1_1_calc(50%-6px)] flex-col gap-1 text-[13px] text-muted sm:flex-[1_1_150px]">
      <span>
        {label}
        {hint && <span className="text-[11px]"> ({hint})</span>}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${selectClass} ${changed ? "border-ink shadow-[inset_0_0_0_1px_var(--color-ink)]" : "border-line"}`}
        style={chevron}
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PlanGrid({
  plans,
  coverageFor,
  initialLimit,
}: {
  plans: Plan[];
  /**
   * On a country page: the plans may include regional and global plans that
   * also work there. Adds a Coverage menu and shows where each plan works.
   */
  coverageFor?: { code: string; name: string };
  /** Show this many plans until the shopper asks for more. */
  initialLimit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const [coverage, setCoverage] = useState<Coverage>(DEFAULTS.coverage);
  const [days, setDays] = useState(DEFAULTS.days);
  const [dataKey, setDataKey] = useState(DEFAULTS.data);
  const [ip, setIp] = useState<IpRoute | "any">(DEFAULTS.ip);
  const [sort, setSort] = useState<Sort>("price");

  // Coverage choices with counts, for country pages that mix plan kinds.
  const groups = useMemo(() => {
    const count: Record<PlanGroup, number> = {
      country: 0,
      regional: 0,
      global: 0,
    };
    for (const p of plans) count[planGroup(p)]++;
    return count;
  }, [plans]);
  // Shown on every country page, even when all its plans are of one kind.
  const showCoverage = !!coverageFor;
  const inCoverage = useMemo(
    () => plans.filter((p) => coverage === "all" || planGroup(p) === coverage),
    [plans, coverage],
  );

  // Only countries sold in both versions have Hong Kong IP and Local IP plans.
  const ipChoices = useMemo(
    () =>
      (["hk", "local"] as IpRoute[]).filter((r) =>
        inCoverage.some((p) => p.ipRoute === r),
      ),
    [inCoverage],
  );
  const ipActive = ipChoices.length > 1 ? ip : "any";
  const byIp = useMemo(
    () =>
      inCoverage.filter((p) => ipActive === "any" || p.ipRoute === ipActive),
    [inCoverage, ipActive],
  );

  // Duration choices offered by the plans in view.
  const dayOptions = useMemo(() => {
    const fixed = [
      ...new Set(byIp.filter((p) => !p.daily).map((p) => p.days)),
    ].sort((a, b) => a - b);
    return [
      { key: "all", label: "Any length" },
      ...(byIp.some((p) => p.daily)
        ? [{ key: "daily", label: "Daily plans" }]
        : []),
      ...fixed.map((d) => ({ key: `d${d}`, label: formatDays(d) })),
    ];
  }, [byIp]);
  const daysActive = dayOptions.some((o) => o.key === days) ? days : "all";
  const byDays = useMemo(
    () =>
      byIp.filter((p) => daysActive === "all" || dayKeyOf(p) === daysActive),
    [byIp, daysActive],
  );

  // Data amounts offered by the plans of the chosen duration. A daily plan's
  // amount is per day ("1 GB/day"), so it is a separate choice from "1 GB".
  const dataOptions = useMemo(() => {
    const seen = new Map<string, Plan>();
    for (const p of byDays)
      if (!seen.has(dataKeyOf(p))) seen.set(dataKeyOf(p), p);
    const amounts = [...seen.values()].sort(
      (a, b) => Number(a.daily) - Number(b.daily) || a.dataMb - b.dataMb,
    );
    return [
      { key: "any", label: "Any amount" },
      ...amounts.map((p) => ({
        key: dataKeyOf(p),
        label: formatData(p.dataMb, p.daily),
      })),
    ];
  }, [byDays]);
  // If the chosen amount isn't offered for the new duration, go back to "Any".
  const dataActive = dataOptions.some((o) => o.key === dataKey)
    ? dataKey
    : "any";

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

  const shown = useMemo(() => {
    const order = (a: Plan, b: Plan) =>
      sort === "price"
        ? a.priceCents - b.priceCents ||
          Number(a.kind !== "country") - Number(b.kind !== "country") ||
          a.days - b.days
        : sort === "value"
          ? centsPerGb(a) - centsPerGb(b) || a.priceCents - b.priceCents
          : b.dataMb - a.dataMb || a.priceCents - b.priceCents;
    if (helping) {
      // Plans that cover the whole trip with at least the data chosen.
      return byIp
        .filter((p) => !p.daily && p.days >= tripDays && p.dataMb >= needMb)
        .sort(order);
    }
    return byDays
      .filter((p) => dataActive === "any" || dataKeyOf(p) === dataActive)
      .sort(order);
  }, [helping, byIp, byDays, tripDays, needMb, dataActive, sort]);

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

  const filtered =
    coverage !== DEFAULTS.coverage ||
    daysActive !== DEFAULTS.days ||
    dataActive !== DEFAULTS.data ||
    ipActive !== DEFAULTS.ip;
  const clearFilters = () => {
    setCoverage(DEFAULTS.coverage);
    setDays(DEFAULTS.days);
    setDataKey(DEFAULTS.data);
    setIp(DEFAULTS.ip);
    setExpanded(false);
  };

  const dayTicks = [1, 7, 14, 30, daySteps[daySteps.length - 1]]
    .filter((d, i, a) => daySteps.includes(d) && a.indexOf(d) === i)
    .map((d) => ({
      i: daySteps.indexOf(d),
      label: d === 7 ? "1 week" : d === 14 ? "2 weeks" : formatDays(d),
      minor: d === 7,
    }));
  const dataMid = Math.floor((dataSteps.length - 1) / 2);

  // ---- Keep the shopper's choices in the address bar ----
  // Filters, sort, "Show all" and the helper's sliders are written to the
  // query string, so Back from a plan page (and a shared link) brings the
  // same list back. Scroll position is restored too.
  const restored = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  // Reading the address bar can only happen in the browser, after the first
  // render, so this effect sets state once on load.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const cov = q.get("cov");
    if (cov && ["country", "regional", "global"].includes(cov))
      setCoverage(cov as Coverage);
    if (q.get("days")) setDays(q.get("days")!);
    if (q.get("data")) setDataKey(q.get("data")!);
    const ipq = q.get("ip");
    if (ipq === "hk" || ipq === "local") setIp(ipq);
    const sq = q.get("sort") as Sort | null;
    if (sq && SORTS.includes(sq)) setSort(sq);
    if (q.get("all") === "1") setExpanded(true);
    if (q.get("help") === "1" && canHelp) {
      const t = daySteps.indexOf(Number(q.get("trip")));
      const n = dataSteps.indexOf(Number(q.get("need")));
      if (t >= 0) setDayIdx(t);
      if (n >= 0) setDataIdx(n);
      opened.current = true; // don't move focus into the helper on load
      setHelping(true);
    }
    restored.current = true;
    // Back from a plan page: return to where the shopper was in the list.
    try {
      const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? "null");
      sessionStorage.removeItem(SCROLL_KEY);
      if (saved?.url === window.location.pathname + window.location.search)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => window.scrollTo(0, saved.y)),
        );
    } catch {
      // Storage can be blocked; the list still works without it.
    }
    // Runs once, after the first render, with the plans this page was built from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!restored.current) return;
    const q = new URLSearchParams(window.location.search);
    const set = (k: string, v: string | false) =>
      v ? q.set(k, v) : q.delete(k);
    set("cov", coverage !== DEFAULTS.coverage && coverage);
    set("days", !helping && daysActive !== DEFAULTS.days && daysActive);
    set("data", !helping && dataActive !== DEFAULTS.data && dataActive);
    set("ip", ipActive !== DEFAULTS.ip && ipActive);
    set("sort", sort !== "price" && sort);
    set("all", expanded && "1");
    set("help", helping && "1");
    set("trip", helping && String(tripDays));
    set("need", helping && dataSteps.length > 1 && String(needMb));
    const search = q.toString();
    const url = window.location.pathname + (search ? `?${search}` : "");
    if (url !== window.location.pathname + window.location.search)
      window.history.replaceState(window.history.state, "", url);
  }, [
    coverage,
    daysActive,
    dataActive,
    ipActive,
    sort,
    expanded,
    helping,
    tripDays,
    needMb,
    dataSteps.length,
  ]);

  /** Remembers the scroll position when the shopper opens a plan from the list. */
  const rememberScroll = (e: React.MouseEvent) => {
    if (!(e.target as HTMLElement).closest("a")) return;
    try {
      sessionStorage.setItem(
        SCROLL_KEY,
        JSON.stringify({
          url: window.location.pathname + window.location.search,
          y: window.scrollY,
        }),
      );
    } catch {
      // Storage can be blocked; nothing to remember then.
    }
  };

  const visible =
    initialLimit && !expanded ? shown.slice(0, initialLimit) : shown;
  const coverageLabel: Record<Coverage, string> = {
    all: "All plans",
    country: coverageFor ? coverageFor.name : "This country",
    regional: "Regional Plans",
    global: "Global Plans",
  };

  return (
    <div>
      <div
        role="group"
        aria-label="Filter plans"
        className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-2.5 rounded-2xl border border-line bg-card p-3.5"
      >
        {showCoverage && (
          <Menu
            label="Coverage"
            value={coverage}
            onChange={(v) => {
              setCoverage(v as Coverage);
              setExpanded(false);
            }}
            changed={coverage !== DEFAULTS.coverage}
            options={(["all", "country", "regional", "global"] as Coverage[])
              .filter((k) => k === "all" || groups[k as PlanGroup] > 0)
              .map((k) => ({
                key: k,
                label: `${coverageLabel[k]} (${k === "all" ? plans.length : groups[k as PlanGroup]})`,
              }))}
          />
        )}
        {!helping && (
          <Menu
            label="Days"
            value={daysActive}
            onChange={(v) => {
              setDays(v);
              setExpanded(false);
            }}
            changed={daysActive !== DEFAULTS.days}
            options={dayOptions}
          />
        )}
        {!helping && (
          <Menu
            label="Data"
            value={dataActive}
            onChange={(v) => {
              setDataKey(v);
              setExpanded(false);
            }}
            changed={dataActive !== DEFAULTS.data}
            options={dataOptions}
          />
        )}
        {ipChoices.length > 1 && (
          <Menu
            label="IP"
            hint={
              showCoverage && coverageFor
                ? `${coverageFor.name}-only plans`
                : undefined
            }
            value={ipActive}
            onChange={(v) => {
              setIp(v as IpRoute | "any");
              setExpanded(false);
            }}
            changed={ipActive !== DEFAULTS.ip}
            options={[
              { key: "any", label: "Either" },
              ...ipChoices.map((r) => ({ key: r, label: IP_ROUTE_LABEL[r] })),
            ]}
          />
        )}
        <Menu
          label="Sort"
          value={sort}
          onChange={(v) => setSort(v as Sort)}
          changed={false}
          options={[
            { key: "price", label: "Lowest price" },
            { key: "value", label: "Best value (per GB)" },
            { key: "data", label: "Most data" },
          ]}
        />
        {filtered && !helping && (
          <button
            type="button"
            onClick={clearFilters}
            className="w-full px-1 py-1 text-left text-sm font-semibold text-brand underline underline-offset-[3px] sm:w-auto sm:py-2"
          >
            Clear filters
          </button>
        )}
      </div>

      {canHelp && (
        <div className="mb-4">
          <button
            ref={helpButton}
            type="button"
            onClick={() => setHelping((h) => !h)}
            aria-expanded={helping}
            aria-controls={`${id}-helper`}
            className={`inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-brand px-4 py-2 text-[15px] font-semibold transition ${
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
        </div>
      )}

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

      <p className="mb-3 text-sm text-muted" aria-live="polite">
        {helping && shown.length > 0 ? (
          <>
            <strong className="font-semibold text-ink">
              {shown.length} {shown.length === 1 ? "plan fits" : "plans fit"}
            </strong>{" "}
            a {tripDays}-day trip with at least {formatData(needMb)}.
          </>
        ) : !helping ? (
          `${shown.length} ${shown.length === 1 ? "plan" : "plans"}`
        ) : null}
      </p>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-card p-6 text-center text-muted">
          {helping
            ? `No single plan covers ${formatDays(tripDays)} with ${formatData(needMb)}. Try less data or a shorter trip${
                plans.some((p) => p.daily)
                  ? ", or close this and look at the daily plans"
                  : ""
              }.`
            : "No plans match these filters."}
        </p>
      ) : (
        <div
          ref={grid}
          onClickCapture={rememberScroll}
          className="grid gap-4 pt-1 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visible.map((p) => (
            <PlanCard
              key={p.code}
              plan={p}
              coverageFor={coverageFor}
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
