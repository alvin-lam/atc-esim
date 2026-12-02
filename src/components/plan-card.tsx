import Link from "next/link";
import type { Plan } from "@/lib/catalog";
import { flagEmoji, formatData, formatDays, formatPrice, IP_ROUTE_LABEL } from "@/lib/format";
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

export function PlanCard({ plan, showCoverage = false }: { plan: Plan; showCoverage?: boolean }) {
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(0,0,0,0.03)]">
      {showCoverage && (
        <p className="mb-2 flex items-center gap-1.5 text-sm text-muted">
          <span className="flag">{plan.kind === "country" ? flagEmoji(plan.coverageKey) : "🌐"}</span>
          {plan.coverageName}
          {plan.kind === "region" && <span>· {plan.countries.length} countries</span>}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight">{formatData(plan.dataMb, plan.daily)}</p>
        <p className="text-right">
          {plan.compareAtCents && (
            <span className="mr-1.5 text-sm text-muted line-through">{formatPrice(plan.compareAtCents, plan.currency)}</span>
          )}
          <span className="text-xl font-semibold">{formatPrice(plan.priceCents, plan.currency)}</span>
        </p>
      </div>
      <p className="mt-1 text-sm text-muted">
        Valid {formatDays(plan.days)}
        {plan.voice && " · includes calls & SMS"}
      </p>
      <ul className="mt-4 flex flex-wrap gap-1.5 text-xs">
        <li className="rounded-full bg-brand-soft px-2.5 py-1 text-brand">{plan.speed}</li>
        {plan.daily && <li className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">Daily plan</li>}
        <li className="rounded-full bg-paper px-2.5 py-1 text-muted">{plan.voice ? "Data + calls & SMS" : "Data only"}</li>
        {plan.ipRoute && (
          <li className="rounded-full border border-line px-2.5 py-1 text-ink">{IP_ROUTE_LABEL[plan.ipRoute]}</li>
        )}
      </ul>
      <div className="mt-5 flex items-center gap-3">
        <div className="flex-1">
          <AddToCart plan={toCartPlan(plan)} />
        </div>
        <Link href={`/plan/${plan.code}`} className="text-sm font-medium text-brand underline-offset-4 hover:underline">
          Details
        </Link>
      </div>
    </div>
  );
}
