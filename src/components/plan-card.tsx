import Link from "next/link";
import type { Plan } from "@/lib/catalog";
import {
  flagEmoji,
  formatData,
  formatDays,
  formatPrice,
  IP_ROUTE_LABEL,
  AREA_GROUPS,
  countAreas,
} from "@/lib/format";
import { AddToCart } from "./add-to-cart";
import type { CartPlan } from "./cart";

export function toCartPlan(p: Plan): CartPlan {
  return {
    code: p.code,
    coverageName: p.coverageName,
    coverageKey: p.coverageKey,
    kind: p.kind,
    dataMb: p.dataMb,
    days: p.days,
    daily: p.daily,
    priceCents: p.priceCents,
    currency: p.currency,
    ipRoute: p.ipRoute,
  };
}

/** Which kind of plan this is on a country page: the country's own, regional or global. */
export type PlanGroup = "country" | "regional" | "global";
export const planGroup = (p: Plan): PlanGroup =>
  p.kind === "country"
    ? "country"
    : /^global/i.test(p.coverageName.trim())
      ? "global"
      : "regional";

const GROUP_STYLE: Record<PlanGroup, string> = {
  country: "bg-brand-soft text-brand",
  regional: "bg-[#e8eefc] text-[#2446a8]",
  global: "bg-[#f1e9fb] text-[#6b2fa8]",
};

/** "Also works in South Korea, Thailand, Singapore and 8 more." */
function alsoWorksIn(plan: Plan, exceptCode: string): string {
  // A group of islands counts and reads as one place.
  const except = plan.countries.find((c) => c.code === exceptCode)?.group;
  const others = [
    ...new Map(
      plan.countries
        .filter((c) => c.code !== exceptCode && (!except || c.group !== except))
        .map((c) => [
          c.group ?? c.code,
          { name: c.group ? (AREA_GROUPS[c.group] ?? c.name) : c.name },
        ]),
    ).values(),
  ];
  if (others.length === 0) return "";
  if (planGroup(plan) === "global")
    return `Also works in ${others.length} other countries worldwide.`;
  const named = others.slice(0, 3).map((c) => c.name);
  const rest = others.length - named.length;
  if (rest > 0) return `Also works in ${named.join(", ")} and ${rest} more.`;
  return `Also works in ${named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}` : named[0]}.`;
}

export function PlanCard({
  plan,
  coverageFor,
  best = false,
  note,
}: {
  plan: Plan;
  /** On a country page: show where the plan works, relative to this country. */
  coverageFor?: { code: string; name: string };
  /** Marks the card as the best match for the shopper's trip. */
  best?: boolean;
  /** A short line on how the plan fits the trip, e.g. "5 spare days". */
  note?: string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl bg-card p-5 ${
        best
          ? "border-2 border-brand shadow-[0_6px_18px_rgba(14,90,75,0.12)]"
          : "border border-line shadow-[0_1px_0_rgba(0,0,0,0.03)]"
      }`}
    >
      {best && (
        <span className="absolute -top-3 left-4 rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">
          Best match
        </span>
      )}
      {coverageFor && (
        <p
          className={`mb-3 inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-semibold ${GROUP_STYLE[planGroup(plan)]}`}
        >
          <span className="flag" aria-hidden>
            {plan.kind === "country" ? flagEmoji(plan.coverageKey) : "🌐"}
          </span>
          {plan.kind === "country"
            ? `${coverageFor.name} only`
            : `${plan.coverageName} · ${countAreas(plan.countries)} countries`}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight">
          {formatData(plan.dataMb, plan.daily)}
        </p>
        <p className="text-right">
          {plan.compareAtCents && (
            <span className="mr-1.5 text-sm text-muted line-through">
              {formatPrice(plan.compareAtCents, plan.currency)}
            </span>
          )}
          <span className="text-xl font-semibold">
            {formatPrice(plan.priceCents, plan.currency)}
          </span>
        </p>
      </div>
      <p className="mt-1 text-sm text-muted">
        Valid {formatDays(plan.days)}
        {plan.voice && " · includes calls & SMS"}
      </p>
      {coverageFor && plan.kind === "region" && (
        <p className="mt-1.5 text-sm text-muted">
          {alsoWorksIn(plan, coverageFor.code)}
        </p>
      )}
      <ul className="mt-4 flex flex-wrap gap-1.5 text-xs">
        <li className="rounded-full bg-brand-soft px-2.5 py-1 text-brand">
          {plan.speed}
        </li>
        {plan.daily && (
          <li className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
            Daily plan
          </li>
        )}
        <li className="rounded-full bg-paper px-2.5 py-1 text-muted">
          {plan.voice ? "Data + calls & SMS" : "Data only"}
        </li>
        {plan.ipRoute && (
          <li className="rounded-full border border-line px-2.5 py-1 text-ink">
            {IP_ROUTE_LABEL[plan.ipRoute]}
          </li>
        )}
      </ul>
      {note && <p className="mt-3 text-sm text-brand">{note}</p>}
      <div className="mt-auto flex items-center gap-3 pt-5">
        <div className="flex-1">
          <AddToCart plan={toCartPlan(plan)} />
        </div>
        <Link
          href={`/plan/${plan.code}`}
          className="text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          Details
        </Link>
      </div>
    </div>
  );
}
